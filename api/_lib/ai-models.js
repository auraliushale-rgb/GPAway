'use strict'
const { supabaseRest } = require('./supabase')
const { decryptApiKey, maskApiKey, assertSafeOutboundUrl } = require('./ai-crypto')

const SCNET_DEFAULT_ENDPOINTS = [
  'https://api.scnet.ai/api/llm/v1',
  'https://api.scnet.cn/api/llm/v1'
]
const SCNET_BASE_URL = (process.env.SCNET_BASE_URL || SCNET_DEFAULT_ENDPOINTS[0]).replace(/\/+$/, '')
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com'
const MODELS_CACHE_TTL_MS = 5 * 60_000

const NON_CHAT_MODEL_RE = /(?:^|[-_/])(embed|embedding|bge|gte|rerank|whisper|tts|asr|bark|flux|sdxl|stable-diffusion|dall-e|cogvideo|wan2|cosyvoice)/i

let memoryModelsCache = { at: 0, scnet: null, error: null, baseUrl: SCNET_BASE_URL }

function getActiveScnetBaseUrl() {
  return memoryModelsCache.baseUrl || SCNET_BASE_URL
}

function normalizeApiKey(raw) {
  return String(raw || '')
    .replace(/[\r\n\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim()
}

function inferCapabilitiesFromModel(raw, provider) {
  const id = String(raw?.id || raw?.model || '').trim()
  const lower = id.toLowerCase()
  const isRerank = /(?:^|[-_/])rerank/i.test(lower)
  const isEmbedding = !isRerank && /(?:^|[-_/])(embed|embedding|bge|gte|text-embedding)/i.test(lower)
  const isNonChat = !isEmbedding && !isRerank && NON_CHAT_MODEL_RE.test(lower)
  const meta = raw?.capabilities || raw?.metadata || {}

  // Vision detection from upstream metadata or model id conventions
  const vision = Boolean(
    meta.vision ||
    meta.image_input ||
    (Array.isArray(raw?.input_modalities) && raw.input_modalities.includes('image')) ||
    /\b(vl|vision|omni|4o|gemini|claude-3|claude-4|claude-5|claude-sonnet|claude-opus|claude-fable|gpt-5|pixtral|llava|qvq|qwen2\.5-vl|qwen3-vl|glm-4v|internvl)\b/i.test(lower)
  )

  const tools = Boolean(
    meta.tools !== false &&
    !isEmbedding && !isRerank && !isNonChat &&
    !/\b(r1|qwq|reasoner|distill-qwen-1\.5b)\b/i.test(lower)
  )

  const streaming = !isEmbedding && !isRerank && !isNonChat

  // Reasoning level inference
  let reasoningLevels = ['off']
  if (Array.isArray(meta.reasoning_levels) && meta.reasoning_levels.length) {
    reasoningLevels = meta.reasoning_levels
  } else if (/\b(deepseek-r1|deepseek-reasoner|qwq|o1|o3|o4|thinking)\b/i.test(lower)) {
    reasoningLevels = ['low', 'high']
  } else if (/\b(deepseek-v4|deepseek-flash|deepseek-v3|qwen3|qwen4|glm-4\.5|glm-5|kimi-k2|kimi-k3|claude-sonnet|claude-opus|claude-fable|gemini-2|gemini-3|gpt-5)\b/i.test(lower)) {
    reasoningLevels = ['off', 'low', 'high', 'max']
  } else if (provider === 'deepseek') {
    reasoningLevels = ['off', 'low', 'high', 'max']
  }

  const contextWindow = Number(
    raw?.context_window ||
    raw?.context_length ||
    raw?.max_model_len ||
    meta.context_window ||
    (lower.includes('128k') ? 131072 : lower.includes('256k') ? 262144 : lower.includes('64k') ? 65536 : lower.includes('32k') ? 32768 : isEmbedding ? 8192 : 65536)
  )

  return {
    type: isRerank ? 'rerank' : isEmbedding ? 'embedding' : isNonChat ? 'non_chat' : 'chat',
    vision: !isEmbedding && !isRerank && !isNonChat && vision,
    tools,
    streaming,
    context_window: Number.isFinite(contextWindow) && contextWindow > 0 ? contextWindow : 65536,
    reasoning_levels: reasoningLevels,
    pricing: meta.pricing || null
  }
}

function humanizeModelName(id) {
  return String(id || '')
    .replace(/^[^/]+\//, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .slice(0, 64)
}

function extractRawModelList(payload) {
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.models)) return payload.models
  if (Array.isArray(payload?.data?.list)) return payload.data.list
  if (Array.isArray(payload?.data?.models)) return payload.data.models
  if (Array.isArray(payload)) return payload
  return []
}

async function persistScnetCache(env, { models, error }) {
  if (!env?.serviceKey) return
  try {
    await supabaseRest(env, '/rest/v1/gpaway_ai_models_cache', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: {
        provider: 'scnet',
        models: Array.isArray(models) ? models : [],
        fetched_at: new Date().toISOString(),
        error: error || null
      }
    })
  } catch (err) {
    console.warn('[scnet-discovery] cache_persist_failed:', String(err?.message || err).slice(0, 120))
  }
}

/**
 * Dynamically fetch ALL available compatible models from SCNet (no hardcoded list!).
 */
async function discoverScnetModels(env, { force = false } = {}) {
  const apiKey = normalizeApiKey(process.env.SCNET_API_KEY)
  if (!apiKey) {
    const errMsg = 'SCNET_API_KEY 未配置'
    await persistScnetCache(env, { models: memoryModelsCache.scnet || [], error: errMsg })
    return { models: [], error: errMsg, source: 'unconfigured' }
  }
  if (!force && memoryModelsCache.scnet && Date.now() - memoryModelsCache.at < MODELS_CACHE_TTL_MS) {
    return { models: memoryModelsCache.scnet, error: memoryModelsCache.error, source: 'memory_cache', baseUrl: getActiveScnetBaseUrl() }
  }

  const endpoints = process.env.SCNET_BASE_URL?.trim()
    ? [process.env.SCNET_BASE_URL.trim().replace(/\/+$/, '')]
    : SCNET_DEFAULT_ENDPOINTS

  let lastErr = null
  for (const endpoint of endpoints) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(endpoint + '/models', {
          headers: {
            Authorization: 'Bearer ' + apiKey,
            Accept: 'application/json'
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(15000)
        })
        if (!res.ok) {
          const bodySnippet = (await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 200)
          const err = new Error(`HTTP ${res.status}${bodySnippet ? ': ' + bodySnippet : ''}`)
          err.status = res.status
          err.retryable = res.status >= 500 || res.status === 429 || res.status === 408
          throw err
        }
        const payload = await res.json()
        const rawList = extractRawModelList(payload)
        const models = rawList
          .map(raw => {
            const id = String(raw?.id || raw?.model || '').trim()
            if (!id) return null
            const caps = inferCapabilitiesFromModel(raw, 'scnet')
            return {
              slug: 'scnet:' + id,
              provider: 'scnet',
              model_id: id,
              display_name: String(raw?.name || raw?.display_name || id).slice(0, 80),
              version_label: String(raw?.version || raw?.owned_by || 'SCNet').slice(0, 64),
              base_url: endpoint,
              enabled: true,
              capabilities: caps,
              source: 'discovered',
              use_case: caps.type === 'embedding' ? 'embedding' : 'chat'
            }
          })
          .filter(Boolean)

        memoryModelsCache = { at: Date.now(), scnet: models, error: null, baseUrl: endpoint }
        await persistScnetCache(env, { models, error: null })
        return { models, error: null, source: 'live', baseUrl: endpoint }
      } catch (err) {
        lastErr = err
        if (err?.status === 401 || err?.status === 403) break
        const retryable = err?.retryable || err?.name === 'TimeoutError' || err?.name === 'AbortError' || /fetch|network|econnreset|socket/i.test(String(err?.message || ''))
        if (attempt === 0 && retryable) continue
        break
      }
    }
  }

  const errMsg = String(lastErr?.message || 'discovery_failed').slice(0, 240)
  console.warn('[scnet-discovery]', errMsg)
  memoryModelsCache.error = errMsg

  // Preserve prior DB cached models (never wipe them on transient failure) and record error
  let cachedModels = Array.isArray(memoryModelsCache.scnet) ? memoryModelsCache.scnet : []
  if (env?.serviceKey) {
    try {
      const r = await supabaseRest(env, '/rest/v1/gpaway_ai_models_cache?provider=eq.scnet&limit=1')
      if (r.ok) {
        const [row] = await r.json()
        if (Array.isArray(row?.models) && row.models.length) {
          cachedModels = row.models
        }
      }
    } catch {}
  }
  await persistScnetCache(env, { models: cachedModels, error: errMsg })
  if (cachedModels.length) {
    return { models: cachedModels, error: errMsg, source: 'db_cache' }
  }
  return { models: [], error: errMsg, source: 'error' }
}

/**
 * Built-in DeepSeek official fallback models (used when SCNet hits budget cap or fails).
 */
function getDeepSeekModels() {
  if (!normalizeApiKey(process.env.DEEPSEEK_API_KEY)) return []
  return [
    {
      slug: 'deepseek:deepseek-flash',
      provider: 'deepseek',
      model_id: 'deepseek-flash',
      display_name: 'DeepSeek V4.1 Flash',
      version_label: 'DeepSeek Official',
      base_url: DEEPSEEK_BASE_URL,
      enabled: true,
      use_case: 'chat',
      source: 'builtin',
      capabilities: {
        type: 'chat',
        vision: false,
        tools: true,
        streaming: true,
        context_window: 131072,
        reasoning_levels: ['off', 'low', 'high', 'max']
      }
    },
    {
      slug: 'deepseek:deepseek-v4-pro',
      provider: 'deepseek',
      model_id: 'deepseek-v4-pro',
      display_name: 'DeepSeek V4 Pro',
      version_label: 'DeepSeek Official',
      base_url: DEEPSEEK_BASE_URL,
      enabled: true,
      use_case: 'chat',
      source: 'builtin',
      capabilities: {
        type: 'chat',
        vision: false,
        tools: true,
        streaming: true,
        context_window: 131072,
        reasoning_levels: ['off', 'low', 'high', 'max']
      }
    }
  ]
}

async function loadDbModelConfigs(env) {
  if (!env?.serviceKey) return []
  const r = await supabaseRest(env, '/rest/v1/gpaway_ai_model_configs?order=sort_order.asc,created_at.asc')
  if (!r.ok) return []
  const rows = await r.json()
  return Array.isArray(rows) ? rows : []
}

/**
 * Assemble unified model registry: SCNet discovered + DeepSeek official + Supabase overrides/custom models.
 * Secret API keys are NEVER returned in public/admin views.
 */
async function getModelRegistry(env, { forceRefresh = false, includeDisabled = false, forAdmin = false } = {}) {
  const [scnetResult, dbConfigs, stateRes] = await Promise.all([
    discoverScnetModels(env, { force: forceRefresh }),
    loadDbModelConfigs(env),
    env?.serviceKey
      ? supabaseRest(env, '/rest/v1/gpaway_ai_provider_state?select=*')
      : Promise.resolve(null)
  ])
  const states = stateRes && stateRes.ok ? await stateRes.json().catch(() => []) : []
  const stateMap = Object.fromEntries((Array.isArray(states) ? states : []).map(s => [s.provider, s]))

  const baseModels = [...scnetResult.models, ...getDeepSeekModels()]
  const bySlug = new Map(baseModels.map(m => [m.slug, m]))
  const overridesByTarget = new Map()

  for (const cfg of dbConfigs) {
    if (cfg.override_of) {
      overridesByTarget.set(cfg.override_of, cfg)
    } else if (bySlug.has(cfg.slug)) {
      const existing = bySlug.get(cfg.slug)
      bySlug.set(cfg.slug, {
        ...existing,
        id: cfg.id,
        display_name: cfg.display_name || existing.display_name,
        model_id: cfg.model_id || existing.model_id,
        base_url: cfg.base_url || existing.base_url,
        enabled: cfg.enabled,
        is_default: cfg.is_default,
        use_case: cfg.use_case || existing.use_case,
        version_label: cfg.version_label || existing.version_label,
        capabilities: { ...existing.capabilities, ...(cfg.capabilities || {}) },
        has_custom_key: Boolean(cfg.api_key_enc),
        ...(forAdmin ? { api_key_masked: maskApiKey(cfg.api_key_enc), last_test_ok: cfg.last_test_ok, last_tested_at: cfg.last_tested_at, last_test_error: cfg.last_test_error } : {}),
        _api_key_enc: cfg.api_key_enc || null,
        source: 'configured'
      })
    } else {
      bySlug.set(cfg.slug, {
        id: cfg.id,
        slug: cfg.slug,
        provider: cfg.provider,
        model_id: cfg.model_id,
        display_name: cfg.display_name,
        version_label: cfg.version_label || 'Custom',
        base_url: cfg.base_url,
        enabled: cfg.enabled,
        is_default: cfg.is_default,
        use_case: cfg.use_case || 'chat',
        capabilities: { type: cfg.use_case === 'embedding' ? 'embedding' : 'chat', vision: false, tools: true, streaming: true, context_window: 65536, reasoning_levels: ['off'], ...(cfg.capabilities || {}) },
        has_custom_key: Boolean(cfg.api_key_enc),
        ...(forAdmin ? { api_key_masked: maskApiKey(cfg.api_key_enc), last_test_ok: cfg.last_test_ok, last_tested_at: cfg.last_tested_at, last_test_error: cfg.last_test_error } : {}),
        _api_key_enc: cfg.api_key_enc || null,
        source: 'custom'
      })
    }
  }

  // Apply overrides: keep frontend slug/display option name, swap underlying endpoint/model_id/key & expose actual version_label
  for (const [targetSlug, cfg] of overridesByTarget.entries()) {
    const base = bySlug.get(targetSlug)
    bySlug.set(targetSlug, {
      ...(base || {}),
      id: cfg.id,
      slug: targetSlug,
      display_name: cfg.display_name || base?.display_name || targetSlug,
      provider: cfg.provider || base?.provider || 'custom',
      base_url: cfg.base_url || base?.base_url,
      model_id: cfg.model_id,
      version_label: cfg.version_label || cfg.model_id,
      enabled: cfg.enabled,
      is_default: cfg.is_default,
      use_case: cfg.use_case || base?.use_case || 'chat',
      override_of: targetSlug,
      capabilities: { ...(base?.capabilities || {}), ...(cfg.capabilities || {}) },
      has_custom_key: Boolean(cfg.api_key_enc),
      ...(forAdmin ? { api_key_masked: maskApiKey(cfg.api_key_enc), last_test_ok: cfg.last_test_ok, last_tested_at: cfg.last_tested_at, last_test_error: cfg.last_test_error } : {}),
      _api_key_enc: cfg.api_key_enc || null,
      source: 'override'
    })
  }

  let models = [...bySlug.values()].map(m => {
    const provState = stateMap[m.provider]
    const providerEnabled = provState ? provState.enabled !== false : true
    const effectiveEnabled = m.enabled !== false && providerEnabled
    return { ...m, effective_enabled: effectiveEnabled }
  })

  if (!includeDisabled) {
    models = models.filter(m => m.effective_enabled)
  }

  // Determine defaults by use case (prefer SCNet first when available!)
  const scnetState = stateMap.scnet
  const defaults = {
    chat: scnetState?.default_chat_model || models.find(m => m.provider === 'scnet' && m.capabilities?.type === 'chat' && m.effective_enabled)?.slug || models.find(m => m.capabilities?.type === 'chat' && m.effective_enabled)?.slug || 'deepseek:deepseek-flash',
    admin_archive: scnetState?.default_archive_model || models.find(m => m.provider === 'scnet' && m.capabilities?.type === 'chat' && m.effective_enabled)?.slug || models.find(m => m.capabilities?.type === 'chat' && m.effective_enabled)?.slug || 'deepseek:deepseek-flash',
    embedding: scnetState?.default_embedding_model || models.find(m => m.provider === 'scnet' && m.capabilities?.type === 'embedding' && m.effective_enabled)?.slug || models.find(m => m.capabilities?.type === 'embedding' && m.effective_enabled)?.slug || null
  }

  return {
    models: models.map(m => {
      if (forAdmin) {
        const copy = { ...m }
        delete copy._api_key_enc
        return copy
      }
      const { _api_key_enc, has_custom_key, base_url, ...pub } = m
      return pub
    }),
    _rawModels: models,
    defaults,
    discovery: {
      scnetError: scnetResult.error,
      scnetSource: scnetResult.source,
      scnetCount: scnetResult.models.length,
      deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY?.trim())
    },
    providerStates: stateMap
  }
}

/**
 * Resolve execution credentials (server-only, never sent to client).
 */
function resolveCredentials(modelEntry) {
  if (!modelEntry) return null
  let apiKey = null
  if (modelEntry._api_key_enc) {
    apiKey = normalizeApiKey(decryptApiKey(modelEntry._api_key_enc))
  } else if (modelEntry.provider === 'scnet') {
    apiKey = normalizeApiKey(process.env.SCNET_API_KEY) || null
  } else if (modelEntry.provider === 'deepseek') {
    apiKey = normalizeApiKey(process.env.DEEPSEEK_API_KEY) || null
  }
  const baseUrl = modelEntry.base_url || (modelEntry.provider === 'scnet' ? getActiveScnetBaseUrl() : DEEPSEEK_BASE_URL)
  if (!apiKey) return null
  return { apiKey, baseUrl: baseUrl.replace(/\/+$/, '') }
}

/**
 * Match a DeepSeek official fallback model for a given capability requirement.
 */
function findFallbackModel(rawModels, { requireVision = false, requireTools = false, preferredTier = 'flash' } = {}) {
  const dsModels = rawModels.filter(m => m.provider === 'deepseek' && m.effective_enabled && m.capabilities?.type === 'chat')
  if (!dsModels.length) return { model: null, capabilityMismatch: '没有可用的 DeepSeek 官方备用模型' }
  const capable = dsModels.filter(m => (!requireVision || m.capabilities?.vision) && (!requireTools || m.capabilities?.tools))
  if (!capable.length) {
    const missing = []
    if (requireVision) missing.push('图片视觉识别')
    if (requireTools) missing.push('工具调用')
    return {
      model: null,
      capabilityMismatch: `备用 DeepSeek 模型不支持当前任务所需的「${missing.join('、')}」能力，已停止静默降级以保护分析准确性。`
    }
  }
  if (preferredTier === 'pro') {
    return { model: capable.find(m => m.model_id.includes('pro')) || capable[0], capabilityMismatch: null }
  }
  return { model: capable.find(m => m.model_id.includes('flash')) || capable[0], capabilityMismatch: null }
}

/**
 * Test a candidate model configuration before activating it.
 */
async function testModelConfig({ provider, baseUrl, modelId, apiKey, useCase = 'chat' }) {
  const safeBase = provider === 'scnet'
    ? (baseUrl ? await assertSafeOutboundUrl(baseUrl) : getActiveScnetBaseUrl())
    : provider === 'deepseek' ? DEEPSEEK_BASE_URL : await assertSafeOutboundUrl(baseUrl)
  const key = normalizeApiKey(apiKey) || (provider === 'scnet' ? normalizeApiKey(process.env.SCNET_API_KEY) : provider === 'deepseek' ? normalizeApiKey(process.env.DEEPSEEK_API_KEY) : '')
  if (!key) return { ok: false, error: '未提供 API 密钥' }
  const start = Date.now()
  try {
    if (useCase === 'embedding') {
      const r = await fetch(safeBase + '/embeddings', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelId, input: ['GPAway connectivity test'] })
      })
      if (!r.ok) return { ok: false, error: `上游返回 HTTP ${r.status}` }
      const d = await r.json()
      const dim = Array.isArray(d?.data?.[0]?.embedding) ? d.data[0].embedding.length : 0
      if (!dim) return { ok: false, error: '上游未返回有效向量数据' }
      return { ok: true, latencyMs: Date.now() - start, embeddingDim: dim }
    }
    const r = await fetch(safeBase + '/chat/completions', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelId, max_tokens: 16, messages: [{ role: 'user', content: 'Reply OK' }] })
    })
    if (!r.ok) {
      const txt = await r.text().catch(() => '')
      return { ok: false, error: `上游返回 HTTP ${r.status}${txt ? ': ' + txt.slice(0, 120) : ''}` }
    }
    const d = await r.json()
    if (!d?.choices?.[0]?.message) return { ok: false, error: '上游响应格式不符合 OpenAI 兼容规范' }
    return { ok: true, latencyMs: Date.now() - start, modelVersion: d?.model || modelId }
  } catch (err) {
    return { ok: false, error: '连接测试失败：' + String(err?.message || 'timeout').slice(0, 140) }
  }
}

module.exports = {
  SCNET_BASE_URL,
  SCNET_DEFAULT_ENDPOINTS,
  getActiveScnetBaseUrl,
  DEEPSEEK_BASE_URL,
  normalizeApiKey,
  extractRawModelList,
  inferCapabilitiesFromModel,
  humanizeModelName,
  discoverScnetModels,
  getDeepSeekModels,
  getModelRegistry,
  resolveCredentials,
  findFallbackModel,
  testModelConfig
}
