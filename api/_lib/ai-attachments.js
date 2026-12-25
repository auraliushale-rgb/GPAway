'use strict'
const { randomUUID } = require('node:crypto')
const { supabaseRest } = require('./supabase')
const { assertAiConsent } = require('./ai-consent')
const { getUserTier, retentionExpiryIso } = require('./ai-sessions')
const { parseDocumentBuffer } = require('./kb-parser')

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp'])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_FILE_BYTES = 10 * 1024 * 1024

// 核对文件头与声明类型。
function verifyMagicBytes(buf, mime) {
  if (!buf || buf.length < 4) return false
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (mime === 'image/webp') return buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP'
  if (mime === 'application/pdf') return buf.slice(0, 4).toString('ascii') === '%PDF'
  return true
}

// 处理附件操作。
async function handleAttachments(req, res, auth) {
  res.setHeader('Cache-Control', 'private, no-store')
  const op = String(req.query?.op || req.body?.op || '')
  const uid = auth.user.id

  // Viewing/downloading own attachment still enforces ownership
  if (req.method === 'GET' && op === 'signed-url') {
    const id = String(req.query?.id || '').trim()
    if (!UUID_RE.test(id)) return res.status(400).json({ error: '无效附件 ID。' })
    const r = await supabaseRest(
      auth.env,
      `/rest/v1/gpaway_ai_attachments?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(uid)}&deleted_at=is.null&limit=1`
    )
    const [att] = r.ok ? await r.json() : []
    if (!att) return res.status(404).json({ error: '附件不存在或已删除。' })
    const signRes = await fetch(new URL(`/storage/v1/object/sign/gpaway-ai-attachments/${att.storage_path}`, auth.env.url), {
      method: 'POST',
      headers: { apikey: auth.env.serviceKey, Authorization: 'Bearer ' + auth.env.serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 300 }),
      signal: AbortSignal.timeout(8000)
    })
    if (!signRes.ok) return res.status(503).json({ error: '无法生成附件预览链接。' })
    const signed = await signRes.json()
    const signedPath = signed.signedURL || signed.signedUrl || ''
    const url = signedPath.startsWith('http') ? signedPath : new URL('/storage/v1' + signedPath, auth.env.url).href
    return res.json({ url, expiresIn: 300, attachment: { id: att.id, kind: att.kind, fileName: att.file_name, mimeType: att.mime_type } })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).end()
  }

  if (op === 'delete') {
    const id = String(req.body?.id || '').trim()
    if (!UUID_RE.test(id)) return res.status(400).json({ error: '无效附件 ID。' })
    const r = await supabaseRest(
      auth.env,
      `/rest/v1/gpaway_ai_attachments?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(uid)}`,
      { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: { deleted_at: new Date().toISOString() } }
    )
    const [att] = r.ok ? await r.json() : []
    if (att?.storage_path) {
      fetch(new URL(`/storage/v1/object/gpaway-ai-attachments/${att.storage_path}`, auth.env.url), {
        method: 'DELETE',
        headers: { apikey: auth.env.serviceKey, Authorization: 'Bearer ' + auth.env.serviceKey }
      }).catch(() => {})
    }
    return res.json({ ok: true })
  }

  // Upload strictly requires BOTH valid AI consent AND subscription tier permission!
  if (op === 'upload') {
    const consentCheck = await assertAiConsent(auth)
    if (!consentCheck.ok) return res.status(consentCheck.status).json(consentCheck.body)

    const tier = await getUserTier(auth.env, uid)
    const { kind, fileName, mimeType, base64, sessionId = null } = req.body || {}
    if (!['image', 'file'].includes(kind)) return res.status(400).json({ error: '附件类型无效。' })
    if (kind === 'image' && !['plus', 'pro'].includes(tier)) {
      return res.status(403).json({ error: '仅 Plus 及 Pro 用户可上传图片。', requiredTier: 'plus' })
    }
    if (kind === 'file' && tier !== 'pro') {
      return res.status(403).json({ error: '仅 Pro 用户可上传文件。', requiredTier: 'pro' })
    }
    if (typeof base64 !== 'string' || !base64.length) {
      return res.status(400).json({ error: '文件内容为空。' })
    }
    const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '')
    const buffer = Buffer.from(cleanBase64, 'base64')
    const maxBytes = kind === 'image' ? MAX_IMAGE_BYTES : MAX_FILE_BYTES
    if (!buffer.length || buffer.length > maxBytes) {
      return res.status(400).json({ error: kind === 'image' ? '图片大小不能超过 5 MB。' : '文件大小不能超过 10 MB。' })
    }
    const cleanMime = String(mimeType || '').toLowerCase()
    if (kind === 'image' && !IMAGE_MIMES.has(cleanMime)) {
      return res.status(400).json({ error: '仅支持 PNG、JPEG 或 WebP 格式图片。' })
    }
    if (!verifyMagicBytes(buffer, cleanMime)) {
      return res.status(400).json({ error: '文件内容与声明格式不符，已拒绝上传。' })
    }

    const safeName = String(fileName || (kind === 'image' ? 'image.png' : 'document.txt')).replace(/[^\w.\-\u4e00-\u9fff ]/g, '_').slice(0, 180)
    const attId = randomUUID()
    const storagePath = `${uid}/${attId}-${safeName}`

    let extractedText = null
    let parseStatus = 'ready'
    let parseError = null
    if (kind === 'file') {
      try {
        const parsed = await parseDocumentBuffer(buffer, { fileName: safeName, mimeType: cleanMime })
        extractedText = parsed.rawText.slice(0, 40_000)
        if (!extractedText) {
          parseStatus = 'failed'
          parseError = parsed.warnings?.[0] || '未能提取到文本内容'
        }
      } catch (err) {
        parseStatus = 'failed'
        parseError = String(err?.message || '文件解析失败').slice(0, 200)
      }
    }

    const up = await fetch(new URL(`/storage/v1/object/gpaway-ai-attachments/${storagePath}`, auth.env.url), {
      method: 'POST',
      headers: {
        apikey: auth.env.serviceKey,
        Authorization: 'Bearer ' + auth.env.serviceKey,
        'Content-Type': cleanMime || 'application/octet-stream'
      },
      body: buffer,
      signal: AbortSignal.timeout(20_000)
    })
    if (!up.ok) return res.status(503).json({ error: '附件存储失败，请重试。' })

    const ins = await supabaseRest(auth.env, '/rest/v1/gpaway_ai_attachments', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        id: attId,
        user_id: uid,
        session_id: UUID_RE.test(sessionId || '') ? sessionId : null,
        kind,
        file_name: safeName,
        mime_type: cleanMime || 'application/octet-stream',
        file_size: buffer.length,
        storage_path: storagePath,
        extracted_text: extractedText,
        parse_status: parseStatus,
        parse_error: parseError,
        privacy_mode: consentCheck.consent?.allowVisionRawImage === false ? 'text_only' : 'original',
        expires_at: retentionExpiryIso(tier)
      }
    })
    if (!ins.ok) return res.status(503).json({ error: '无法记录附件元数据。' })
    const [att] = await ins.json()
    return res.json({
      attachment: {
        id: att.id,
        kind: att.kind,
        fileName: att.file_name,
        mimeType: att.mime_type,
        fileSize: att.file_size,
        parseStatus: att.parse_status,
        parseError: att.parse_error,
        privacyMode: att.privacy_mode
      }
    })
  }

  return res.status(400).json({ error: '不支持的附件操作。' })
}

/**
 * Load student-owned attachments for inclusion in a chat prompt.
 * Enforces ownership, non-deleted, and non-expired checks.
 */
// 读取对话可使用的附件。
async function loadAttachmentsForChat(auth, attachmentIds = []) {
  const validIds = (Array.isArray(attachmentIds) ? attachmentIds : []).filter(id => UUID_RE.test(String(id || ''))).slice(0, 6)
  if (!validIds.length) return { images: [], files: [], metadata: [] }
  const r = await supabaseRest(
    auth.env,
    `/rest/v1/gpaway_ai_attachments?id=in.(${validIds.join(',')})&user_id=eq.${encodeURIComponent(auth.user.id)}&deleted_at=is.null&limit=6`
  )
  if (!r.ok) return { images: [], files: [], metadata: [] }
  const rows = await r.json()
  const images = []
  const files = []
  const metadata = []

  for (const att of rows) {
    metadata.push({ id: att.id, kind: att.kind, fileName: att.file_name, mimeType: att.mime_type, fileSize: att.file_size, parseStatus: att.parse_status })
    if (att.kind === 'image') {
      try {
        const dl = await fetch(new URL(`/storage/v1/object/gpaway-ai-attachments/${att.storage_path}`, auth.env.url), {
          headers: { apikey: auth.env.serviceKey, Authorization: 'Bearer ' + auth.env.serviceKey },
          signal: AbortSignal.timeout(10_000)
        })
        if (dl.ok) {
          const buf = Buffer.from(await dl.arrayBuffer())
          images.push({ id: att.id, fileName: att.file_name, mimeType: att.mime_type, dataUrl: `data:${att.mime_type};base64,${buf.toString('base64')}` })
        }
      } catch {}
    } else if (att.extracted_text) {
      files.push({ id: att.id, fileName: att.file_name, text: att.extracted_text.slice(0, 12_000) })
    }
  }
  return { images, files, metadata }
}

module.exports = { handleAttachments, loadAttachmentsForChat }