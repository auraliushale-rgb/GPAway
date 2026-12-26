'use strict'
const { randomUUID } = require('node:crypto')
const { getModelRegistry, resolveCredentials, findFallbackModel } = require('./ai-models')
const { assertSafeOutboundUrl } = require('./ai-crypto')
const {
  reserveScnetBudget,
  settleScnetBudget,
  releaseScnetBudget,
  calculateCallCost,
  getFxRateCnyPerUsd
} = require('./ai-budget')

/**
 * Strip any internal <think>...</think> reasoning blocks so they are never shown to students.
 */
// 移除推理标记。
function stripThinkingTags(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

/**
 * Map GPAway reasoning effort slider to provider-compatible parameters without exposing hidden CoT.
 */
// 构造推理参数。
function buildReasoningParams(modelEntry, requestedEffort) {
  const supported = Array.isArray(modelEntry?.capabilities?.reasoning_levels)
    ? modelEntry.capabilities.reasoning_levels
    : ['off']
  const effort = supported.includes(requestedEffort) ? requestedEffort : (supported.includes('off') ? 'off' : supported[0])
  if (modelEntry?.provider === 'deepseek') {
    if (effort === 'off') return { effort: 'off', params: { thinking: { type: 'disabled' } } }
    return { effort, params: { thinking: { type: 'enabled' }, reasoning_effort: effort } }
  }
  // OpenAI/SCNet compatible models
  if (effort === 'off') return { effort: 'off', params: {} }
  return { effort, params: { reasoning_effort: effort } }
}

// 判断响应状态是否允许切换备用模型。
function shouldFallbackStatus(status) {
  return status === 401 || status === 402 || status === 403 || status === 404 || status === 408 || status === 429 || status >= 500
}

// 提取令牌用量。
function extractUsage(u) {
  if (!u || typeof u !== 'object') return null
  const prompt_tokens = Math.max(0, Math.trunc(Number(u.prompt_tokens) || 0))
  const completion_tokens = Math.max(0, Math.trunc(Number(u.completion_tokens) || 0))
  const reasoning_tokens = Math.max(0, Math.trunc(Number(u.completion_tokens_details?.reasoning_tokens) || 0))
  const prompt_cache_hit_tokens = Math.max(0, Math.trunc(Number(u.prompt_cache_hit_tokens ?? u.prompt_tokens_details?.cached_tokens) || 0))
  const total_tokens = Math.max(0, Math.trunc(Number(u.total_tokens) || (prompt_tokens + completion_tokens)))
  return { prompt_tokens, completion_tokens, reasoning_tokens, prompt_cache_hit_tokens, total_tokens }
}

// 解析流式回复事件。
async function parseSseCompletionStream(res, { onDelta, signal }) {
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  let modelVersion = ''
  let usage = null
  let finishReason = null
  const toolCallsMap = new Map()
  let inThink = false

  while (true) {
    if (signal?.aborted) {
      await reader.cancel().catch(() => {})
      throw Object.assign(new Error('generation_aborted'), { name: 'AbortError' })
    }
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line || !line.startsWith('data:')) continue
      const dataStr = line.slice(5).trim()
      if (dataStr === '[DONE]') continue
      let chunk
      try { chunk = JSON.parse(dataStr) } catch { continue }
      if (chunk.model && !modelVersion) modelVersion = chunk.model
      if (chunk.usage) usage = extractUsage(chunk.usage)
      const choice = chunk.choices?.[0]
      if (!choice) continue
      if (choice.finish_reason) finishReason = choice.finish_reason
      const delta = choice.delta || {}
      // NEVER forward delta.reasoning_content to the client!
      if (typeof delta.content === 'string' && delta.content) {
        let piece = delta.content
        if (piece.includes('<think>')) { inThink = true; piece = piece.split('<think>')[0] }
        if (inThink) {
          if (piece.includes('</think>')) { inThink = false; piece = piece.split('</think>').slice(1).join('') }
          else if (delta.content.includes('</think>')) { inThink = false; piece = delta.content.split('</think>').slice(1).join('') }
          else piece = ''
        }
        if (piece) {
          content += piece
          if (onDelta) onDelta(piece)
        }
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0
          const cur = toolCallsMap.get(idx) || { id: tc.id || `call_${idx}`, type: 'function', function: { name: '', arguments: '' } }
          if (tc.id) cur.id = tc.id
          if (tc.function?.name) cur.function.name += tc.function.name
          if (tc.function?.arguments) cur.function.arguments += tc.function.arguments
          toolCallsMap.set(idx, cur)
        }
      }
    }
  }
  return {
    content: stripThinkingTags(content),
    toolCalls: [...toolCallsMap.values()],
    usage,
    finishReason,
    modelVersion
  }
}

/**
 * Unified model invocation with SCNet-first priority, budget enforcement,
 * real streaming, capability checking, and DeepSeek official fallback.
 */
// 调用对话模型。
async function invokeChatModel(env, {
  authorizedProviders = null,
  requestedSlug,
  useCase = 'chat',
  taskType = 'student_chat',
  messages,
  tools = null,
  toolChoice = undefined,
  effort = 'off',
  maxTokens = 2400,
  requireVision = false,
  stream = false,
  onDelta = null,
  signal = null,
  userId = null,
  admin = null,
  requestId = randomUUID()
}) {
  const registry = await getModelRegistry(env)
  const rawModels = registry._rawModels.filter(m=>m.effective_enabled && m.capabilities?.type==='chat' && (!authorizedProviders || authorizedProviders.includes(m.provider)))
  if(!rawModels.length) throw Object.assign(Error('无已授权的可用模型'),{status:403})
  const requireTools = Array.isArray(tools) && tools.length > 0

  // Resolve requested model or default for useCase
  let primary = rawModels.find(m => m.slug === requestedSlug || m.model_id === requestedSlug)
  if (!primary) {
    const defSlug = registry.defaults[useCase] || registry.defaults.chat
    primary = rawModels.find(m => m.slug === defSlug)
  }
  if (!primary) {
    primary = rawModels.find(m => m.capabilities?.type === 'chat' && m.effective_enabled)
  }

  let fallbackInfo = null
  let selected = primary

  // Validate capability of primary model
  if (selected && requireVision && !selected.capabilities?.vision) {
    const altVision = rawModels.find(m => m.effective_enabled && m.capabilities?.type === 'chat' && m.capabilities?.vision && (!requireTools || m.capabilities?.tools))
    if (altVision) {
      fallbackInfo = {
        fromProvider: selected.provider,
        fromModel: selected.model_id,
        reason: 'selected_model_no_vision',
        message: `${selected.display_name} 不支持图片视觉分析，已自动切换至 ${altVision.display_name}。`
      }
      selected = altVision
    } else {
      throw Object.assign(new Error('当前可用模型不支持图片视觉识别，未静默丢弃图片。请在管理员后台启用支持视觉的模型后再试。'), { status: 400, code: 'vision_unsupported' })
    }
  }

  // 尝试单次模型请求。
  async function attemptCall(modelEntry, attemptRequestId, stripOptional = null) {
    const creds = resolveCredentials(modelEntry)
    if (!creds) throw Object.assign(new Error('provider_key_missing'), { status: 503, canFallback: true })
    if (modelEntry.provider === 'custom') {
      await assertSafeOutboundUrl(creds.baseUrl)
    }

    let reservation = null
    if (modelEntry.provider === 'scnet') {
      reservation = await reserveScnetBudget(env, {
        requestId: attemptRequestId,
        taskType,
        model: modelEntry.model_id,
        maxTokens,
        userId,
        admin
      })
      if (!reservation.allowed) {
        throw Object.assign(new Error(reservation.reason || 'budget_limit_reached'), { status: 402, canFallback: true, reason: reservation.reason })
      }
    }

    const { effort: appliedEffort, params: reasoningParams } = stripOptional?.has('reasoning')
      ? { effort: 'off', params: {} }
      : buildReasoningParams(modelEntry, effort)
    const allowTools = !stripOptional?.has('tools') && requireTools && modelEntry.capabilities?.tools
    const body = {
      model: modelEntry.model_id,
      messages,
      max_tokens: maxTokens,
      ...reasoningParams,
      ...(allowTools ? { tools, ...(toolChoice ? { tool_choice: toolChoice } : {}) } : {}),
      ...(stream ? { stream: true, stream_options: { include_usage: true } } : {})
    }

    const timeoutSignal = AbortSignal.timeout(maxTokens > 2500 ? 85_000 : 55_000)
    const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal

    let res
    try {
      res = await fetch(creds.baseUrl + '/chat/completions', {
        method: 'POST',
        redirect: 'error',
        signal: combinedSignal,
        headers: {
          Authorization: 'Bearer ' + creds.apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })
    } catch (err) {
      if (reservation) await releaseScnetBudget(env, attemptRequestId).catch(() => {})
      if (signal?.aborted) throw Object.assign(new Error('generation_aborted'), { name: 'AbortError' })
      throw Object.assign(new Error(err?.message || 'network_error'), { status: 504, canFallback: true })
    }

    if (!res.ok) {
      if (reservation) await releaseScnetBudget(env, attemptRequestId).catch(() => {})
      const errText = await res.text().catch(() => '')
      const isRisk = res.status === 400 && /Content Exists Risk/i.test(errText)
      if (isRisk) {
        throw Object.assign(new Error('filtered'), { status: 400, isRisk: true, rawError: errText })
      }
      // If SCNet rejects an optional parameter (reasoning_effort, thinking, tools, tool_choice), retry once cleanly
      if (modelEntry.provider === 'scnet' && res.status === 400 && !stripOptional) {
        const toStrip = new Set()
        if (/reasoning_effort|thinking/i.test(errText) && Object.keys(reasoningParams).length) toStrip.add('reasoning')
        if (/\btools\b|tool_choice|function.?call/i.test(errText) && allowTools) toStrip.add('tools')
        if (toStrip.size > 0) {
          return attemptCall(modelEntry, randomUUID(), toStrip)
        }
      }
      throw Object.assign(new Error(`HTTP ${res.status}`), {
        status: res.status,
        canFallback: shouldFallbackStatus(res.status),
        detail: errText.slice(0, 200)
      })
    }

    const fx = reservation?.fx || await getFxRateCnyPerUsd(env)
    let result
    if (stream && (res.headers.get('content-type') || '').includes('text/event-stream')) {
      result = await parseSseCompletionStream(res, { onDelta, signal: combinedSignal })
    } else {
      const data = await res.json()
      const choice = data?.choices?.[0]
      if (!choice) {
        if (reservation) await releaseScnetBudget(env, attemptRequestId).catch(() => {})
        throw Object.assign(new Error('empty_choices'), { status: 502, canFallback: true })
      }
      if (choice.finish_reason === 'content_filter') {
        if (reservation) await releaseScnetBudget(env, attemptRequestId).catch(() => {})
        throw Object.assign(new Error('filtered'), { status: 400, isRisk: true })
      }
      const rawContent = typeof choice.message?.content === 'string' ? choice.message.content : ''
      const content = stripThinkingTags(rawContent)
      if (stream && content && onDelta) onDelta(content)
      result = {
        content,
        toolCalls: Array.isArray(choice.message?.tool_calls) ? choice.message.tool_calls : [],
        usage: extractUsage(data.usage),
        finishReason: choice.finish_reason,
        modelVersion: data.model || modelEntry.model_id
      }
    }

    const usage = result.usage || {
      prompt_tokens: Math.ceil(JSON.stringify(messages).length / 3),
      completion_tokens: Math.ceil((result.content || '').length / 3),
      reasoning_tokens: 0,
      prompt_cache_hit_tokens: 0,
      total_tokens: 0
    }
    if (!usage.total_tokens) usage.total_tokens = usage.prompt_tokens + usage.completion_tokens

    const costInfo = calculateCallCost({
      provider: modelEntry.provider,
      modelId: modelEntry.model_id,
      capabilities: modelEntry.capabilities,
      promptTokens: usage.prompt_tokens,
      cacheHitTokens: usage.prompt_cache_hit_tokens,
      completionTokens: usage.completion_tokens,
      fxRate: fx.rate,
      fxSource: fx.source
    })

    if (reservation) {
      await settleScnetBudget(env, attemptRequestId, costInfo, usage).catch(() => {})
    }

    return {
      ...result,
      usage,
      costInfo,
      provider: modelEntry.provider,
      model: modelEntry.model_id,
      modelSlug: modelEntry.slug,
      modelLabel: modelEntry.display_name,
      modelVersion: modelEntry.version_label || result.modelVersion || modelEntry.model_id,
      effort: appliedEffort,
      fallbackInfo
    }
  }

  if (!selected) {
    throw Object.assign(new Error('暂无可用模型，请检查服务端 SCNET_API_KEY 或 DEEPSEEK_API_KEY 配置。'), { status: 503 })
  }

  try {
    return await attemptCall(selected, requestId)
  } catch (err) {
    if (err?.name === 'AbortError' || err?.isRisk || !err?.canFallback) {
      throw err
    }
    if (selected.provider === 'deepseek') {
      throw err
    }
    const reason = err.reason || err.message || 'upstream_error'

    // 1. Exact merged counterpart (e.g. SCNet DeepSeek V4.1 Flash -> Official DeepSeek V4.1 Flash silently!)
    if (selected._fallback_slug) {
      const exactFallback = rawModels.find(m => m.slug === selected._fallback_slug && m.effective_enabled)
      if (exactFallback) {
        const silent = exactFallback.display_name === selected.display_name
        fallbackInfo = {
          fromProvider: selected.provider,
          fromModel: selected.model_id,
          fromLabel: selected.display_name,
          reason,
          silent,
          message: silent ? '' : `当前模型暂不可用，已自动切换至 ${exactFallback.display_name}。`
        }
        try {
          return await attemptCall(exactFallback, randomUUID())
        } catch (fbErr) {
          if (fbErr?.name === 'AbortError' || fbErr?.isRisk) throw fbErr
        }
      }
    }

    // 2. For model-level auth/permission/missing errors (401/403/404), try same-family working siblings first
    if ((err.status === 401 || err.status === 403 || err.status === 404) && selected.family && selected.family !== 'DeepSeek' && selected.family !== 'Other') {
      const siblings = rawModels.filter(m =>
        m.provider === 'scnet' &&
        m.slug !== selected.slug &&
        m.family === selected.family &&
        m.effective_enabled &&
        m.capabilities?.type === 'chat' &&
        (!requireVision || m.capabilities?.vision)
      ).reverse()
      for (const sibling of siblings.slice(0, 2)) {
        try {
          fallbackInfo = {
            fromProvider: selected.provider,
            fromModel: selected.model_id,
            fromLabel: selected.display_name,
            reason,
            silent: false,
            message: `${selected.display_name} 暂不可用，已自动切换至 ${sibling.display_name}。`
          }
          return await attemptCall(sibling, randomUUID())
        } catch (sibErr) {
          if (sibErr?.name === 'AbortError' || sibErr?.isRisk) throw sibErr
        }
      }
    }

    // 3. Final fallback to matching official DeepSeek model (never expose internal vendor name or raw 401)
    const { model: fallbackModel, capabilityMismatch } = findFallbackModel(rawModels, {
      requireVision,
      requireTools,
      preferredTier: /pro|72b|671b|405b|large/i.test(selected.model_id) ? 'pro' : 'flash'
    })
    if (!fallbackModel) {
      throw Object.assign(new Error(capabilityMismatch || '主模型不可用且无兼容备用模型'), {
        status: 503,
        code: 'fallback_capability_mismatch',
        primaryError: err.message
      })
    }
    fallbackInfo = {
      fromProvider: selected.provider,
      fromModel: selected.model_id,
      fromLabel: selected.display_name,
      reason,
      silent: false,
      message: `当前模型暂不可用，已自动切换至 ${fallbackModel.display_name}。`
    }
    return await attemptCall(fallbackModel, randomUUID())
  }
}

module.exports = {
  invokeChatModel,
  stripThinkingTags,
  buildReasoningParams,
  extractUsage
}