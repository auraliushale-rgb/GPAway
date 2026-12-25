(() => {
  'use strict'
  const panel = document.getElementById('panel-ai-db')
  if (!panel) return

  const toastEl = document.getElementById('ad-toast')
  let toastTimer = null
  const showToast = (msg, isErr = false) => {
    if (!toastEl || !msg) return
    toastEl.textContent = msg
    toastEl.classList.toggle('is-error', isErr)
    toastEl.classList.add('is-visible')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3200)
  }
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

  const DOC_TYPE_LABELS = {
    all: '全部类型',
    university_ranking: '大学排名',
    grad_program: '研究生项目',
    admission_requirement: '申请条件',
    prerequisite_map: '先修对照',
    syllabus: '课程大纲',
    curriculum_plan: '培养方案',
    policy: '政策通知',
    general: '通用资料'
  }
  const REVIEW_LABELS = {
    all: '全部状态',
    published: '已发布',
    pending_review: '待审核',
    draft: '草稿',
    rejected: '已拒绝'
  }

  let state = {
    docs: [],
    rules: {},
    q: '',
    docType: 'all',
    reviewStatus: 'all',
    selected: new Set(),
    detail: null,
    showTextModal: false,
    showRulesModal: false,
    uploading: false
  }

  async function api(action, opts = {}) {
    const qs = opts.query ? '&' + new URLSearchParams(opts.query).toString() : ''
    const res = await fetch(`/api/admin?action=${encodeURIComponent(action)}${qs}`, {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(90_000)
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(json.error || `请求失败 (HTTP ${res.status})`)
    return json
  }

  async function load() {
    window.GPAwayAdminSetPanelLoading?.(panel, true)
    try {
      const data = await api('ai-db-list', { query: { q: state.q, docType: state.docType, reviewStatus: state.reviewStatus } })
      state.docs = data.documents || []
      state.rules = data.rules || {}
      render()
    } catch (err) {
      showToast(err.message, true)
    } finally {
      window.GPAwayAdminSetPanelLoading?.(panel, false)
    }
  }

  function statusPill(doc) {
    if (doc.status === 'failed') return '<span class="ad-pill-box ad-pill-red">解析失败</span>'
    if (doc.status === 'processing' || doc.status === 'uploaded') return '<span class="ad-pill-box ad-pill-amber">处理中</span>'
    if (doc.review_status === 'published') return '<span class="ad-pill-box ad-pill-green">已发布</span>'
    if (doc.review_status === 'pending_review') return '<span class="ad-pill-box ad-pill-amber">待审核</span>'
    if (doc.review_status === 'rejected') return '<span class="ad-pill-box ad-pill-red">已拒绝</span>'
    return '<span class="ad-pill-box ad-pill-neutral">草稿</span>'
  }

  function render() {
    const rows = state.docs.map(d => `
      <tr>
        <td style="width:32px;"><input type="checkbox" data-kb-chk="${esc(d.id)}" ${state.selected.has(d.id) ? 'checked' : ''}></td>
        <td>
          <div class="ad-cell-primary">${esc(d.title)} <span style="font-size:11px;color:#85858B;">v${d.current_version || 1}</span></div>
          <div class="ad-cell-sub">${esc(d.file_name || '文本录入')}${d.applicable_year ? ' · ' + esc(d.applicable_year) : ''}${d.conflict_flags?.length ? ` · <span style="color:#FCD34D;">${d.conflict_flags.length} 项待核</span>` : ''}</div>
        </td>
        <td><span class="ad-pill-box ad-pill-neutral">${esc(DOC_TYPE_LABELS[d.doc_type] || d.doc_type)}</span></td>
        <td style="font-size:12px;color:#A1A1A6;white-space:nowrap;">${esc(d.updatedAtFormatted || '—')}</td>
        <td>${statusPill(d)}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="ad-btn ad-btn-sm" data-kb-open="${esc(d.id)}">查看/编辑</button>
          ${d.status === 'failed' ? `<button type="button" class="ad-btn ad-btn-sm" data-kb-retry="${esc(d.id)}">重试</button>` : ''}
          ${d.review_status !== 'published' ? `<button type="button" class="ad-btn ad-btn-sm ad-btn-primary" data-kb-pub="${esc(d.id)}">发布</button>` : ''}
          <button type="button" class="ad-btn ad-btn-sm ad-btn-danger" data-kb-del="${esc(d.id)}">删除</button>
        </td>
      </tr>`).join('')

    panel.innerHTML = `
      <header class="ad-page-head">
        <div class="ad-page-head-left">
          <h1>AI 数据库管理</h1>
          <span style="font-size:13px;color:#A1A1A6;">共 ${state.docs.length} 份共享资料（所有模型自动共用）</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="file" id="kb-file-input" multiple accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.txt,.md,.json" hidden>
          <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="kb-upload-btn" ${state.uploading ? 'disabled' : ''}>${state.uploading ? '上传解析中…' : '上传 / 批量上传'}</button>
          <button type="button" class="ad-btn ad-btn-sm" id="kb-text-btn">文字录入</button>
          <button type="button" class="ad-btn ad-btn-sm" id="kb-reindex-btn">重索引全部向量</button>
          <button type="button" class="ad-btn ad-btn-sm" id="kb-rules-btn">归档规则</button>
        </div>
      </header>

      <div class="ad-toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="kb-filter-type" style="height:36px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            ${Object.entries(DOC_TYPE_LABELS).map(([k, v]) => `<option value="${k}" ${state.docType === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          <select id="kb-filter-status" style="height:36px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            ${Object.entries(REVIEW_LABELS).map(([k, v]) => `<option value="${k}" ${state.reviewStatus === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
          ${state.selected.size ? `
            <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="kb-batch-pub">批量发布 (${state.selected.size})</button>
            <button type="button" class="ad-btn ad-btn-sm ad-btn-danger" id="kb-batch-del">批量删除</button>
          ` : ''}
        </div>
        <input type="search" id="kb-search" class="ad-search" placeholder="搜索资料名称 / 分类 / 标签" value="${esc(state.q)}">
      </div>

      <div class="ad-card">
        <div class="ad-table-wrap">
          <table class="ad-table">
            <thead><tr><th></th><th>资料名称 / 版本</th><th>分类</th><th>更新时间</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="6" style="text-align:center;color:#85858B;padding:28px;">暂无共享知识库资料，点击右上角上传或录入文字资料</td></tr>'}</tbody>
          </table>
        </div>
      </div>

      ${state.showTextModal ? `
        <div style="position:fixed;inset:0;z-index:220;background:rgba(0,0,0,0.68);display:flex;align-items:center;justify-content:center;padding:16px;">
          <div class="ad-card ad-card-pad" style="width:min(580px,100%);display:grid;gap:10px;">
            <h3 style="margin:0;color:#EDEDED;">录入文字资料（自动归档与索引）</h3>
            <input id="kb-t-title" placeholder="资料标题" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input id="kb-t-year" placeholder="适用年份（如 2026）" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
              <input id="kb-t-url" placeholder="官方来源链接（可选）" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            </div>
            <textarea id="kb-t-body" rows="8" placeholder="粘贴院校申请要求、先修课映射、培养方案或排名说明..." style="border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:10px;resize:vertical;"></textarea>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" class="ad-btn ad-btn-sm" id="kb-t-cancel">取消</button>
              <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="kb-t-submit">提交并自动归档</button>
            </div>
          </div>
        </div>` : ''}

      ${state.showRulesModal ? `
        <div style="position:fixed;inset:0;z-index:220;background:rgba(0,0,0,0.68);display:flex;align-items:center;justify-content:center;padding:16px;">
          <div class="ad-card ad-card-pad" style="width:min(480px,100%);display:grid;gap:12px;">
            <h3 style="margin:0;color:#EDEDED;">自动归档与审核规则</h3>
            <label style="display:flex;gap:8px;font-size:13px;color:#EDEDED;"><input type="checkbox" id="kb-r-auto" ${state.rules.auto_archive !== false ? 'checked' : ''}> 上传后自动调用统一 AI 识别分类、摘要与结构化字段</label>
            <label style="display:flex;gap:8px;font-size:13px;color:#EDEDED;"><input type="checkbox" id="kb-r-publow" ${state.rules.auto_publish_low_risk ? 'checked' : ''}> 允许低风险且无冲突资料自动发布</label>
            <label style="display:flex;gap:8px;font-size:13px;color:#EDEDED;"><input type="checkbox" id="kb-r-conflict" ${state.rules.require_review_on_conflict !== false ? 'checked' : ''}> 检测到重复/冲突/过期资料时强制人工审核</label>
            <label style="display:flex;gap:8px;font-size:13px;color:#EDEDED;"><input type="checkbox" id="kb-r-privacy" ${state.rules.require_review_on_privacy !== false ? 'checked' : ''}> 检测到疑似隐私字段时强制人工审核</label>
            <p style="margin:0;font-size:12px;color:#A1A1A6;">当前向量模型：${esc(state.rules.active_embedding_model || '尚未索引')}（维度 ${esc(state.rules.active_embedding_dim || '—')}）</p>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" class="ad-btn ad-btn-sm" id="kb-r-cancel">取消</button>
              <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="kb-r-save">保存规则</button>
            </div>
          </div>
        </div>` : ''}

      ${state.detail ? `
        <div style="position:fixed;inset:0;z-index:220;background:rgba(0,0,0,0.68);display:flex;align-items:center;justify-content:center;padding:16px;">
          <div class="ad-card ad-card-pad" style="width:min(720px,100%);max-height:88vh;overflow-y:auto;display:grid;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <h3 style="margin:0;color:#EDEDED;">资料详情 · v${state.detail.document.current_version}</h3>
              <button type="button" class="ad-btn ad-btn-sm" id="kb-d-close">关闭</button>
            </div>
            <input id="kb-d-title" value="${esc(state.detail.document.title)}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
              <select id="kb-d-type" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
                ${Object.entries(DOC_TYPE_LABELS).filter(([k]) => k !== 'all').map(([k, v]) => `<option value="${k}" ${state.detail.document.doc_type === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
              <input id="kb-d-year" placeholder="适用年份" value="${esc(state.detail.document.applicable_year || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
              <input id="kb-d-url" placeholder="来源链接" value="${esc(state.detail.document.source_url || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
            </div>
            <textarea id="kb-d-summary" rows="3" placeholder="摘要" style="border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:10px;">${esc(state.detail.document.summary || '')}</textarea>
            ${state.detail.document.conflict_flags?.length ? `<div style="padding:10px;border-radius:8px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);font-size:12.5px;color:#FCD34D;"><strong>待审核提示：</strong>${state.detail.document.conflict_flags.map(f => esc(f.detail || f.type)).join('；')}</div>` : ''}
            <div style="font-size:12.5px;color:#A1A1A6;">
              结构化记录：${state.detail.structuredRecords?.length || 0} 条 · 索引分片：${state.detail.chunks?.length || 0} 个 · 历史版本：${state.detail.versions?.length || 0} 版
            </div>
            ${state.detail.versions?.length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">${state.detail.versions.map(v => `<button type="button" class="ad-btn ad-btn-sm" data-kb-rollback="${v.version_no}" ${v.version_no === state.detail.document.current_version ? 'disabled' : ''}>回滚至 v${v.version_no}</button>`).join('')}</div>` : ''}
            <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
              <button type="button" class="ad-btn ad-btn-sm" id="kb-d-save">保存编辑</button>
              <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="kb-d-publish">审核并发布最新版本</button>
            </div>
          </div>
        </div>` : ''}
    `

    panel.querySelector('#kb-upload-btn')?.addEventListener('click', () => panel.querySelector('#kb-file-input')?.click())
    panel.querySelector('#kb-file-input')?.addEventListener('change', async e => {
      const files = [...(e.target.files || [])]
      if (!files.length) return
      state.uploading = true; render()
      let okCount = 0
      for (const f of files) {
        try {
          const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result || ''))
            reader.onerror = () => reject(new Error('读取文件失败'))
            reader.readAsDataURL(f)
          })
          await api('ai-db-upload', { method: 'POST', body: { fileName: f.name, mimeType: f.type, base64, idempotencyKey: `${f.name}:${f.size}:${f.lastModified}` } })
          okCount++
        } catch (err) {
          showToast(`${f.name} 失败：${err.message}`, true)
        }
      }
      state.uploading = false
      showToast(`已处理完成 ${okCount}/${files.length} 份文件`)
      load()
    })
    panel.querySelector('#kb-text-btn')?.addEventListener('click', () => { state.showTextModal = true; render() })
    panel.querySelector('#kb-t-cancel')?.addEventListener('click', () => { state.showTextModal = false; render() })
    panel.querySelector('#kb-t-submit')?.addEventListener('click', async () => {
      try {
        await api('ai-db-text', {
          method: 'POST',
          body: {
            title: panel.querySelector('#kb-t-title').value.trim(),
            applicableYear: panel.querySelector('#kb-t-year').value.trim(),
            sourceUrl: panel.querySelector('#kb-t-url').value.trim(),
            text: panel.querySelector('#kb-t-body').value
          }
        })
        state.showTextModal = false
        showToast('已录入并自动归档索引')
        load()
      } catch (err) { showToast(err.message, true) }
    })
    panel.querySelector('#kb-rules-btn')?.addEventListener('click', () => { state.showRulesModal = true; render() })
    panel.querySelector('#kb-r-cancel')?.addEventListener('click', () => { state.showRulesModal = false; render() })
    panel.querySelector('#kb-r-save')?.addEventListener('click', async () => {
      try {
        await api('ai-db-rules', {
          method: 'POST',
          body: {
            auto_archive: panel.querySelector('#kb-r-auto').checked,
            auto_publish_low_risk: panel.querySelector('#kb-r-publow').checked,
            require_review_on_conflict: panel.querySelector('#kb-r-conflict').checked,
            require_review_on_privacy: panel.querySelector('#kb-r-privacy').checked
          }
        })
        state.showRulesModal = false
        showToast('已保存归档与审核规则')
        load()
      } catch (err) { showToast(err.message, true) }
    })
    panel.querySelector('#kb-reindex-btn')?.addEventListener('click', async () => {
      if (!confirm('确认使用当前向量模型重新索引全部共享知识库分片？')) return
      try {
        const res = await api('ai-db-reindex', { method: 'POST', body: {} })
        showToast(res.ok ? `重索引完成：${res.result?.reindexed || 0} 个分片` : (res.result?.error || '重索引失败'), !res.ok)
        load()
      } catch (err) { showToast(err.message, true) }
    })
    panel.querySelector('#kb-filter-type')?.addEventListener('change', e => { state.docType = e.target.value; load() })
    panel.querySelector('#kb-filter-status')?.addEventListener('change', e => { state.reviewStatus = e.target.value; load() })
    panel.querySelector('#kb-search')?.addEventListener('input', e => { state.q = e.target.value; clearTimeout(panel._st); panel._st = setTimeout(load, 260) })
    panel.querySelectorAll('[data-kb-chk]').forEach(c => c.addEventListener('change', () => {
      if (c.checked) state.selected.add(c.dataset.kbChk); else state.selected.delete(c.dataset.kbChk)
      render()
    }))
    panel.querySelector('#kb-batch-pub')?.addEventListener('click', async () => {
      await api('ai-db-publish', { method: 'POST', body: { ids: [...state.selected], decision: 'publish' } })
      state.selected.clear(); showToast('已批量发布'); load()
    })
    panel.querySelector('#kb-batch-del')?.addEventListener('click', async () => {
      if (!confirm('确认批量删除选中的资料？删除后旧资料立即停止参与 AI 回答。')) return
      await api('ai-db-delete', { method: 'POST', body: { ids: [...state.selected] } })
      state.selected.clear(); showToast('已删除'); load()
    })
    panel.querySelectorAll('[data-kb-open]').forEach(b => b.addEventListener('click', async () => {
      try { state.detail = await api('ai-db-detail', { query: { id: b.dataset.kbOpen } }); render() } catch (err) { showToast(err.message, true) }
    }))
    panel.querySelectorAll('[data-kb-pub]').forEach(b => b.addEventListener('click', async () => {
      try { await api('ai-db-publish', { method: 'POST', body: { id: b.dataset.kbPub, decision: 'publish' } }); showToast('已发布至所有模型共享知识库'); load() } catch (err) { showToast(err.message, true) }
    }))
    panel.querySelectorAll('[data-kb-retry]').forEach(b => b.addEventListener('click', async () => {
      try { await api('ai-db-retry', { method: 'POST', body: { id: b.dataset.kbRetry } }); showToast('已重试处理'); load() } catch (err) { showToast(err.message, true) }
    }))
    panel.querySelectorAll('[data-kb-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('确认删除此资料？')) return
      try { await api('ai-db-delete', { method: 'POST', body: { id: b.dataset.kbDel } }); showToast('已删除'); load() } catch (err) { showToast(err.message, true) }
    }))
    panel.querySelector('#kb-d-close')?.addEventListener('click', () => { state.detail = null; render() })
    panel.querySelector('#kb-d-save')?.addEventListener('click', async () => {
      try {
        await api('ai-db-update', {
          method: 'POST',
          body: {
            id: state.detail.document.id,
            title: panel.querySelector('#kb-d-title').value.trim(),
            docType: panel.querySelector('#kb-d-type').value,
            applicableYear: panel.querySelector('#kb-d-year').value.trim(),
            sourceUrl: panel.querySelector('#kb-d-url').value.trim(),
            summary: panel.querySelector('#kb-d-summary').value.trim()
          }
        })
        showToast('已保存编辑')
        state.detail = null; load()
      } catch (err) { showToast(err.message, true) }
    })
    panel.querySelector('#kb-d-publish')?.addEventListener('click', async () => {
      try {
        await api('ai-db-publish', { method: 'POST', body: { id: state.detail.document.id, decision: 'publish' } })
        showToast('已审核并发布最新版本')
        state.detail = null; load()
      } catch (err) { showToast(err.message, true) }
    })
    panel.querySelectorAll('[data-kb-rollback]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(`确认回滚至 v${b.dataset.kbRollback}？`)) return
      try {
        await api('ai-db-rollback', { method: 'POST', body: { id: state.detail.document.id, versionNo: Number(b.dataset.kbRollback) } })
        showToast(`已回滚至 v${b.dataset.kbRollback}`)
        state.detail = null; load()
      } catch (err) { showToast(err.message, true) }
    }))
  }

  window.GPAwayAdminAiDbLoad = load
})()