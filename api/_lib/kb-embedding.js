'use strict'
const { randomUUID } = require('node:crypto')
const { supabaseRest } = require('./supabase')
const { getModelRegistry, resolveCredentials } = require('./ai-models')
const { assertSafeOutboundUrl } = require('./ai-crypto')
const { reserveScnetBudget, settleScnetBudget, releaseScnetBudget, calculateCallCost, getFxRateCnyPerUsd } = require('./ai-budget')

/**
 * Resolve the active embedding model (prefers SCNet available embedding models).
 */
// 选择向量化模型。
async function resolveEmbeddingModel(env) {
  const registry = await getModelRegistry(env)
  const slug = registry.defaults.embedding
  let entry = slug ? registry._rawModels.find(m => m.slug === slug && m.effective_enabled) : null
  if (!entry) {
    entry = registry._rawModels.find(m => m.effective_enabled && (m.capabilities?.type === 'embedding' || m.use_case === 'embedding'))
  }
  return entry || null
}

/**
 * Generate embeddings in batches with SCNet budget control and zero silent model mixing.
 */
// 生成文本向量。
async function generateEmbeddings(env, texts, { admin = null, modelEntry = null } = {}) {
  const clean = (Array.isArray(texts) ? texts : [texts]).map(t => String(t || '').trim().slice(0, 6000)).filter(Boolean)
  if (!clean.length) return { vectors: [], model: null, dim: 0 }

  const entry = modelEntry || await resolveEmbeddingModel(env)
  if (!entry) {
    return { vectors: [], model: null, dim: 0, unavailable: true, note: '当前账号暂无可用向量模型，已使用关键词与结构化检索。' }
  }
  const creds = resolveCredentials(entry)
  if (!creds) {
    return { vectors: [], model: null, dim: 0, unavailable: true, note: '向量模型凭证未配置，已降级为关键词检索。' }
  }
  if (entry.provider === 'custom') {
    await assertSafeOutboundUrl(creds.baseUrl)
  }

  const vectors = []
  const batchSize = 16
  let dim = 0
  let totalTokens = 0
  const fx = await getFxRateCnyPerUsd(env)

  for (let i = 0; i < clean.length; i += batchSize) {
    const batch = clean.slice(i, i + batchSize)
    const reqId = randomUUID()
    let reservation = null
    if (entry.provider === 'scnet') {
      reservation = await reserveScnetBudget(env, {
        requestId: reqId,
        taskType: 'kb_embedding',
        model: entry.model_id,
        maxTokens: batch.reduce((s, t) => s + Math.ceil(t.length / 2), 0),
        admin
      })
      if (!reservation.allowed) {
        return { vectors: [], model: null, dim: 0, unavailable: true, note: 'SCNet 预算已达上限，向量索引暂停，仍可使用关键词与结构化检索。' }
      }
    }

    try {
      const r = await fetch(creds.baseUrl + '/embeddings', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
        headers: {
          Authorization: 'Bearer ' + creds.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ model: entry.model_id, input: batch })
      })
      if (!r.ok) {
        if (reservation) await releaseScnetBudget(env, reqId).catch(() => {})
        throw new Error(`Embedding HTTP ${r.status}`)
      }
      const data = await r.json()
      const rows = (data?.data || []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      for (const row of rows) {
        if (!Array.isArray(row?.embedding) || !row.embedding.length) throw new Error('Invalid embedding vector')
        if (!dim) dim = row.embedding.length
        vectors.push(row.embedding)
      }
      const usedTok = Number(data?.usage?.total_tokens || data?.usage?.prompt_tokens || batch.reduce((s, t) => s + Math.ceil(t.length / 2.2), 0))
      totalTokens += usedTok
      const costInfo = calculateCallCost({
        provider: entry.provider,
        modelId: entry.model_id,
        capabilities: entry.capabilities,
        promptTokens: usedTok,
        completionTokens: 0,
        fxRate: fx.rate,
        fxSource: fx.source
      })
      if (reservation) {
        await settleScnetBudget(env, reqId, costInfo, { prompt_tokens: usedTok, total_tokens: usedTok }).catch(() => {})
      }
      if (env?.serviceKey) {
        supabaseRest(env, '/rest/v1/gpaway_analysis_logs', {
          method: 'POST',
          body: {
            request_id: reqId,
            user_id: null,
            provider: entry.provider,
            task_type: 'kb_embedding',
            model: entry.model_id,
            model_version: entry.version_label || entry.model_id,
            effort: 'off',
            online: false,
            has_scan: false,
            status: 'ok',
            prompt_tokens: usedTok,
            completion_tokens: 0,
            reasoning_tokens: 0,
            cache_hit_tokens: 0,
            total_tokens: usedTok,
            cost_nano_cny: costInfo.costNanoCny,
            cost_usd_micros: costInfo.costUsdMicros,
            original_cost: costInfo.originalCost,
            original_currency: costInfo.originalCurrency,
            fx_rate: costInfo.fxRate,
            pricing_source: costInfo.pricingSource
          }
        }).catch(() => {})
      }
    } catch (err) {
      if (reservation) await releaseScnetBudget(env, reqId).catch(() => {})
      return { vectors: [], model: null, dim: 0, unavailable: true, note: '向量生成失败：' + String(err?.message || 'error').slice(0, 80) }
    }
  }

  return { vectors, model: entry.model_id, dim, totalTokens, unavailable: false }
}

module.exports = {
  resolveEmbeddingModel,
  generateEmbeddings
}