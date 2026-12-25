(() => {
  'use strict'

  const ICONS = {
    sidebar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
    newChat: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M7 11v9H4v-9h3Zm3 9h7.5a2 2 0 0 0 2-1.6l1.1-5.4a2 2 0 0 0-2-2.4H14l.8-3.8a1.5 1.5 0 0 0-2.8-1L7 11"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M17 13V4h3v9h-3Zm-3-9H6.5a2 2 0 0 0-2 1.6L3.4 11a2 2 0 0 0 2 2.4H10l-.8 3.8a1.5 1.5 0 0 0 2.8 1L17 13"/></svg>',
    regen: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  }

  function esc(s) {
    return String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;')
  }

  function safeUrl(raw) {
    try {
      const u = new URL(String(raw || ''))
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.href
    } catch {}
    return null
  }

  function renderMarkdown(md) {
    const src = String(md || '').replace(/\r\n/g, '\n')
    const blocks = []
    let text = src.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const id = blocks.length
      blocks.push(`<pre><code class="lang-${esc(lang)}">${esc(code)}</code></pre>`)
      return `\u0000BLOCK${id}\u0000`
    })

    const inline = s => {
      let out = esc(s)
      out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>')
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      return out
    }

    const lines = text.split('\n')
    const html = []
    let inUl = false, inOl = false, inTable = false
    const closeLists = () => {
      if (inUl) { html.push('</ul>'); inUl = false }
      if (inOl) { html.push('</ol>'); inOl = false }
    }
    const closeTable = () => {
      if (inTable) { html.push('</tbody></table>'); inTable = false }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (/^\u0000BLOCK(\d+)\u0000$/.test(line.trim())) {
        closeLists(); closeTable()
        html.push(blocks[Number(line.trim().match(/\d+/)[0])])
        continue
      }
      if (/^\|.+\|$/.test(line.trim()) && lines[i + 1] && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
        closeLists()
        const headCells = line.trim().slice(1, -1).split('|').map(c => `<th>${inline(c.trim())}</th>`).join('')
        html.push(`<table><thead><tr>${headCells}</tr></thead><tbody>`)
        inTable = true
        i++
        continue
      }
      if (inTable) {
        if (/^\|.+\|$/.test(line.trim())) {
          const cells = line.trim().slice(1, -1).split('|').map(c => `<td>${inline(c.trim())}</td>`).join('')
          html.push(`<tr>${cells}</tr>`)
          continue
        } else closeTable()
      }
      if (/^###\s+/.test(line)) { closeLists(); html.push(`<h4>${inline(line.replace(/^###\s+/, ''))}</h4>`); continue }
      if (/^##\s+/.test(line)) { closeLists(); html.push(`<h3>${inline(line.replace(/^##\s+/, ''))}</h3>`); continue }
      if (/^#\s+/.test(line)) { closeLists(); html.push(`<h2>${inline(line.replace(/^#\s+/, ''))}</h2>`); continue }
      if (/^\s*[-*]\s+/.test(line)) {
        if (!inUl) { closeLists(); html.push('<ul>'); inUl = true }
        html.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ''))}</li>`)
        continue
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        if (!inOl) { closeLists(); html.push('<ol>'); inOl = true }
        html.push(`<li>${inline(line.replace(/^\s*\d+\.\s+/, ''))}</li>`)
        continue
      }
      if (!line.trim()) { closeLists(); continue }
      closeLists()
      html.push(`<p>${inline(line)}</p>`)
    }
    closeLists(); closeTable()
    return html.join('\n')
  }

  function groupSessionsByTime(sessions) {
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const yestStr = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
    const weekAgo = Date.now() - 7 * 86400_000
    const groups = [
      { label: '今天', items: [] },
      { label: '昨天', items: [] },
      { label: '最近 7 天', items: [] },
      { label: '更早', items: [] }
    ]
    for (const s of sessions || []) {
      const ts = Date.parse(s.updated_at || s.created_at || '') || Date.now()
      const day = new Date(ts).toISOString().slice(0, 10)
      if (day === todayStr) groups[0].items.push(s)
      else if (day === yestStr) groups[1].items.push(s)
      else if (ts >= weekAgo) groups[2].items.push(s)
      else groups[3].items.push(s)
    }
    return groups.filter(g => g.items.length)
  }

  function effortLabel(val) {
    return ({ off: '快速', low: '轻度', high: '高', max: '最高' })[val] || '快速'
  }

  async function apiFetch(bridge, action, options = {}) {
    const token = await bridge.getAccessToken()
    const uid = bridge.getUserId()
    if (!token || !uid) throw new Error('请先登录 GPAway 账号。')
    const headers = new Headers(options.headers || {})
    headers.set('Authorization', 'Bearer ' + token)
    headers.set('X-GPAway-Account', uid)
    if (options.body && typeof options.body !== 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    const qs = options.query ? '&' + new URLSearchParams(options.query).toString() : ''
    return fetch(`/api/account-status?action=${encodeURIComponent(action)}${qs}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
      signal: options.signal
    })
  }

  function mount(host, owner, bridge) {
    if (host.firstElementChild?.studyOwner === owner) {
      host.firstElementChild.__refresh?.()
      return
    }

    const state = {
      sidebarOpen: window.innerWidth > 960,
      miniOpen: true,
      consentLoaded: false,
      consentValid: false,
      requiresReconsent: false,
      consentVersion: 'ai-v1.0',
      declined: false,
      onboardStep: 1,
      allowVisionRawImage: true,
      tier: 'free',
      models: [],
      selectedModel: '',
      effort: 'off',
      online: false,
      sessions: [],
      showDeleted: false,
      historyQuery: '',
      currentSessionId: null,
      messages: [],
      drafts: new Map(), // sessionId -> text
      attachments: [], // [{ id, kind, fileName, mimeType, fileSize, parseStatus, thumbUrl }]
      risks: [],
      busy: false,
      abortCtrl: null,
      meter: null,
      plusOpen: false,
      modelPopOpen: false
    }

    const root = document.createElement('div')
    root.className = 'gp-ai-shell' + (state.sidebarOpen ? ' sidebar-open' : '')
    root.studyOwner = owner
    host.replaceChildren(root)

    function currentDraftKey() { return state.currentSessionId || '__new__' }

    function renderMiniDashboard() {
      const snap = bridge.getSnapshot() || []
      const us = snap.find(s => s.system === 'US') || {}
      const completed = Number(us.completed || 0)
      const remaining = Number(us.remaining || 0)
      const total = completed + remaining
      const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0
      const topRisk = state.risks[0]

      return `<div class="gp-ai-mini-dash">
        <button type="button" class="gp-ai-mini-head" data-mini-toggle aria-expanded="${state.miniOpen}">
          <span>学业概览</span>
          <span>${state.miniOpen ? '收起' : '展开'}</span>
        </button>
        ${state.miniOpen ? `<div class="gp-ai-mini-body">
          <div class="gp-ai-mini-grid">
            <button type="button" class="gp-ai-mini-stat" data-open-dashboard>
              <small>美方 GPA</small>
              <strong>${us.gpa != null ? Number(us.gpa).toFixed(2) : '—'}</strong>
            </button>
            <button type="button" class="gp-ai-mini-stat" data-open-dashboard>
              <small>已修学分</small>
              <strong>${completed}</strong>
            </button>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--ink-secondary);margin-bottom:4px;">
              <span>毕业进度</span><span>${pct}%</span>
            </div>
            <div class="gp-ai-mini-prog"><span style="width:${pct}%"></span></div>
          </div>
          ${topRisk ? `<button type="button" class="gp-ai-risk-pill ${topRisk.severity === 'high' ? 'is-high' : ''}" data-risk-prompt="${esc(topRisk.actionPrompt || '')}">${esc(topRisk.title)}</button>` : ''}
          <button type="button" class="gp-ai-mini-link" data-open-dashboard>打开完整学业看板 ›</button>
        </div>` : ''}
      </div>`
    }

    function renderSidebar() {
      const groups = groupSessionsByTime(state.sessions)
      const listHtml = groups.length
        ? groups.map(g => `
            <div class="gp-ai-hist-group">${esc(g.label)}</div>
            ${g.items.map(s => `
              <div class="gp-ai-hist-item ${s.id === state.currentSessionId ? 'is-active' : ''}">
                <button type="button" class="gp-ai-hist-title" data-open-session="${esc(s.id)}" title="${esc(s.title)}">${esc(s.title || '新对话')}</button>
                ${state.showDeleted
                  ? `<button type="button" class="gp-ai-hist-act" data-restore-session="${esc(s.id)}" title="恢复">↺</button>`
                  : `<button type="button" class="gp-ai-hist-act" data-rename-session="${esc(s.id)}" title="重命名">✎</button>
                     <button type="button" class="gp-ai-hist-act" data-delete-session="${esc(s.id)}" title="删除">×</button>`
                }
              </div>`).join('')}
          `).join('')
        : `<div style="padding:18px 8px;text-align:center;font-size:12.5px;color:var(--ink-secondary);">${state.showDeleted ? '回收站为空' : '暂无历史对话'}</div>`

      const retLabel = state.tier === 'pro' ? '长期保留' : state.tier === 'plus' ? '保留 1 年' : '保留 1 天'
      return `<aside class="gp-ai-sidebar" aria-label="对话历史与学业概览">
        <div class="gp-ai-sidebar-inner">
          ${renderMiniDashboard()}
          <input type="search" class="gp-ai-hist-search" placeholder="搜索历史对话" value="${esc(state.historyQuery)}" data-hist-search>
          <div class="gp-ai-hist-toolbar">
            <span>历史记录 · ${retLabel}</span>
            <button type="button" data-toggle-deleted>${state.showDeleted ? '返回列表' : '已删除'}</button>
          </div>
          <div class="gp-ai-hist-list">${listHtml}</div>
        </div>
      </aside>
      ${state.sidebarOpen && window.innerWidth <= 900 ? '<div class="gp-ai-sidebar-backdrop" data-close-sidebar></div>' : ''}`
    }

    function renderOnboarding() {
      if (state.declined) {
        return `<div class="gp-ai-onboard-wrap">
          <div class="gp-ai-onboard-card" style="text-align:center;align-items:center;">
            <div class="gp-ai-brand-badge"><img src="/assets/gpaway-logo.svg" alt="GPAway"><span class="gp-ai-brand-pill">AI</span></div>
            <h2>GPAway AI 尚未启用</h2>
            <p class="gp-ai-onboard-lead">你可以继续正常使用学业概览、课程导览、GPA 计算与设置等非 AI 功能；随时可重新启用智能助手。</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
              <button type="button" class="button secondary" data-open-dashboard>进入学业概览</button>
              <button type="button" class="button primary" data-restart-onboard>启用 GPAway AI</button>
            </div>
          </div>
        </div>`
      }

      const step = state.onboardStep
      let body = ''
      if (step === 1) {
        body = `
          <h2>${state.requiresReconsent ? 'GPAway AI 条款已更新' : '认识 GPAway AI'}</h2>
          <p class="gp-ai-onboard-lead">你的个人学业规划与决策助手。结合你授权的真实修读记录、双校课程库与共享知识库，提供可核验的分析与建议。</p>
          <div class="gp-ai-cap-grid">
            <div class="gp-ai-cap-item"><strong>GPA 分析与目标测算</strong><span>使用确定性程序计算当前 GPA、目标所需成绩及方案对比。</span></div>
            <div class="gp-ai-cap-item"><strong>分学期选课规划</strong><span>结合培养方案、先修条件与学分上限，生成可预览保存的草案。</span></div>
            <div class="gp-ai-cap-item"><strong>毕业资格审核</strong><span>对照主修/辅修与通识要求，识别已满足、未完成及学分缺口。</span></div>
            <div class="gp-ai-cap-item"><strong>研究生申请辅助</strong><span>匹配院校硬性门槛、竞争性建议与温肯候选等价先修课程。</span></div>
          </div>
          <div class="gp-ai-onboard-foot">
            <div class="gp-ai-step-dots"><span class="is-active"></span><span></span><span></span></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="button secondary" data-decline-ai>暂不启用</button>
              <button type="button" class="button primary" data-onboard-next>下一步</button>
            </div>
          </div>`
      } else if (step === 2) {
        body = `
          <h2>数据与隐私</h2>
          <p class="gp-ai-onboard-lead">启用前请了解 GPAway AI 的数据读取范围、第三方传输方式及你的控制权利。点击「下一步」不代表已授权。</p>
          <div class="gp-ai-privacy-list">
            <div><strong>读取范围与目的：</strong>仅在你发起分析时，读取你授权的当前账号课程、成绩、GPA、专业及学期记录，用于学业分析与规划。</div>
            <div><strong>图片与附件处理：</strong>在获得授权且所选模型支持视觉识别时，允许将原图交给模型分析，不再强制灰度转换；学生私人附件与学业记录绝不进入全局共享知识库。</div>
            <div><strong>第三方模型传输：</strong>默认优先通过 SCNet 超算互联网模型服务处理，额度或异常时回退至 DeepSeek 官方模型。</div>
            <div><strong>你的管理权利：</strong>可随时在设置或<a href="https://privacy.gpaway.cn/portal/ai" target="_blank" rel="noopener noreferrer">隐私门户</a>撤回授权；撤回后立即停止后续 AI 数据处理，不影响其他非 AI 功能。</div>
          </div>
          <p style="margin:0;font-size:12.5px;color:var(--ink-secondary);">详阅 <a href="/legal/privacy" target="_blank" rel="noopener noreferrer">《隐私权政策》</a>。</p>
          <div class="gp-ai-onboard-foot">
            <div class="gp-ai-step-dots"><span></span><span class="is-active"></span><span></span></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="button secondary" data-onboard-prev>上一步</button>
              <button type="button" class="button primary" data-onboard-next>下一步</button>
            </div>
          </div>`
      } else {
        body = `
          <h2>确认使用条款</h2>
          <p class="gp-ai-onboard-lead">请确认以下协议内容。只有主动勾选并点击「开始使用 GPAway AI」后，服务端才会记录授权并解锁 AI 工作区。</p>
          <div class="gp-ai-privacy-list" style="font-size:13px;">
            <div>当前有效授权版本：<strong>${esc(state.consentVersion)}</strong></div>
            <div>相关文件：<a href="/legal/terms" target="_blank" rel="noopener noreferrer">《服务条款与 AI 使用条款》</a> · <a href="/legal/privacy" target="_blank" rel="noopener noreferrer">《隐私权政策与第三方披露》</a></div>
          </div>
          <label class="gp-ai-consent-check">
            <input type="checkbox" id="gp-ai-vision-toggle" ${state.allowVisionRawImage ? 'checked' : ''}>
            <span>允许在上传图片且模型支持视觉识别时，将原图直接发送给已授权的模型服务以提升识别准确度。（可随时关闭）</span>
          </label>
          <label class="gp-ai-consent-check">
            <input type="checkbox" id="gp-ai-accept-check">
            <span>我已阅读并同意 GPAway AI 使用条款、隐私权政策及第三方模型服务（SCNet / DeepSeek）数据处理说明。</span>
          </label>
          <p id="gp-ai-consent-err" style="margin:0;color:#b91c1c;font-size:12.5px;" hidden></p>
          <div class="gp-ai-onboard-foot">
            <div class="gp-ai-step-dots"><span></span><span></span><span class="is-active"></span></div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="button secondary" data-onboard-prev>上一步</button>
              <button type="button" class="button primary" data-consent-submit>开始使用 GPAway AI</button>
            </div>
          </div>`
      }

      return `<div class="gp-ai-onboard-wrap">
        <div class="gp-ai-onboard-card">
          <div class="gp-ai-brand-badge">
            <img src="/assets/gpaway-logo.svg" alt="GPAway">
            <span class="gp-ai-brand-pill">AI</span>
          </div>
          ${body}
        </div>
      </div>`
    }

    function renderCard(card, msgIdx, cardIdx) {
      if (!card || typeof card !== 'object') return ''
      if (card.type === 'gpa_analysis') {
        const comps = Array.isArray(card.comparisons) && card.comparisons.length
          ? `<div style="display:grid;gap:5px;">${card.comparisons.map(c => `<div class="gp-ai-plan-course"><span>${esc(c.label)}（+${c.extraCredits} 学分）</span><strong>${c.projectedGpa != null ? c.projectedGpa.toFixed(2) : '—'}${c.delta != null ? ` (${c.delta >= 0 ? '+' : ''}${c.delta.toFixed(2)})` : ''}</strong></div>`).join('')}</div>` : ''
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag is-ok">确定性计算</span></div>
          <div class="gp-ai-card-grid">
            <div class="gp-ai-kv"><small>当前 GPA</small><b>${card.currentGpa != null ? card.currentGpa.toFixed(2) : '暂无'}</b></div>
            <div class="gp-ai-kv"><small>已计入绩点学分</small><b>${card.gradedCredits ?? 0}</b></div>
            ${card.targetGpa != null ? `<div class="gp-ai-kv"><small>目标 GPA</small><b>${card.targetGpa.toFixed(2)}</b></div>` : ''}
            ${card.requiredLetter ? `<div class="gp-ai-kv"><small>未来 ${card.plannedCredits} 学分需均达</small><b style="font-size:14px;">${esc(card.requiredLetter)}</b></div>` : ''}
          </div>
          ${comps}
        </div>`
      }
      if (card.type === 'graduation_audit') {
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag">实时核对</span></div>
          <div class="gp-ai-card-grid">
            <div class="gp-ai-kv"><small>已满足课程</small><b>${card.metCount ?? 0} 门</b></div>
            <div class="gp-ai-kv"><small>在修课程</small><b>${card.inProgressCount ?? 0} 门</b></div>
            <div class="gp-ai-kv"><small>尚未满足</small><b>${card.unmetCount ?? 0} 门</b></div>
            <div class="gp-ai-kv"><small>待人工确认</small><b>${card.unverifiedCount ?? 0} 项</b></div>
          </div>
          ${card.unmet?.length ? `<div style="font-size:12.5px;color:var(--ink-secondary);">未完成示例：${card.unmet.slice(0, 8).map(c => esc(c.code)).join('、')}</div>` : ''}
          <div style="font-size:11.5px;color:var(--ink-secondary);">${esc(card.disclaimer || '')}</div>
        </div>`
      }
      if (card.type === 'grad_admissions') {
        const reqs = (card.hardRequirements || []).map(r => {
          const badgeCls = r.status === 'met' ? 'is-ok' : r.status === 'unmet' ? 'is-miss' : 'is-warn'
          const badgeTxt = r.status === 'met' ? '已满足' : r.status === 'unmet' ? '尚未满足' : '无法确认'
          return `<div class="gp-ai-plan-course">
            <span><strong>${esc(r.program)}</strong> (${esc(r.year)}) · 原始要求：${esc(r.gpaRaw)}${r.gpa4Scale != null ? ` · 4.0制 ${r.gpa4Scale}（${esc(r.gpaConversionSource || '参考')}）` : ''}</span>
            <span class="gp-ai-card-tag ${badgeCls}">${badgeTxt}</span>
          </div>`
        }).join('')
        const prereqs = (card.prereqMappings || []).map(p => `<div class="gp-ai-plan-course">
          <span>${esc(p.targetRequirement)} → <strong>${esc(p.wkuCode || '待匹配')}</strong> ${esc(p.wkuCn)} ${p.wkuEn ? `(${esc(p.wkuEn)})` : ''} ${p.credits != null ? `· ${p.credits}学分` : ''}${p.confidence != null ? ` · 置信度 ${Math.round(p.confidence * 100)}%` : ''}</span>
          <span class="gp-ai-card-tag ${p.taken ? 'is-ok' : 'is-warn'}">${p.taken ? '已修' : '候选参考'}</span>
        </div>`).join('')
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag">个人 GPA ${card.studentGpa != null ? Number(card.studentGpa).toFixed(2) : '暂无'}</span></div>
          ${reqs || '<div style="font-size:13px;color:var(--ink-secondary);">知识库暂无已发布的结构化硬性门槛记录。</div>'}
          ${prereqs ? `<div style="font-size:12.5px;font-weight:700;color:var(--ink-strong);">温肯候选先修课程对照（非正式认可）</div>${prereqs}` : ''}
          <div style="font-size:11.5px;color:var(--ink-secondary);">${esc(card.disclaimer || '')}</div>
        </div>`
      }
      if (card.type === 'plan_draft') {
        const termsHtml = (card.terms || []).map((t, ti) => `
          <div>
            <div style="font-size:12.5px;font-weight:700;margin-bottom:4px;">${esc(t.term)}（${t.totalCredits} 学分）</div>
            <div style="display:grid;gap:4px;">
              ${(t.courses || []).map((c, ci) => `
                <div class="gp-ai-plan-course">
                  <span><strong>${esc(c.code)}</strong> ${esc(c.cn)} · ${c.credits} 学分 · <small style="color:var(--ink-secondary);">${esc(c.offeringLabel || '')}</small></span>
                  ${card.confirmed ? '' : `<button type="button" data-remove-plan-course="${msgIdx}:${cardIdx}:${ti}:${ci}" title="移出草案">×</button>`}
                </div>`).join('')}
            </div>
          </div>`).join('')
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag ${card.confirmed ? 'is-ok' : 'is-warn'}">${card.confirmed ? '已保存至个人计划' : '草案待确认'}</span></div>
          ${termsHtml}
          <div class="gp-ai-plan-actions">
            <span style="font-size:11.5px;color:var(--ink-secondary);margin-right:auto;">${esc(card.note || '')}</span>
            ${card.snapshotId ? `<button type="button" class="button secondary" data-undo-plan="${esc(card.snapshotId)}" data-msg-card="${msgIdx}:${cardIdx}">撤销保存</button>` : ''}
            ${card.confirmed ? '' : `<button type="button" class="button primary" data-apply-plan="${msgIdx}:${cardIdx}">确认保存至计划</button>`}
          </div>
        </div>`
      }
      return ''
    }

    function renderMessages() {
      return state.messages.map((m, idx) => {
        if (m.role === 'user') {
          const thumbs = (m.attachments || []).filter(a => a.kind === 'image' && a.previewUrl)
          const files = (m.attachments || []).filter(a => a.kind === 'file')
          return `<div class="gp-ai-msg-user">
            ${thumbs.length ? `<div class="gp-ai-msg-thumbs">${thumbs.map(t => `<img src="${esc(t.previewUrl)}" alt="${esc(t.fileName)}" data-lightbox="${esc(t.previewUrl)}">`).join('')}</div>` : ''}
            ${files.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px;">${files.map(f => `<span class="gp-ai-card-tag">📎 ${esc(f.fileName)}</span>`).join('')}</div>` : ''}
            ${esc(m.content)}
          </div>`
        }
        const stepsHtml = m.steps?.length
          ? `<details class="gp-ai-steps" ${m.streaming ? 'open' : ''}>
              <summary>${m.streaming ? '<span class="gp-ai-dot-run"></span>' : '<span class="gp-ai-dot-done"></span>'}<span>${m.streaming ? esc(m.steps[m.steps.length - 1].label) : `已完成 ${m.steps.length} 个核查步骤`}</span></summary>
              <ul class="gp-ai-steps-list">${m.steps.map(s => `<li><span class="${s.status === 'running' ? 'gp-ai-dot-run' : 'gp-ai-dot-done'}"></span><span>${esc(s.label)}</span></li>`).join('')}</ul>
            </details>` : ''
        const cardsHtml = (m.cards || []).map((c, ci) => renderCard(c, idx, ci)).join('')
        const sourcesHtml = m.sources?.length
          ? `<details class="gp-ai-sources">
              <summary>参考来源（${m.sources.length}）</summary>
              <div class="gp-ai-sources-list">${m.sources.map(s => {
                const href = safeUrl(s.url)
                const label = `${s.official ? '官方 · ' : ''}${s.title}${s.year ? ' (' + s.year + ')' : ''}${s.page ? ' ' + s.page : ''}`
                return href
                  ? `<a class="gp-ai-source-chip" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
                  : `<span class="gp-ai-source-chip">${esc(label)}</span>`
              }).join('')}</div>
            </details>` : ''
        const fallbackHtml = m.fallbackInfo?.message
          ? `<div class="gp-ai-fallback-note">${esc(m.fallbackInfo.message)}</div>` : ''
        const metaHtml = m.modelLabel || m.model
          ? `<div class="gp-ai-model-meta"><span>${esc(m.modelLabel || m.model)}${m.modelVersion ? ' · ' + esc(m.modelVersion) : ''}</span>${m.provider ? `<span class="gp-ai-card-tag">${esc(m.provider.toUpperCase())}</span>` : ''}</div>` : ''
        return `<div class="gp-ai-msg-assistant">
          ${metaHtml}
          ${fallbackHtml}
          ${stepsHtml}
          <div class="gp-ai-prose">${renderMarkdown(m.content || (m.streaming ? '正在分析…' : ''))}</div>
          ${cardsHtml}
          ${sourcesHtml}
          ${!m.streaming ? `<div class="gp-ai-actions">
            <button type="button" class="gp-ai-act-btn" data-copy-msg="${idx}" title="复制" aria-label="复制">${ICONS.copy}</button>
            <button type="button" class="gp-ai-act-btn" data-vote-msg="${idx}:1" aria-pressed="${m.vote === 1}" title="点赞" aria-label="点赞">${ICONS.up}</button>
            <button type="button" class="gp-ai-act-btn" data-vote-msg="${idx}:-1" aria-pressed="${m.vote === -1}" title="点踩" aria-label="点踩">${ICONS.down}</button>
            <button type="button" class="gp-ai-act-btn" data-regen-msg="${idx}" title="重新生成" aria-label="重新生成">${ICONS.regen}</button>
          </div>` : ''}
        </div>`
      }).join('')
    }

    function renderComposer() {
      const selected = state.models.find(m => m.slug === state.selectedModel) || state.models[0]
      const draft = state.drafts.get(currentDraftKey()) || ''
      const supportedEfforts = Array.isArray(selected?.capabilities?.reasoning_levels) ? selected.capabilities.reasoning_levels : ['off']
      const effortIdx = Math.max(0, supportedEfforts.indexOf(state.effort))
      const canImage = ['plus', 'pro'].includes(state.tier)
      const canFile = state.tier === 'pro'
      const hasImageAttached = state.attachments.some(a => a.kind === 'image')
      const visionWarning = hasImageAttached && selected && !selected.capabilities?.vision
        ? `<div class="gp-ai-fallback-note">当前模型 ${esc(selected.display_name)} 不支持图片视觉识别，发送时将尝试切换至支持视觉的模型或提示你更换。</div>` : ''

      return `<div class="gp-ai-composer-wrap">
        <div class="gp-ai-composer">
          ${visionWarning}
          ${state.attachments.length ? `<div class="gp-ai-attach-strip">
            ${state.attachments.map((a, i) => a.kind === 'image' && a.previewUrl
              ? `<div class="gp-ai-thumb"><img src="${esc(a.previewUrl)}" alt="${esc(a.fileName)}"><button type="button" data-rm-att="${i}" aria-label="移除">×</button></div>`
              : `<div class="gp-ai-file-chip"><span>${esc(a.fileName)} · ${a.parseStatus === 'ready' ? '已解析' : a.parseStatus === 'failed' ? '解析失败' : '上传中'}</span><button type="button" data-rm-att="${i}" aria-label="移除">×</button></div>`
            ).join('')}
          </div>` : ''}
          <textarea rows="1" placeholder="输入你的学业问题、选课疑问或目标院校…" data-composer-input ${state.busy ? 'disabled' : ''}>${esc(draft)}</textarea>
          <div class="gp-ai-toolbar">
            <div class="gp-ai-add-wrap">
              <input type="file" id="gp-ai-img-input" accept="image/png,image/jpeg,image/webp" hidden>
              <input type="file" id="gp-ai-file-input" accept=".pdf,.docx,.xlsx,.csv,.txt,.md,.json" hidden>
              <button type="button" class="gp-ai-tool-pill" data-plus-toggle aria-label="添加附件" title="添加图片或文件" style="width:32px;padding:0;justify-content:center;">${ICONS.plus}</button>
              ${state.plusOpen ? `<div class="gp-ai-plus-menu">
                <button type="button" data-upload-image class="${canImage ? '' : 'is-locked'}" title="${canImage ? '上传原图进行分析' : '仅 Plus 及 Pro 用户可用'}">
                  <span>上传图片</span>
                  ${canImage ? '' : `<span>${ICONS.lock} <span class="gp-ai-tier-badge">Plus+</span></span>`}
                </button>
                <button type="button" data-upload-file class="${canFile ? '' : 'is-locked'}" title="${canFile ? '上传文档进行解析分析' : '仅 Pro 用户可用'}">
                  <span>上传文件</span>
                  ${canFile ? '' : `<span>${ICONS.lock} <span class="gp-ai-tier-badge">Pro</span></span>`}
                </button>
              </div>` : ''}
            </div>
            <button type="button" class="gp-ai-tool-pill" data-web-toggle aria-pressed="${state.online}" title="开启后先查询站内知识库，再结合公开网络检索">${ICONS.globe}<span>联网</span></button>
            <span class="gp-ai-spacer"></span>
            <div class="gp-ai-model-wrap">
              <button type="button" class="gp-ai-tool-pill" data-model-toggle>${esc(selected?.display_name || '选择模型')} · ${esc(effortLabel(state.effort))}</button>
              ${state.modelPopOpen ? `<div class="gp-ai-model-pop">
                <div class="gp-ai-model-list">
                  ${state.models.map(m => {
                    const caps = m.capabilities || {}
                    const tags = [
                      m.provider?.toUpperCase(),
                      caps.context_window ? Math.round(caps.context_window / 1000) + 'K' : '',
                      caps.vision ? '视觉' : '',
                      caps.tools ? '工具' : ''
                    ].filter(Boolean).join(' · ')
                    return `<button type="button" class="gp-ai-model-opt" data-pick-model="${esc(m.slug)}" aria-pressed="${m.slug === selected?.slug}">
                      <strong>${esc(m.display_name)}</strong>
                      <small>${esc(tags)}${m.version_label && m.version_label !== m.display_name ? ' · ' + esc(m.version_label) : ''}</small>
                    </button>`
                  }).join('') || '<div style="font-size:12px;color:var(--ink-secondary);padding:8px;">暂无可用模型</div>'}
                </div>
                ${supportedEfforts.length > 1 ? `<div class="gp-ai-effort-row">
                  <div style="display:flex;justify-content:space-between;"><span>推理强度</span><strong>${esc(effortLabel(supportedEfforts[effortIdx]))}</strong></div>
                  <input type="range" min="0" max="${supportedEfforts.length - 1}" step="1" value="${effortIdx}" data-effort-slider>
                </div>` : ''}
              </div>` : ''}
            </div>
            <button type="button" class="gp-ai-send-btn ${state.busy ? 'is-stop' : ''}" data-send-or-stop aria-label="${state.busy ? '停止生成' : '发送'}">${state.busy ? ICONS.stop : ICONS.send}</button>
          </div>
        </div>
      </div>`
    }

    function render() {
      root.classList.toggle('sidebar-open', state.sidebarOpen)
      const isNew = !state.messages.length
      const quickPrompts = [
        '分析我目前的学业情况。',
        '我应该如何提高 GPA？',
        '帮我规划下学期选课。',
        '检查我距离毕业还有哪些要求。',
        '分析我申请目标院校的条件缺口。'
      ]

      const mainContent = !state.consentLoaded
        ? `<div class="gp-ai-onboard-wrap"><span class="gp-spinner" aria-label="加载中"></span></div>`
        : !state.consentValid
          ? renderOnboarding()
          : `<div class="gp-ai-stage ${isNew ? 'is-empty' : ''}">
              ${isNew ? `<div class="gp-ai-greeting">
                <h1>你好，今天想规划什么？</h1>
                <p>结合你的真实修读记录、双校课程导览与共享知识库</p>
                <div class="gp-ai-quick-prompts">
                  ${quickPrompts.map(q => `<button type="button" class="gp-ai-quick-btn" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}
                </div>
              </div>` : `<div class="gp-ai-log" role="log">${renderMessages()}</div>`}
              ${renderComposer()}
            </div>`

      root.innerHTML = `
        ${renderSidebar()}
        <div class="gp-ai-main">
          <div class="gp-ai-topbar">
            <div class="gp-ai-topbar-left">
              <button type="button" class="gp-ai-circle-btn" data-toggle-sidebar aria-label="展开或收起侧栏" title="侧栏">${ICONS.sidebar}</button>
              <button type="button" class="gp-ai-circle-btn" data-new-chat aria-label="新建对话" title="新建对话">${ICONS.newChat}</button>
            </div>
            <div class="gp-ai-topbar-right">
              ${state.meter && state.consentValid ? `<span class="gp-ai-tool-pill" style="cursor:default;" title="剩余 24 小时 / 每月共享额度">24h ${state.meter.remainingPercent ?? '—'}% · 月 ${state.meter.monthlyPercent ?? '—'}%</span>` : ''}
            </div>
          </div>
          ${mainContent}
        </div>`

      bindEvents()
      const ta = root.querySelector('[data-composer-input]')
      if (ta) {
        ta.style.height = 'auto'
        ta.style.height = Math.min(180, ta.scrollHeight) + 'px'
      }
    }

    function bindEvents() {
      root.querySelector('[data-toggle-sidebar]')?.addEventListener('click', () => { state.sidebarOpen = !state.sidebarOpen; render() })
      root.querySelector('[data-close-sidebar]')?.addEventListener('click', () => { state.sidebarOpen = false; render() })
      root.querySelector('[data-new-chat]')?.addEventListener('click', () => {
        state.currentSessionId = null
        state.messages = []
        state.attachments = []
        if (window.innerWidth <= 900) state.sidebarOpen = false
        render()
      })
      root.querySelector('[data-mini-toggle]')?.addEventListener('click', () => { state.miniOpen = !state.miniOpen; render() })
      root.querySelectorAll('[data-open-dashboard]').forEach(b => b.addEventListener('click', () => bridge.openDashboard()))
      root.querySelectorAll('[data-risk-prompt]').forEach(b => b.addEventListener('click', () => {
        const q = b.dataset.riskPrompt
        if (!state.consentValid || !q) return
        if (window.innerWidth <= 900) state.sidebarOpen = false
        sendMessage(q)
      }))

      // Onboarding
      root.querySelector('[data-onboard-next]')?.addEventListener('click', () => { state.onboardStep = Math.min(3, state.onboardStep + 1); render() })
      root.querySelector('[data-onboard-prev]')?.addEventListener('click', () => { state.onboardStep = Math.max(1, state.onboardStep - 1); render() })
      root.querySelector('[data-decline-ai]')?.addEventListener('click', () => { state.declined = true; render() })
      root.querySelector('[data-restart-onboard]')?.addEventListener('click', () => { state.declined = false; state.onboardStep = 1; render() })
      root.querySelector('[data-consent-submit]')?.addEventListener('click', async () => {
        const accepted = root.querySelector('#gp-ai-accept-check')?.checked
        const errEl = root.querySelector('#gp-ai-consent-err')
        if (!accepted) {
          if (errEl) { errEl.textContent = '请先勾选同意条款后再启用 GPAway AI。'; errEl.hidden = false }
          return
        }
        const allowVision = root.querySelector('#gp-ai-vision-toggle')?.checked !== false
        try {
          const r = await apiFetch(bridge, 'ai-consent', {
            method: 'POST',
            body: { op: 'grant', version: state.consentVersion, accepted: true, allowVisionRawImage: allowVision }
          })
          const d = await r.json()
          if (!r.ok) throw new Error(d.error || '授权保存失败')
          state.consentValid = Boolean(d.consentValid)
          state.requiresReconsent = false
          state.allowVisionRawImage = allowVision
          await loadModelsAndSessions()
          render()
        } catch (err) {
          if (errEl) { errEl.textContent = err.message; errEl.hidden = false }
        }
      })

      // History
      root.querySelector('[data-hist-search]')?.addEventListener('input', e => {
        state.historyQuery = e.target.value
        loadSessions()
      })
      root.querySelector('[data-toggle-deleted]')?.addEventListener('click', () => {
        state.showDeleted = !state.showDeleted
        loadSessions()
      })
      root.querySelectorAll('[data-open-session]').forEach(b => b.addEventListener('click', () => openSession(b.dataset.openSession)))
      root.querySelectorAll('[data-delete-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'delete', id: b.dataset.deleteSession } })
        if (state.currentSessionId === b.dataset.deleteSession) { state.currentSessionId = null; state.messages = [] }
        loadSessions()
      }))
      root.querySelectorAll('[data-restore-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'restore', id: b.dataset.restoreSession } })
        loadSessions()
      }))
      root.querySelectorAll('[data-rename-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        const title = prompt('重命名对话：')
        if (!title?.trim()) return
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'rename', id: b.dataset.renameSession, title: title.trim() } })
        loadSessions()
      }))

      // Quick prompts
      root.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => sendMessage(b.dataset.quick)))

      // Composer
      const ta = root.querySelector('[data-composer-input]')
      if (ta) {
        ta.addEventListener('input', () => {
          state.drafts.set(currentDraftKey(), ta.value)
          ta.style.height = 'auto'
          ta.style.height = Math.min(180, ta.scrollHeight) + 'px'
        })
        ta.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault()
            if (!state.busy) sendMessage(ta.value)
          }
        })
      }
      root.querySelector('[data-send-or-stop]')?.addEventListener('click', () => {
        if (state.busy) { state.abortCtrl?.abort(); return }
        sendMessage(ta?.value || '')
      })
      root.querySelector('[data-web-toggle]')?.addEventListener('click', () => { state.online = !state.online; render() })
      root.querySelector('[data-plus-toggle]')?.addEventListener('click', () => { state.plusOpen = !state.plusOpen; state.modelPopOpen = false; render() })
      root.querySelector('[data-model-toggle]')?.addEventListener('click', () => { state.modelPopOpen = !state.modelPopOpen; state.plusOpen = false; render() })
      root.querySelectorAll('[data-pick-model]').forEach(b => b.addEventListener('click', () => {
        state.selectedModel = b.dataset.pickModel
        const sel = state.models.find(m => m.slug === state.selectedModel)
        const levels = sel?.capabilities?.reasoning_levels || ['off']
        if (!levels.includes(state.effort)) state.effort = levels[0]
        state.modelPopOpen = false
        render()
      }))
      root.querySelector('[data-effort-slider]')?.addEventListener('input', e => {
        const sel = state.models.find(m => m.slug === state.selectedModel)
        const levels = sel?.capabilities?.reasoning_levels || ['off']
        state.effort = levels[Number(e.target.value)] || 'off'
        render()
      })

      // Uploads
      root.querySelector('[data-upload-image]')?.addEventListener('click', () => {
        state.plusOpen = false
        if (!['plus', 'pro'].includes(state.tier)) { bridge.toast('上传图片仅 Plus 及 Pro 用户可用'); render(); return }
        root.querySelector('#gp-ai-img-input')?.click()
      })
      root.querySelector('[data-upload-file]')?.addEventListener('click', () => {
        state.plusOpen = false
        if (state.tier !== 'pro') { bridge.toast('上传文件仅 Pro 用户可用'); render(); return }
        root.querySelector('#gp-ai-file-input')?.click()
      })
      root.querySelector('#gp-ai-img-input')?.addEventListener('change', e => handleUpload(e.target.files?.[0], 'image'))
      root.querySelector('#gp-ai-file-input')?.addEventListener('change', e => handleUpload(e.target.files?.[0], 'file'))
      root.querySelectorAll('[data-rm-att]').forEach(b => b.addEventListener('click', () => {
        state.attachments.splice(Number(b.dataset.rmAtt), 1)
        render()
      }))

      // Message actions & lightbox
      root.querySelectorAll('[data-lightbox]').forEach(img => img.addEventListener('click', () => {
        const lb = document.createElement('div')
        lb.className = 'gp-ai-lightbox'
        lb.innerHTML = `<img src="${esc(img.dataset.lightbox)}" alt="原图预览">`
        lb.onclick = () => lb.remove()
        document.body.appendChild(lb)
      }))
      root.querySelectorAll('[data-copy-msg]').forEach(b => b.addEventListener('click', async () => {
        const msg = state.messages[Number(b.dataset.copyMsg)]
        if (!msg) return
        await navigator.clipboard?.writeText(msg.content || '').catch(() => {})
        bridge.toast('已复制到剪贴板')
      }))
      root.querySelectorAll('[data-vote-msg]').forEach(b => b.addEventListener('click', async () => {
        const [idxStr, valStr] = b.dataset.voteMsg.split(':')
        const msg = state.messages[Number(idxStr)]
        if (!msg) return
        const nextVal = msg.vote === Number(valStr) ? 0 : Number(valStr)
        msg.vote = nextVal === 0 ? null : nextVal
        render()
        if (msg.id) {
          await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'vote', id: state.currentSessionId, messageId: msg.id, value: nextVal } }).catch(() => {})
        }
      }))
      root.querySelectorAll('[data-regen-msg]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.regenMsg)
        const prevUser = state.messages.slice(0, idx).reverse().find(m => m.role === 'user')
        if (prevUser?.content && !state.busy) sendMessage(prevUser.content)
      }))

      // Editable plan draft actions
      root.querySelectorAll('[data-remove-plan-course]').forEach(b => b.addEventListener('click', () => {
        const [mi, ci, ti, pi] = b.dataset.removePlanCourse.split(':').map(Number)
        const term = state.messages[mi]?.cards?.[ci]?.terms?.[ti]
        if (!term) return
        term.courses.splice(pi, 1)
        term.totalCredits = term.courses.reduce((s, c) => s + (Number(c.credits) || 0), 0)
        render()
      }))
      root.querySelectorAll('[data-apply-plan]').forEach(b => b.addEventListener('click', async () => {
        const [mi, ci] = b.dataset.applyPlan.split(':').map(Number)
        const card = state.messages[mi]?.cards?.[ci]
        if (!card) return
        const ok = confirm('确认将这份规划草案中的课程保存至你的正式计划课程吗？')
        if (!ok) return
        const r = await apiFetch(bridge, 'ai-plan-apply', {
          method: 'POST',
          body: { op: 'apply', confirmed: true, terms: card.terms, sessionId: state.currentSessionId, messageId: state.messages[mi]?.id }
        })
        const d = await r.json().catch(() => ({}))
        if (!r.ok) { bridge.toast(d.error || '保存失败'); return }
        card.confirmed = true
        card.snapshotId = d.snapshotId
        bridge.refreshState?.(d.state)
        bridge.toast(`已保存 ${d.added?.length || 0} 门课程至计划`)
        render()
      }))
      root.querySelectorAll('[data-undo-plan]').forEach(b => b.addEventListener('click', async () => {
        const [mi, ci] = b.dataset.msgCard.split(':').map(Number)
        const r = await apiFetch(bridge, 'ai-plan-apply', { method: 'POST', body: { op: 'undo', snapshotId: b.dataset.undoPlan } })
        const d = await r.json().catch(() => ({}))
        if (!r.ok) { bridge.toast(d.error || '撤销失败'); return }
        const card = state.messages[mi]?.cards?.[ci]
        if (card) { card.confirmed = false; card.snapshotId = null }
        bridge.refreshState?.(d.state)
        bridge.toast('已撤销本次计划变更')
        render()
      }))
    }

    async function handleUpload(file, kind) {
      if (!file) return
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = String(reader.result || '')
        const temp = { id: null, kind, fileName: file.name, mimeType: file.type, fileSize: file.size, parseStatus: 'uploading', previewUrl: kind === 'image' ? dataUrl : null }
        state.attachments.push(temp)
        render()
        try {
          const r = await apiFetch(bridge, 'ai-attachments', {
            method: 'POST',
            body: { op: 'upload', kind, fileName: file.name, mimeType: file.type || 'application/octet-stream', base64: dataUrl, sessionId: state.currentSessionId }
          })
          const d = await r.json().catch(() => ({}))
          if (!r.ok) throw new Error(d.error || '上传失败')
          Object.assign(temp, d.attachment)
        } catch (err) {
          temp.parseStatus = 'failed'
          bridge.toast(err.message || '附件上传失败')
        }
        render()
      }
      reader.readAsDataURL(file)
    }

    async function sendMessage(rawText) {
      const text = String(rawText || '').trim()
      if (!text || state.busy || !state.consentValid) return
      const sentAtts = state.attachments.filter(a => a.id)
      const prevDraft = state.drafts.get(currentDraftKey()) || ''
      state.drafts.set(currentDraftKey(), '')
      state.attachments = []
      state.busy = true
      state.plusOpen = false
      state.modelPopOpen = false
      state.abortCtrl = new AbortController()

      state.messages.push({ role: 'user', content: text, attachments: sentAtts })
      const assistantMsg = { role: 'assistant', content: '', steps: [], cards: [], sources: [], streaming: true }
      state.messages.push(assistantMsg)
      render()

      try {
        const res = await apiFetch(bridge, 'analysis', {
          method: 'POST',
          query: { stream: '1' },
          body: {
            stream: true,
            question: text,
            sessionId: state.currentSessionId,
            model: state.selectedModel,
            effort: state.effort,
            online: state.online,
            lang: document.documentElement.lang,
            attachmentIds: sentAtts.map(a => a.id)
          },
          signal: state.abortCtrl.signal
        })

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          if (res.status === 403 && errData.consentRequired) {
            state.consentValid = false
            state.requiresReconsent = Boolean(errData.requiresReconsent)
            throw new Error(errData.message || '请先完成 AI 使用授权')
          }
          throw new Error(errData.error || '请求失败，未扣额度')
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buf = ''
        let evtName = 'message'
        let rafPending = false
        const scheduleRender = () => {
          if (rafPending) return
          rafPending = true
          requestAnimationFrame(() => { rafPending = false; render(); window.scrollTo(0, document.body.scrollHeight) })
        }

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buf += decoder.decode(value, { stream: true })
          const lines = buf.split(/\r?\n/)
          buf = lines.pop() || ''
          for (const line of lines) {
            if (line.startsWith('event:')) { evtName = line.slice(6).trim(); continue }
            if (!line.startsWith('data:')) continue
            let data
            try { data = JSON.parse(line.slice(5).trim()) } catch { continue }
            if (evtName === 'meta' && data.sessionId) state.currentSessionId = data.sessionId
            else if (evtName === 'progress') { assistantMsg.steps = data.steps || []; scheduleRender() }
            else if (evtName === 'delta') { assistantMsg.content += data.text || ''; scheduleRender() }
            else if (evtName === 'card' && data.card) { assistantMsg.cards.push(data.card); scheduleRender() }
            else if (evtName === 'sources' && data.sources) { assistantMsg.sources = data.sources; scheduleRender() }
            else if (evtName === 'fallback') { assistantMsg.fallbackInfo = data; scheduleRender() }
            else if (evtName === 'done') {
              assistantMsg.id = data.messageId
              assistantMsg.provider = data.provider
              assistantMsg.model = data.model
              assistantMsg.modelLabel = data.modelLabel
              assistantMsg.modelVersion = data.modelVersion
              assistantMsg.fallbackInfo = data.fallbackInfo || assistantMsg.fallbackInfo
              assistantMsg.steps = data.steps || assistantMsg.steps
              assistantMsg.cards = data.cards?.length ? data.cards : assistantMsg.cards
              assistantMsg.sources = data.sources?.length ? data.sources : assistantMsg.sources
              if (data.meter) state.meter = data.meter
            } else if (evtName === 'error') {
              throw new Error(data.error || '生成失败')
            }
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError') {
          assistantMsg.content = assistantMsg.content || '（已停止生成）'
        } else {
          // Restore draft & attachments on failure so user never loses input!
          state.drafts.set(currentDraftKey(), prevDraft || text)
          state.attachments = sentAtts
          assistantMsg.content = '⚠️ ' + (err?.message || '分析未能完成，已保留你的输入与附件。')
        }
      } finally {
        assistantMsg.streaming = false
        state.busy = false
        state.abortCtrl = null
        loadSessions()
        render()
      }
    }

    async function loadSessions() {
      try {
        const r = await apiFetch(bridge, 'ai-sessions', {
          query: { op: 'list', q: state.historyQuery || '', includeDeleted: state.showDeleted ? '1' : '0' }
        })
        if (!r.ok) return
        const d = await r.json()
        state.sessions = d.sessions || []
        if (d.tier) state.tier = d.tier
        render()
      } catch {}
    }

    async function openSession(id) {
      try {
        const r = await apiFetch(bridge, 'ai-sessions', { query: { op: 'get', id } })
        if (!r.ok) { bridge.toast('无法读取该会话'); return }
        const d = await r.json()
        state.currentSessionId = id
        state.messages = d.messages || []
        state.attachments = []
        if (window.innerWidth <= 900) state.sidebarOpen = false
        render()
      } catch {}
    }

    async function loadModelsAndSessions() {
      const [mRes, aRes] = await Promise.all([
        apiFetch(bridge, 'ai-models').catch(() => null),
        apiFetch(bridge, 'analysis').catch(() => null),
        loadSessions()
      ])
      if (mRes?.ok) {
        const md = await mRes.json()
        state.models = md.models || []
        state.tier = md.tier || state.tier
        if (!state.selectedModel || !state.models.some(m => m.slug === state.selectedModel)) {
          state.selectedModel = md.defaults?.chat || state.models[0]?.slug || ''
        }
      }
      if (aRes?.ok) {
        const ad = await aRes.json()
        state.meter = ad
      }
    }

    async function bootstrap() {
      try {
        const [cRes, rRes] = await Promise.all([
          apiFetch(bridge, 'ai-consent').catch(() => null),
          apiFetch(bridge, 'ai-risks').catch(() => null)
        ])
        if (cRes?.ok) {
          const cd = await cRes.json()
          state.consentValid = Boolean(cd.consentValid)
          state.requiresReconsent = Boolean(cd.requiresReconsent)
          state.consentVersion = cd.currentVersion || 'ai-v1.0'
        }
        if (rRes?.ok) {
          const rd = await rRes.json()
          state.risks = rd.risks || []
        }
        state.consentLoaded = true
        if (state.consentValid) await loadModelsAndSessions()
        else await loadSessions()
      } catch {
        state.consentLoaded = true
      }
      render()
    }

    root.__refresh = () => { bootstrap() }
    // Sync Settings -> Profile AI consent row & direct withdraw button
    const descEl = document.getElementById('profile-ai-consent-desc')
    const withdrawBtn = document.getElementById('profile-ai-withdraw-btn')
    const syncSettingsConsent = () => {
      if (descEl) {
        descEl.textContent = state.consentValid
          ? `已授权（版本 ${state.consentVersion}）· 可随时撤回`
          : state.requiresReconsent
            ? '条款已更新，需重新确认授权'
            : '尚未授权或已撤回'
      }
      if (withdrawBtn) {
        withdrawBtn.hidden = !state.consentValid
        withdrawBtn.onclick = async () => {
          if (!confirm('确认撤回 GPAway AI 授权？撤回后将立即禁止后续 AI 数据处理，但不影响非 AI 功能。')) return
          try {
            const r = await apiFetch(bridge, 'ai-consent', { method: 'POST', body: { op: 'withdraw' } })
            if (!r.ok) throw new Error('撤回失败')
            state.consentValid = false
            state.declined = false
            state.onboardStep = 1
            syncSettingsConsent()
            bridge.toast('已撤回 GPAway AI 授权')
            render()
          } catch (err) { bridge.toast(err.message || '撤回失败') }
        }
      }
    }
    const origRender = render
    render = () => { origRender(); syncSettingsConsent() }
    bootstrap()
  }

  window.GPAwayAiWorkspace = { mount }
})()