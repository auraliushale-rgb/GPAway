'use strict'
const { supabaseRest } = require('./supabase')
const { assertAiConsent } = require('./ai-consent')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Apply a user-confirmed academic plan draft into gpaway_account_state.
 * Stores an immutable snapshot so the student can undo immediately.
 */
// 处理学业方案应用请求。
async function handlePlanApply(req, res, auth) {
  res.setHeader('Cache-Control', 'private, no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).end()
  }
  const consentCheck = await assertAiConsent(auth)
  if (!consentCheck.ok) return res.status(consentCheck.status).json(consentCheck.body)

  const uid = auth.user.id
  const op = String(req.body?.op || 'apply')

  if (op === 'undo') {
    const snapshotId = String(req.body?.snapshotId || '').trim()
    if (!UUID_RE.test(snapshotId)) return res.status(400).json({ error: '无效快照 ID。' })
    const sr = await supabaseRest(
      auth.env,
      `/rest/v1/gpaway_ai_plan_snapshots?id=eq.${encodeURIComponent(snapshotId)}&user_id=eq.${encodeURIComponent(uid)}&reverted_at=is.null&limit=1`
    )
    const [snap] = sr.ok ? await sr.json() : []
    if (!snap) return res.status(404).json({ error: '未找到可撤销的计划更改。' })
    const nextRev = (Number(snap.previous_revision) || 1) + 2
    const wr = await supabaseRest(
      auth.env,
      `/rest/v1/gpaway_account_state?user_id=eq.${encodeURIComponent(uid)}`,
      {
        method: 'PATCH',
        headers: { apikey: auth.env.publicKey, Authorization: auth.bearer, Prefer: 'return=representation' },
        body: { state: snap.previous_state, revision: nextRev, updated_at: new Date().toISOString() }
      }
    )
    if (!wr.ok) return res.status(503).json({ error: '撤销失败，请刷新重试。' })
    await supabaseRest(auth.env, `/rest/v1/gpaway_ai_plan_snapshots?id=eq.${encodeURIComponent(snapshotId)}`, {
      method: 'PATCH',
      body: { reverted_at: new Date().toISOString() }
    })
    return res.json({ ok: true, state: snap.previous_state, revision: nextRev })
  }

  // Apply confirmed draft
  if (req.body?.confirmed !== true) {
    return res.status(400).json({ error: '未经用户明确确认，不得修改现有正式学业计划。' })
  }
  const terms = Array.isArray(req.body?.terms) ? req.body.terms : []
  if (!terms.length) return res.status(400).json({ error: '计划内容为空。' })

  const curRes = await supabaseRest(
    auth.env,
    `/rest/v1/gpaway_account_state?select=state,revision&user_id=eq.${encodeURIComponent(uid)}&limit=1`,
    { headers: { apikey: auth.env.publicKey, Authorization: auth.bearer } }
  )
  if (!curRes.ok) return res.status(503).json({ error: '无法读取当前学业记录。' })
  const [row] = await curRes.json()
  if (!row?.state) return res.status(404).json({ error: '尚未初始化个人学业档案。' })

  const prevState = structuredClone(row.state)
  const nextState = structuredClone(row.state)
  nextState.US = nextState.US || { records: {}, rules: {} }
  nextState.US.records = nextState.US.records || {}
  nextState.registrations = nextState.registrations || {}

  const added = []
  for (const t of terms) {
    const termKey = /^[0-3]-[春夏秋冬]季$/.test(String(t.term || '')) ? String(t.term) : null
    const list = Array.isArray(t.courses) ? t.courses : []
    for (const c of list) {
      const code = String(c.code || '').trim().toUpperCase().replace(/\s+/g, ' ')
      if (!/^[A-Z]{2,8} \d{4}[A-Z]?$/.test(code)) continue
      if (!nextState.US.records[code]) {
        nextState.US.records[code] = {
          status: 3, // Planned
          grade: '',
          credit: Number.isFinite(Number(c.credits)) ? Number(c.credits) : 3,
          confirmed: true,
          notes: '由 Lauds 规划草案经本人确认添加'
        }
        added.push({ code, term: termKey || 'planned' })
      }
      if (termKey) {
        nextState.registrations[termKey] = Array.isArray(nextState.registrations[termKey]) ? nextState.registrations[termKey] : []
        if (!nextState.registrations[termKey].includes(code)) {
          nextState.registrations[termKey].push(code)
        }
      }
    }
  }

  if (!added.length) {
    return res.json({ ok: true, added: [], message: '所选课程已存在于你的计划中。' })
  }

  const snapRes = await supabaseRest(auth.env, '/rest/v1/gpaway_ai_plan_snapshots', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: {
      user_id: uid,
      session_id: UUID_RE.test(req.body?.sessionId || '') ? req.body.sessionId : null,
      message_id: UUID_RE.test(req.body?.messageId || '') ? req.body.messageId : null,
      previous_state: prevState,
      previous_revision: row.revision,
      applied_patch: { added, terms }
    }
  })
  const [snapshot] = snapRes.ok ? await snapRes.json() : []

  const nextRev = (Number(row.revision) || 1) + 1
  const patchRes = await supabaseRest(
    auth.env,
    `/rest/v1/gpaway_account_state?user_id=eq.${encodeURIComponent(uid)}&revision=eq.${encodeURIComponent(row.revision)}`,
    {
      method: 'PATCH',
      headers: { apikey: auth.env.publicKey, Authorization: auth.bearer, Prefer: 'return=representation' },
      body: { state: nextState, revision: nextRev, updated_at: new Date().toISOString() }
    }
  )
  if (!patchRes.ok) return res.status(503).json({ error: '保存失败，请重试。' })
  const updated = await patchRes.json()
  if (!updated?.length) return res.status(409).json({ error: '你的学业数据已在其他窗口更新，请刷新后重试。' })

  return res.json({
    ok: true,
    added,
    snapshotId: snapshot?.id || null,
    state: nextState,
    revision: nextRev
  })
}

module.exports = { handlePlanApply }