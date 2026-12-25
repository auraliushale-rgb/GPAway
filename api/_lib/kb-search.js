'use strict'
const { supabaseRest } = require('./supabase')
const { generateEmbeddings, resolveEmbeddingModel } = require('./kb-embedding')

/**
 * Unified server-side retrieval across:
 * 1) Existing structured GPAway catalog (courses, majors, minors, GE) — no duplicate ingestion
 * 2) Published shared KB structured records (exact university/program/GPA/prereq matches)
 * 3) Published shared KB chunks via hybrid keyword + semantic vector search
 *
 * Strictly enforces: published = true, current_version, deleted_at IS NULL,
 * and NEVER reads student private attachments or academic records.
 */
// 检索共享知识库。
async function searchSharedKnowledge(env, { query, docTypes = null, institution = null, courseCodes = [], limit = 8 } = {}) {
  const q = String(query || '').trim()
  const result = {
    chunks: [],
    structured: [],
    sources: [],
    embeddingModel: null,
    mode: 'keyword'
  }
  if (!env?.serviceKey || (!q && !institution && !courseCodes.length)) return result

  // 1. Exact structured KB records query
  try {
    const filters = ['published=eq.true']
    if (institution) {
      filters.push(`institution=ilike.*${encodeURIComponent(institution.replace(/[%*]/g, ''))}*`)
    }
    if (courseCodes.length) {
      const orParts = courseCodes.slice(0, 6).flatMap(c => {
        const clean = encodeURIComponent(String(c).replace(/[%*(),]/g, ''))
        return [`course_code.ilike.*${clean}*`, `wku_candidate_code.ilike.*${clean}*`]
      })
      if (orParts.length) filters.push(`or=(${orParts.join(',')})`)
    }
    const sr = await supabaseRest(
      env,
      `/rest/v1/gpaway_kb_structured_records?${filters.join('&')}&select=id,document_id,record_type,institution,program_name,major_field,applicable_year,course_code,wku_candidate_code,gpa_requirement_raw,gpa_4_scale,gpa_conversion_source,confidence,verification_status,source_url,page_ref,payload&limit=25`
    )
    if (sr.ok) {
      const rows = await sr.json()
      result.structured = Array.isArray(rows) ? rows : []
    }
  } catch {}

  // 2. Hybrid vector + keyword chunk search (only when embedding model matches stored model!)
  if (q) {
    let queryVec = null
    let embedModel = null
    let embedDim = null
    try {
      const activeEntry = await resolveEmbeddingModel(env)
      if (activeEntry) {
        const emb = await generateEmbeddings(env, [q], { modelEntry: activeEntry })
        if (!emb.unavailable && emb.vectors?.[0]?.length) {
          queryVec = `[${emb.vectors[0].join(',')}]`
          embedModel = emb.model
          embedDim = emb.dim
          result.embeddingModel = embedModel
          result.mode = 'hybrid'
        }
      }
    } catch {}

    try {
      const rpcRes = await supabaseRest(env, '/rest/v1/rpc/gpaway_kb_hybrid_search', {
        method: 'POST',
        body: {
          p_query_text: q.slice(0, 500),
          p_query_embedding: queryVec,
          p_embedding_model: embedModel,
          p_embedding_dim: embedDim,
          p_doc_types: Array.isArray(docTypes) && docTypes.length ? docTypes : null,
          p_limit: Math.min(Math.max(Number(limit) || 8, 1), 20)
        }
      })
      if (rpcRes.ok) {
        const chunks = await rpcRes.json()
        result.chunks = Array.isArray(chunks) ? chunks : []
      }
    } catch {}
  }

  // Deduplicate source citations
  const seen = new Set()
  for (const c of result.chunks) {
    const key = `${c.document_id}:${c.page_ref || ''}`
    if (seen.has(key)) continue
    seen.add(key)
    result.sources.push({
      type: 'kb',
      title: c.title,
      docType: c.doc_type,
      url: c.source_url || null,
      year: c.applicable_year || null,
      page: c.page_ref || null,
      reviewStatus: c.review_status,
      matchMode: c.match_mode,
      excerpt: String(c.content || '').slice(0, 260)
    })
  }
  for (const s of result.structured.slice(0, 8)) {
    const key = `struct:${s.document_id}:${s.program_name || s.course_code || s.id}`
    if (seen.has(key)) continue
    seen.add(key)
    result.sources.push({
      type: 'kb_structured',
      title: [s.institution, s.program_name || s.course_code].filter(Boolean).join(' · ') || '共享知识库结构化记录',
      url: s.source_url || null,
      year: s.applicable_year || null,
      page: s.page_ref || null,
      verificationStatus: s.verification_status
    })
  }

  return result
}

module.exports = { searchSharedKnowledge }