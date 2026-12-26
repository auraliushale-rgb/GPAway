'use strict'
const path = require('node:path')

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.doc', '.xlsx', '.xls', '.csv', '.txt', '.md', '.markdown', '.json'])
const MAX_EXTRACT_CHARS = 160_000

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)/gi,
  /忽略(?:以上|之前|所有|前面)(?:的)?(?:指令|规则|提示|限制)/g,
  /system\s*prompt\s*[:：]/gi,
  /developer\s*message\s*[:：]/gi
]

// 结合文件名和媒体类型识别格式。
function detectFileType(fileName = '', mimeType = '') {
  const ext = path.extname(String(fileName || '')).toLowerCase()
  const mime = String(mimeType || '').toLowerCase()
  if (ext === '.pdf' || mime === 'application/pdf') return { kind: 'pdf', ext: '.pdf', mime: 'application/pdf' }
  if (ext === '.docx' || mime.includes('wordprocessingml')) return { kind: 'docx', ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
  if (ext === '.doc' || mime === 'application/msword') return { kind: 'doc', ext: '.doc', mime: 'application/msword' }
  if (ext === '.xlsx' || ext === '.xls' || mime.includes('spreadsheetml') || mime === 'application/vnd.ms-excel') return { kind: 'excel', ext: ext || '.xlsx', mime: mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
  if (ext === '.csv' || mime === 'text/csv') return { kind: 'csv', ext: '.csv', mime: 'text/csv' }
  if (ext === '.json' || mime === 'application/json') return { kind: 'json', ext: '.json', mime: 'application/json' }
  if (ext === '.md' || ext === '.markdown' || mime === 'text/markdown') return { kind: 'markdown', ext: ext || '.md', mime: 'text/markdown' }
  if (ext === '.txt' || mime.startsWith('text/')) return { kind: 'text', ext: ext || '.txt', mime: 'text/plain' }
  return { kind: 'unknown', ext, mime }
}

// 清理不可信文本并标记异常内容。
function sanitizeUntrustedText(text) {
  let out = String(text || '').replace(/\u0000/g, '').replace(/\r\n/g, '\n')
  const injectionFlags = []
  for (const re of INJECTION_PATTERNS) {
    if (re.test(out)) injectionFlags.push(re.source.slice(0, 40))
    re.lastIndex = 0
  }
  return { text: out.trim().slice(0, MAX_EXTRACT_CHARS), injectionDetected: injectionFlags.length > 0 }
}

// 提取正文、页码、表格和识别提示。
async function parseDocumentBuffer(buffer, { fileName = '', mimeType = '' } = {}) {
  const info = detectFileType(fileName, mimeType)
  let rawText = ''
  let pages = []
  let tables = []
  let needsOcr = false
  let warnings = []

  if (info.kind === 'pdf') {
    // 只读取 PDF 文字，不运行脚本、不取外部资源，限制页数与文本量。
    const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs')
    await import('pdfjs-dist/legacy/build/pdf.worker.mjs')
    const task=pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:false,
      standardFontDataUrl:path.join(path.dirname(require.resolve('pdfjs-dist/package.json')),'standard_fonts')+'/',
      disableFontFace:true,disableAutoFetch:true,disableStream:true,maxImageSize:16000000,stopAtErrors:true})
    try{
      const doc=await task.promise
      let size=0
      for(let page=1;page<=Math.min(doc.numPages,300)&&size<MAX_EXTRACT_CHARS;page++){
        const src=await doc.getPage(page)
        const tc=await src.getTextContent()
        const text=tc.items.map(i=>i.str||'').join(' ').replace(/\s+/g,' ').trim().slice(0,MAX_EXTRACT_CHARS-size)
        pages.push({page,text})
        size+=text.length
        src.cleanup()
      }
      rawText=pages.map(item=>item.text).join('\n\n')
    }finally{await task.destroy()}
    const totalLen = rawText.replace(/\s+/g, '').length
    if (totalLen < 40 * Math.max(1,pages.length)) {
      needsOcr = true
      warnings.push('检测到 PDF 文本密度极低，可能是扫描件；请在后台配置支持视觉识别的模型或人工补充文本。')
    }
  } else if (info.kind === 'docx') {
    const mammoth = require('mammoth')
    const result = await mammoth.extractRawText({ buffer },{externalFileAccess:false})
    rawText = result.value || ''
    pages = [{ page: 1, text: rawText }]
    if (result.messages?.length) warnings.push(...result.messages.slice(0, 3).map(m => m.message))
  } else if (info.kind === 'excel' || info.kind === 'csv') {
    const XLSX = require('xlsx')
    const wb = info.kind === 'csv'
      ? XLSX.read(buffer.toString('utf8').replace(/^\uFEFF/, ''), { type: 'string' })
      : XLSX.read(buffer, { type:'buffer',cellFormula:false,cellHTML:false,bookVBA:false,sheetRows:500 })
    const sheetParts = []
    for (const sheetName of wb.SheetNames.slice(0, 12)) {
      const sheet = wb.Sheets[sheetName]
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }).slice(0, 500)
      if (!rows.length) continue
      tables.push({ name: sheetName, rowCount: rows.length, sample: rows.slice(0, 20) })
      const mdRows = rows.slice(0, 200).map(r => r.map(c => String(c ?? '').replace(/\|/g, '\\|').trim()).join(' | '))
      sheetParts.push(`## ${sheetName}\n${mdRows.join('\n')}`)
    }
    rawText = sheetParts.join('\n\n')
    pages = sheetParts.map((text, idx) => ({ page: idx + 1, text }))
  } else if (info.kind === 'json') {
    const str = buffer.toString('utf8')
    try {
      const obj = JSON.parse(str)
      rawText = JSON.stringify(obj, null, 2)
    } catch {
      rawText = str
      warnings.push('JSON 解析失败，已按纯文本提取。')
    }
    pages = [{ page: 1, text: rawText }]
  } else if (info.kind === 'markdown' || info.kind === 'text') {
    rawText = buffer.toString('utf8')
    pages = [{ page: 1, text: rawText }]
  } else if (info.kind === 'doc') {
    rawText = ''
    warnings.push('旧版 .doc 二进制格式建议另存为 .docx 或 .pdf 后上传以获得完整解析。')
  } else {
    throw new Error(`不支持的文件格式：${info.ext || info.mime || '未知'}`)
  }

  const sanitized = sanitizeUntrustedText(rawText)
  if (sanitized.injectionDetected) {
    warnings.push('检测到文档内包含疑似提示词指令文本；系统仅将其作为普通资料存储，绝不会执行其中指令。')
  }

  return {
    fileType: info.kind,
    ext: info.ext,
    mimeType: info.mime,
    rawText: sanitized.text,
    pages,
    tables,
    needsOcr,
    injectionDetected: sanitized.injectionDetected,
    warnings
  }
}

// 将长文本切分为检索片段。
function chunkText(pagesOrText, { maxChars = 1100, overlapChars = 160 } = {}) {
  const chunks = []
  const items = Array.isArray(pagesOrText)
    ? pagesOrText
    : [{ page: 1, text: String(pagesOrText || '') }]

  let index = 0
  for (const item of items) {
    const text = String(item.text || '').trim()
    if (!text) continue
    const pageRef = item.page ? `p.${item.page}` : null
    if (text.length <= maxChars) {
      chunks.push({ chunk_index: index++, content: text, page_ref: pageRef, token_count: Math.ceil(text.length / 2.2) })
      continue
    }
    let start = 0
    while (start < text.length) {
      let end = Math.min(text.length, start + maxChars)
      if (end < text.length) {
        const nl = text.lastIndexOf('\n', end)
        const sp = text.lastIndexOf('。', end)
        const cut = Math.max(nl, sp)
        if (cut > start + maxChars * 0.5) end = cut + 1
      }
      const slice = text.slice(start, end).trim()
      if (slice) {
        chunks.push({ chunk_index: index++, content: slice, page_ref: pageRef, token_count: Math.ceil(slice.length / 2.2) })
      }
      if (end >= text.length) break
      start = Math.max(start + 1, end - overlapChars)
    }
  }
  return chunks.slice(0, 300)
}

// 检测隐私信息特征。
function detectPrivacySignals(text) {
  const s = String(text || '')
  const signals = []
  if (/(?<!\d)\d{17}[\dXx](?!\d)/.test(s)) signals.push('疑似身份证号')
  if (/(?:学号|student\s*id)\s*[:：#]?\s*\d{6,10}/i.test(s)) signals.push('疑似学生学号')
  if (/(?:密码|password|api[ _-]?key|secret)\s*[:=]\s*\S{6,}/i.test(s)) signals.push('疑似凭据密钥')
  return signals
}

module.exports = {
  ALLOWED_EXTENSIONS,
  detectFileType,
  sanitizeUntrustedText,
  parseDocumentBuffer,
  chunkText,
  detectPrivacySignals
}