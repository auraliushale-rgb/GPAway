'use strict'
const fs = require('node:fs')
const crypto = require('node:crypto')

function replaceOnce(src, from, to, label) {
  const idx = src.indexOf(from)
  if (idx < 0) throw new Error(`Missing anchor for ${label}`)
  if (src.indexOf(from, idx + from.length) >= 0) throw new Error(`Duplicate anchor for ${label}`)
  return src.slice(0, idx) + to + src.slice(idx + from.length)
}

function patchLegalDefaults() {
  const file = 'api/_lib/legal-defaults.json'
  const docs = JSON.parse(fs.readFileSync(file, 'utf8'))
  const releaseFile = 'api/_lib/consent-release.json'
  const release = JSON.parse(fs.readFileSync(releaseFile, 'utf8'))
  const currentSha = crypto.createHash('sha256').update(JSON.stringify(docs)).digest('hex')
  if (currentSha === release.sha256 && !JSON.stringify(docs).includes('GPAway AI')) return

  const now = '2026-12-25T13:00:00.000Z'

  // 1. Terms: update section 9.4 (terms-third-party)
  const tp = docs.terms.blocks['terms-third-party']
  const aiTermsBlock = '<h3>9.4 Lauds 智能学业助手</h3><p>Lauds 采用独立首次启用授权机制。未完成三步引导并明确勾选同意前，平台不会向任何模型服务发送您的学业数据或附件。平台默认优先通过 SCNet 超算互联网模型服务调用动态发现的兼容模型，并在预算上限、代金券耗尽或接口异常时回退至能力相匹配的 DeepSeek 官方模型（或管理员已测试启用的合规 HTTPS 模型）。所有精确 GPA 计算、学分统计与毕业审核均由确定性程序执行；先修课候选映射、选课规划草案及研究生申请匹配结果仅供参考，不代表校方正式审核或录取结论。未经您明确确认，Lauds 不会修改您的正式个人计划课程。仅上传您有权处理的资料，禁止提交密码、验证码或实施提示词注入攻击。</p>'
  if (!/<h3>9\.4[\s\S]*$/.test(tp)) throw new Error('Missing terms-third-party 9.4 section')
  docs.terms.blocks['terms-third-party'] = tp.replace(/<h3>9\.4[\s\S]*$/, aiTermsBlock)
  docs.terms.updated_at = now
  docs.terms.revision = 4

  // 2. Privacy: update section 3.5 (privacy-academic) & table in 4.1 (privacy-third-party)
  const pa = docs.privacy.blocks['privacy-academic']
  const aiPrivacyBlock = '<h3>3.5 独立的 Lauds 数据处理、授权与留存</h3><p>您须在 Lauds 三步首次启用引导中主动勾选同意后，方可使用 Lauds 对话、图片/文件上传及自动学业分析功能。启用后，平台仅在您主动发起请求时读取当前账号已授权的课程、成绩、GPA、专业、学期及主动上传的附件，并结合共享知识库（仅含已发布公开资料，严格隔离所有学生私人数据）生成回答。在您明确开启上传图片与文件原始内容发送偏好且所选模型支持对应能力时，图片或文件原始内容可直接交给该模型处理，不再强制灰度转换或仅限 OCR。平台按套餐保留服务端对话历史：Free 保留 1 天、Plus 保留 1 年、Pro 长期保留。您可随时前往隐私门户 /portal/ai 撤回授权；撤回后立即停止后续 AI 数据处理，同时保留全部非 AI 功能及数据导出/注销入口。</p>'
  if (!/<h3>3\.5[\s\S]*$/.test(pa)) throw new Error('Missing privacy-academic 3.5 section')
  docs.privacy.blocks['privacy-academic'] = pa.replace(/<h3>3\.5[\s\S]*$/, aiPrivacyBlock)

  if (!docs.privacy.blocks['privacy-third-party'].includes('SCNet')) {
    docs.privacy.blocks['privacy-third-party'] = replaceOnce(
      docs.privacy.blocks['privacy-third-party'],
      '<tr><td data-label="第三方服务商">DeepSeek</td>',
      '<tr><td data-label="第三方服务商"><strong>SCNet 超算互联网模型服务</strong></td><td data-label="数据处理角色">AI 服务提供方（默认优先）</td><td data-label="具体技术用途">动态模型对话分析、文档解析归档与共享知识库向量检索</td><td data-label="涉及的最小数据范围">经授权提交的对话、附件及学业摘要（后台归档仅处理管理员公开资料）</td><td data-label="官方隐私说明"><a href="https://www.scnet.cn/">SCNet 官网</a></td></tr>\n    <tr><td data-label="第三方服务商">DeepSeek</td>',
      'privacy-third-party DeepSeek row'
    )
  }
  docs.privacy.updated_at = now
  docs.privacy.revision = 5

  // 3. Portal: update portal-requests AI paragraph
  const pr = docs.portal.blocks['portal-requests']
  const aiPortalBlock = '<h3>Lauds 授权与撤回管理</h3><p>您可登录隐私门户进入「Lauds 授权」（/portal/ai）查看当前 Lauds 授权版本、授权时间与已披露第三方模型服务商（SCNet / DeepSeek），随时调整图片与文件原始内容发送偏好，或一键撤回 Lauds 授权。撤回授权立即停止后续 AI 数据处理，不影响课程管理、GPA 计算、数据导出及账号注销等非 AI 功能。如需查阅或删除服务端保存的 AI 调用与审计记录，请联系 <a href="mailto:privacy@gpaway.cn">privacy@gpaway.cn</a>。</p>'
  if (!/<h3>(?:智能学业分析相关请求|GPAway AI 授权与撤回管理|Lauds 授权与撤回管理)[\s\S]*$/.test(pr)) {
    throw new Error('Missing portal-requests AI section')
  }
  docs.portal.blocks['portal-requests'] = pr.replace(
    /<h3>(?:智能学业分析相关请求|GPAway AI 授权与撤回管理|Lauds 授权与撤回管理)[\s\S]*$/,
    aiPortalBlock
  )
  docs.portal.updated_at = now
  docs.portal.revision = 4

  const outStr = JSON.stringify(docs)
  const nextSha = crypto.createHash('sha256').update(outStr).digest('hex')
  if (nextSha !== release.sha256) {
    throw new Error(`legal-defaults.json sha256 mismatch: got ${nextSha}, expected ${release.sha256}`)
  }
  fs.writeFileSync(file, outStr)
}

function patchCoreApp() {
  const file = 'assets/core-app.js'
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (src.includes('getUserProfile') && src.includes('我是 Lauds')) return

  if (!src.includes('getUserProfile')) {
    src = replaceOnce(
      src,
      "  let page = 'home'",
      "  let page = 'analysis'",
      'core-app initial page'
    )

    src = replaceOnce(
      src,
      "  function openPage(next) {\n    if (page === next) return",
      "  function openPage(next) {\n    if (next === 'home') next = 'analysis'\n    if (page === next) return",
      'core-app openPage redirect home'
    )

  const mountBlock = `    if(window.GPAwayAiWorkspace?.mount) {
      const computeAcademicOverview = () => {
        const round = n => Number.isFinite(n) ? Number(n.toFixed(2)) : null
        const buildSide = key => {
          const isUS = key === 'US'
          const courses = courseViews(data, key)
          const planStats = summarize(courses)
          const graded = withRegisteredGrades(key, courses)
          const combined = summarize(graded)
          const stats = { ...planStats, completed: combined.completed, unmatched: combined.unmatched }
          if (isUS) {
            const current = Core.currentTermKey(data)
            const currentIds = current ? registrationData()[current] || [] : []
            const termRules = current ? parseRules(data.US.rules) : []
            const currentCourses = [...new Set(currentIds)].map(id => registrationCourse(id, current))
              .filter(Boolean).map(c => ({ ...c, ...Core.courseResult(c, termRules, c) }))
            const curStats = summarize(currentCourses)
            const major = Core.getMajor(data.major)
            return {
              system: 'US',
              gpa: round(combined.gpa),
              gpaText: combined.gpaText,
              completed: round(stats.completed) ?? 0,
              total: round(stats.total) ?? 0,
              percent: Math.max(0, Math.min(100, Number(stats.percent) || 0)),
              inProgress: round(stats.inProgress) ?? 0,
              remaining: round(stats.remaining) ?? 0,
              unmatched: stats.unmatched || 0,
              currentTermKey: current || null,
              currentTermLabel: current ? registrationTermLabel(current) : null,
              currentTermGpaText: curStats.gpaText,
              minimumGpa: major?.minimum != null ? round(major.minimum) : null,
              minimum: major?.minimum != null ? round(major.minimum) : null,
              years: plan.years.map(year => {
                const yearly = summarize(courses.filter(course => course.year === year))
                return { year, completed: round(yearly.completed) ?? 0, total: round(yearly.total) ?? 0 }
              })
            }
          }
          const policy = getRecord(data, 'China', 'policy') || {}
          return {
            system: 'China',
            gpa: round(combined.gpa),
            gpaText: combined.gpaText,
            completed: round(stats.completed) ?? 0,
            total: round(stats.total) ?? 0,
            percent: Math.max(0, Math.min(100, Number(stats.percent) || 0)),
            inProgress: round(stats.inProgress) ?? 0,
            remaining: round(stats.remaining) ?? 0,
            unmatched: stats.unmatched || 0,
            policyVisits: Number(policy.visits) || 0,
            policyMinutes: Number(policy.minutes) || 0,
            minimum: null
          }
        }
        return {
          majorName: Core.getMajor(data.major)?.name || '',
          us: buildSide('US'),
          china: buildSide('China')
        }
      }
      window.GPAwayAiWorkspace.mount(host, owner, {
        getAccessToken: async () => {
          try { await window.__gpawayCloudReady } catch {}
          return (await window.__gpawayGetAccessToken?.()) || ''
        },
        getUserId: () => window.__gpawayActiveAccount?.id || owner.replace(/^cloud-/, ''),
        flushNow: () => window.__gpawayCloud?.flushNow?.() || Promise.resolve({ synced: true }),
        getAcademicOverview: computeAcademicOverview,
        getSnapshot: () => {
          const ov = computeAcademicOverview()
          return [ov.us, ov.china]
        },
        openDashboard: () => openPage('analysis'),
        openCourses: sys => startCourses(sys === 'China' ? 'China' : 'US'),
        openSettings: () => openPage('settings'),
        openSubscription: () => {
          const btn = document.getElementById('plan-open')
          if (btn) btn.click()
          else openPage('settings')
        },
        getUserProfile: () => {
          const acct = window.__gpawayActiveAccount || {}
          const keyId = acct.keyId || 'guest'
          let prof = {}
          try { prof = JSON.parse(localStorage.getItem('gpaway.profile.v1:' + keyId) || '{}') || {} } catch {}
          return {
            displayName: String(prof.displayName || '').trim(),
            username: String(acct.username || '').trim(),
            avatar: String(prof.avatar || '').trim()
          }
        },
        getLang: () => document.documentElement.lang || 'zh-CN',
        toast: (msg, undo) => announce(msg, undo),
        refreshState: nextState => {
          if(nextState && typeof nextState === 'object') {
            try { saveData(nextState); render() } catch {}
          }
        }
      })
      return
    }
    if(host.firstElementChild?.studyOwner===owner) {`

  src = replaceOnce(
    src,
    "    if(host.firstElementChild?.studyOwner===owner) {",
    mountBlock,
    'core-app renderStudyAnalysis mount'
  )

  src = replaceOnce(
    src,
`    page = 'home'
    for (const name of ['home', 'courses', 'analysis', 'settings']) {
      $(name + '-page').hidden = name !== 'home'
    }
    for (const button of document.querySelectorAll('nav [data-page]')) {
      if (button.dataset.page === 'home') button.setAttribute('aria-current', 'page')`,
`    page = 'analysis'
    for (const name of ['home', 'courses', 'analysis', 'settings']) {
      $(name + '-page').hidden = name !== page
    }
    for (const button of document.querySelectorAll('nav [data-page]')) {
      if (button.dataset.page === page) button.setAttribute('aria-current', 'page')`,
    'core-app reset default page'
  )

  src = replaceOnce(
    src,
`  if (window.__gpawayActiveAccount) {
    $('app-shell').hidden = false
    enter($('home-page'))
  }`,
`  if (window.__gpawayActiveAccount) {
    for (const name of ['home', 'courses', 'analysis', 'settings']) {
      $(name + '-page').hidden = name !== page
    }
    for (const button of document.querySelectorAll('nav [data-page]')) {
      if (button.dataset.page === page) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    }
    $('app-shell').hidden = false
    enter($(page + '-page'))
  }`,
      'core-app initial active page mount'
    )
  }

  src = src
    .replaceAll('你好，我是 GPAway AI。', '你好，我是 Lauds。')
    .replaceAll('我是 GPAway AI，你的学业助手。', '我是 Lauds，你的学业助手。')
    .replaceAll('请先登录后使用GPAway AI', '请先登录后使用 Lauds')
    .replaceAll('<header><h1 id="study-title">GPAway AI</h1></header>', '<header><h1 id="study-title">Lauds</h1></header>')

  fs.writeFileSync(file, src)
}

function patchIndexHtml() {
  const file = 'index.html'
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (html.includes('/assets/ai-workspace.js') && !html.includes('profile-ai-withdraw-btn') && !html.includes('data-page="home"') && !html.includes('data-m-tab="home"') && html.includes('<section id="analysis-page" aria-labelledby="study-title"></section>') && html.includes('>Lauds</button>')) return

  if (!html.includes('/assets/ai-workspace.css')) {
    html = html.replace(
      /(<link rel="stylesheet" href="\.?\/assets\/guide\.css(?:\?v=[\w.-]+)?">)/,
      '$1<link rel="stylesheet" href="/assets/ai-workspace.css">'
    )
  }

  // Point brand wordmark to Lauds default workspace
  if (html.includes('<button class="wordmark" data-page="home"')) {
    html = replaceOnce(
      html,
      '<button class="wordmark" data-page="home" aria-label="GPAway 首页">',
      '<button class="wordmark" data-page="analysis" aria-label="Lauds">',
      'index wordmark target analysis'
    )
  }

  // Reorder desktop nav: Lauds first (default active), remove standalone home/dashboard entry
  if (!html.includes('<button data-page="analysis" aria-current="page">')) {
    const aiBtn = '        <button data-page="analysis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg>GPAway AI</button>\n'
    html = replaceOnce(html, aiBtn, '', 'index nav remove analysis btn')
    html = replaceOnce(
      html,
      '        <button data-page="home" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/></svg>首页</button>',
      '        <button data-page="analysis" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg>Lauds</button>',
      'index nav replace home with analysis'
    )
  }

  // Remove any legacy Settings -> Profile AI consent & withdraw row if present
  if (html.includes('profile-ai-withdraw-btn')) {
    html = html.replace(/\s*<div class="profile-detail-row">\s*<div class="profile-row-left">\s*<strong>(?:GPAway AI|Lauds) 授权与隐私<\/strong>[\s\S]*?<\/div>\s*<\/div>\s*(?=<div class="profile-detail-row">)/, '\n\n            ')
  }

  // Reorder mobile dock: Lauds first (default active), remove standalone home/dashboard entry
  if (html.includes('data-m-tab="home"')) {
    const mAiBtn = '    <button type="button" class="mobile-dock-tab" data-m-tab="analysis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg><span>分析</span></button>\n'
    html = replaceOnce(html, mAiBtn, '', 'index mobile dock remove analysis')
    html = replaceOnce(
      html,
      '    <button type="button" class="mobile-dock-tab" data-m-tab="home" aria-current="page">\n      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.5 12 3.5l8.5 7v9a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6.5h-5V21H5a1.5 1.5 0 0 1-1.5-1.5z"/></svg>\n      <span>首页</span>\n    </button>',
      '    <button type="button" class="mobile-dock-tab" data-m-tab="analysis" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg><span>Lauds</span></button>',
      'index mobile dock replace home with analysis'
    )
  }

  // Rename any remaining GPAway AI labels in index.html
  html = html
    .replaceAll('aria-label="GPAway AI"', 'aria-label="Lauds"')
    .replaceAll('>GPAway AI</button>', '>Lauds</button>')
    .replaceAll('GPAway AI 授权与隐私', 'Lauds 授权与隐私')
    .replaceAll('查看 AI 授权状态', '查看 Lauds 授权状态')
    .replaceAll('GPAway AI', 'Lauds')

  // Show GPAway AI section immediately on initial load; keep legacy #home-page hidden
  if (html.includes('<section id="home-page" aria-labelledby="home-title">')) {
    html = replaceOnce(
      html,
      '<section id="home-page" aria-labelledby="home-title">',
      '<section id="home-page" aria-labelledby="home-title" hidden>',
      'index hide home-page initially'
    )
  }
  if (html.includes('<section id="analysis-page" aria-labelledby="study-title" hidden></section>')) {
    html = replaceOnce(
      html,
      '<section id="analysis-page" aria-labelledby="study-title" hidden></section>',
      '<section id="analysis-page" aria-labelledby="study-title"></section>',
      'index show analysis-page initially'
    )
  }

  // Load ai-workspace.js before ge-catalog.js
  if (!html.includes('/assets/ai-workspace.js')) {
    html = html.replace(
      /(\s*<script src="\.?\/assets\/ge-catalog\.js(?:\?v=[\w.-]+)?" defer><\/script>)/,
      '\n  <script src="/assets/ai-workspace.js" defer></script>$1'
    )
  }

  fs.writeFileSync(file, html)
}

function patchPrivacyHtml() {
  const file = 'privacy.html'
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (html.includes('btn-nav-ai') && html.includes('privacy-confirm-dialog') && html.includes('gp-privacy-ai-style') && html.includes('Lauds 授权') && html.includes('.ai-consent-list')) return

  // Ensure Noto Serif SC loads eagerly (no media="print" swap to prevent subset/YaHei flash)
  html = html.replace(
    '<link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" media="print" onload="this.media=\'all\'">',
    '<link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap">'
  )

  // Ensure /portal/ai enters dark checking view without flashing policy page
  if (html.includes('export|delete|history|account-log')) {
    html = html.replace(
      "if (/^\\/(?:login|portal(?:\\/(?:export|delete|history|account-log))?)\\/?$/.test(location.pathname))",
      "if (/^\\/(?:login|portal(?:\\/(?:export|delete|history|account-log|ai))?)\\/?$/.test(location.pathname))"
    )
  }

  // Uniform full-CJK serif font & single-column card rows (no .portal-fields 3-column override!)
  const styleBlock = `<style id="gp-privacy-ai-style">
    #view-ai-consent,
    #privacy-confirm-dialog {
      font-family: "Times New Roman", "GPAway Tinos", "Noto Serif SC", "GPAway Noto Serif SC", "Source Han Serif SC", "Songti SC", serif !important;
      color-scheme: dark;
    }
    #view-ai-consent *,
    #privacy-confirm-dialog * {
      font-family: inherit !important;
    }
    #view-ai-consent .ai-consent-card {
      padding: 20px 24px;
      display: grid;
      gap: 16px;
    }
    #view-ai-consent .ai-consent-list {
      margin: 0;
      display: grid;
      grid-template-columns: 1fr;
      gap: 0;
    }
    #view-ai-consent .ai-consent-list > div {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      padding: 12px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    #view-ai-consent .ai-consent-list > div:first-child {
      padding-top: 0;
    }
    #view-ai-consent .ai-consent-list > div:last-child {
      padding-bottom: 0;
      border-bottom: 0;
    }
    #view-ai-consent .ai-consent-list dt {
      font-size: 13.5px;
      color: #a1a1a6;
    }
    #view-ai-consent .ai-consent-list dd {
      margin: 0;
      font-size: 14px;
      color: #ededed;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
    #view-ai-consent .ai-consent-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.08);
    }
    #view-ai-consent .ai-consent-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }
    #privacy-confirm-dialog {
      width: min(calc(100% - 32px), 400px);
      box-sizing: border-box;
      padding: 24px;
      background: #1c1c1f;
      color: #ededed;
      border: 1px solid #38383c;
      border-radius: 14px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.48);
    }
    #privacy-confirm-dialog::backdrop {
      background: rgb(0 0 0 / 58%);
    }
    #privacy-confirm-dialog h2 {
      margin: 0 0 10px;
      font-size: 1.08rem;
      color: #ededed;
    }
    #privacy-confirm-dialog p {
      margin: 0 0 20px;
      font-size: 14px;
      line-height: 1.65;
      color: #b6b6ba;
    }
    #privacy-confirm-dialog .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-wrap: wrap;
    }
    #privacy-confirm-dialog .confirm-actions .subpage-btn-black,
    #privacy-confirm-dialog .confirm-actions .subpage-btn-outline {
      margin-top: 0;
    }
    </style>`
  if (!html.includes('id="gp-privacy-ai-style"')) {
    html = replaceOnce(html, '</head>', styleBlock + '\n</head>', 'privacy ai style')
  } else {
    html = html.replace(/<style id="gp-privacy-ai-style">[\s\S]*?<\/style>/, styleBlock)
  }

  if (!html.includes('id="btn-nav-ai"')) {
    html = replaceOnce(
      html,
      '        <a href="/portal/account-log" id="btn-nav-log" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h4"/></svg><span>账号日志</span></a>',
      '        <a href="/portal/account-log" id="btn-nav-log" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h4"/></svg><span>账号日志</span></a>\n        <a href="/portal/ai" id="btn-nav-ai" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg><span>Lauds 授权</span></a>',
      'privacy nav-ai'
    )
  }

  const viewMarkup = `    <main id="view-ai-consent" class="subpage-main privacy-view" hidden>
      <h1 class="subpage-title">Lauds 授权</h1>
      <p class="subpage-lead">管理你的 Lauds 授权状态与图片及文件识别偏好。撤回后将停止后续 AI 处理，不影响其他功能。</p>
      <div id="ai-consent-box" class="subpage-box ai-consent-card">
        <dl class="ai-consent-list" id="ai-consent-fields">
          <div><dt>当前状态</dt><dd id="ai-consent-status-text">正在读取…</dd></div>
          <div id="ai-consent-time-row" hidden><dt>授权时间</dt><dd id="ai-consent-time-text">—</dd></div>
          <div><dt>相关协议</dt><dd><a href="https://gpaway.cn/legal/terms" target="_blank" rel="noopener noreferrer">《服务条款》</a> · <a href="https://gpaway.cn/legal/privacy" target="_blank" rel="noopener noreferrer">《隐私权政策》</a></dd></div>
        </dl>
        <div class="ai-consent-divider" id="ai-consent-divider" hidden></div>
        <label class="subpage-checkbox" id="ai-consent-vision-wrap" hidden>
          <input type="checkbox" id="ai-consent-vision-check">
          <span>允许在上传图片与文件时发送原始内容</span>
        </label>
        <div class="ai-consent-actions">
          <button type="button" id="btn-ai-withdraw" class="subpage-btn-black subpage-btn-danger" style="margin-top:0;" hidden>撤回授权</button>
          <a href="https://gpaway.cn/app" class="subpage-btn-outline" style="text-decoration:none;display:inline-flex;align-items:center;">返回 Lauds</a>
        </div>
      </div>
    </main>

`
  if (!html.includes('id="view-ai-consent"')) {
    html = replaceOnce(
      html,
      '    <main id="view-account-log" class="subpage-main privacy-view" hidden>',
      viewMarkup + '    <main id="view-account-log" class="subpage-main privacy-view" hidden>',
      'privacy view-ai-consent'
    )
  } else {
    html = html.replace(/    <main id="view-ai-consent"[\s\S]*?<\/main>\n\n/, viewMarkup)
  }

  // Add dark confirmation dialog right after #privacy-message
  if (!html.includes('id="privacy-confirm-dialog"')) {
    const confirmDialogMarkup = `
  <dialog id="privacy-confirm-dialog" aria-labelledby="privacy-confirm-title" aria-describedby="privacy-confirm-body">
    <h2 id="privacy-confirm-title">确认撤回授权</h2>
    <p id="privacy-confirm-body">撤回后将立即停止后续 AI 数据处理，课程管理、绩点计算及数据导出等其他功能不受影响。</p>
    <div class="confirm-actions">
      <button type="button" id="privacy-confirm-cancel" class="subpage-btn-outline">取消</button>
      <button type="button" id="privacy-confirm-ok" class="subpage-btn-black subpage-btn-danger">确认撤回</button>
    </div>
  </dialog>`
    html = replaceOnce(
      html,
      '  <dialog id="privacy-message" aria-labelledby="privacy-message-title" aria-describedby="privacy-message-body">\n    <h2 id="privacy-message-title">操作提示</h2>\n    <p id="privacy-message-body"></p>\n    <form method="dialog"><button class="subpage-btn-outline">确定</button></form>\n  </dialog>',
      '  <dialog id="privacy-message" aria-labelledby="privacy-message-title" aria-describedby="privacy-message-body">\n    <h2 id="privacy-message-title">操作提示</h2>\n    <p id="privacy-message-body"></p>\n    <form method="dialog"><button class="subpage-btn-outline">确定</button></form>\n  </dialog>' + confirmDialogMarkup,
      'privacy confirm dialog'
    )
  }

  if (!html.includes('btnNavAi')) {
    html = replaceOnce(
      html,
      "      const btnNavLog = document.getElementById('btn-nav-log');\n      const viewLog = document.getElementById('view-account-log');",
      "      const btnNavLog = document.getElementById('btn-nav-log');\n      const btnNavAi = document.getElementById('btn-nav-ai');\n      const viewLog = document.getElementById('view-account-log');\n      const viewAiConsent = document.getElementById('view-ai-consent');",
      'privacy const refs'
    )

    html = replaceOnce(
      html,
      '        viewLog.hidden = true;\n        viewSubmit.hidden = true;\n        btnNavEnter.hidden = false;\n        btnNavHistory.hidden = true;\n        btnNavLog.hidden = true;',
      '        viewLog.hidden = true;\n        viewAiConsent.hidden = true;\n        viewSubmit.hidden = true;\n        btnNavEnter.hidden = false;\n        btnNavHistory.hidden = true;\n        btnNavLog.hidden = true;\n        btnNavAi.hidden = true;',
      'privacy hide viewAiConsent'
    )

    html = replaceOnce(
      html,
      '        const links = { history: btnNavHistory, "account-log": btnNavLog, export: btnNavSubmit, delete: btnNavDelete };',
      '        const links = { history: btnNavHistory, "account-log": btnNavLog, ai: btnNavAi, export: btnNavSubmit, delete: btnNavDelete };',
      'privacy nav links map'
    )

    html = replaceOnce(
      html,
      "          : targetView === 'account-log' ? '/portal/account-log'",
      "          : targetView === 'ai' ? '/portal/ai'\n          : targetView === 'account-log' ? '/portal/account-log'",
      'privacy login gate destPath'
    )

    html = replaceOnce(
      html,
      "        btnNavLog.hidden = false;\n        viewLog.hidden = targetView !== 'account-log';\n        if (targetView === 'account-log' && !logLoaded) refreshAccountLog();\n\n        if (targetView === 'account-log') {",
      "        btnNavLog.hidden = false;\n        btnNavAi.hidden = false;\n        viewLog.hidden = targetView !== 'account-log';\n        viewAiConsent.hidden = targetView !== 'ai';\n        if (targetView === 'account-log' && !logLoaded) refreshAccountLog();\n        if (targetView === 'ai') loadAiConsentPortal();\n\n        if (targetView === 'ai') {\n          activeView = targetView;\n          setCurrentNavigation(activeView);\n          viewHistory.hidden = true;\n          viewSubmit.hidden = true;\n          syncUrl('/portal/ai', push);\n        } else if (targetView === 'account-log') {",
      'privacy openProtectedView ai'
    )

    const aiHandlers = `      btnNavAi.addEventListener('click', window.gpAction(event => {
        event.preventDefault();
        return openProtectedView('ai', null, true);
      }));
      async function loadAiConsentPortal() {
        const statusEl = document.getElementById('ai-consent-status-text');
        const timeRow = document.getElementById('ai-consent-time-row');
        const timeEl = document.getElementById('ai-consent-time-text');
        const divider = document.getElementById('ai-consent-divider');
        const visionWrap = document.getElementById('ai-consent-vision-wrap');
        const visionCheck = document.getElementById('ai-consent-vision-check');
        const withdrawBtn = document.getElementById('btn-ai-withdraw');
        if (!statusEl) return;
        try {
          const res = await portalFetch('/api/account-status?action=ai-consent', {
            credentials: 'include',
            headers: currentUser?.id ? { 'X-GPAway-Account': currentUser.id } : undefined
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || '无法读取授权状态');
          if (data.consentValid) {
            statusEl.textContent = '已启用';
            if (data.record?.grantedAt) {
              timeEl.textContent = new Date(data.record.grantedAt).toLocaleString('zh-CN');
              timeRow.hidden = false;
            } else {
              timeRow.hidden = true;
            }
            divider.hidden = false;
            visionWrap.hidden = false;
            visionCheck.checked = data.record?.allowVisionRawImage !== false;
            withdrawBtn.hidden = false;
          } else if (data.record?.status === 'withdrawn') {
            statusEl.textContent = '已撤回';
            timeRow.hidden = true;
            divider.hidden = true;
            visionWrap.hidden = true;
            withdrawBtn.hidden = true;
          } else {
            statusEl.textContent = '尚未启用';
            timeRow.hidden = true;
            divider.hidden = true;
            visionWrap.hidden = true;
            withdrawBtn.hidden = true;
          }
        } catch (err) {
          statusEl.textContent = err.message || '读取失败';
        }
      }
      document.getElementById('ai-consent-vision-check')?.addEventListener('change', async e => {
        try {
          await portalFetch('/api/account-status?action=ai-consent', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...(currentUser?.id ? { 'X-GPAway-Account': currentUser.id } : {}) },
            body: JSON.stringify({ op: 'update-privacy', allowVisionRawImage: e.target.checked })
          });
          showAlert(null, 'success', '已更新图片与文件识别偏好。');
        } catch { showAlert(null, 'error', '更新失败，请重试。'); }
      });
      const confirmDlg = document.getElementById('privacy-confirm-dialog');
      const confirmCancel = document.getElementById('privacy-confirm-cancel');
      const confirmOk = document.getElementById('privacy-confirm-ok');
      document.getElementById('btn-ai-withdraw')?.addEventListener('click', () => {
        if (confirmDlg && typeof confirmDlg.showModal === 'function') confirmDlg.showModal();
      });
      confirmCancel?.addEventListener('click', () => confirmDlg?.close());
      confirmDlg?.addEventListener('click', e => { if (e.target === confirmDlg) confirmDlg.close(); });
      confirmOk?.addEventListener('click', async () => {
        confirmOk.disabled = true;
        try {
          const res = await portalFetch('/api/account-status?action=ai-consent', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...(currentUser?.id ? { 'X-GPAway-Account': currentUser.id } : {}) },
            body: JSON.stringify({ op: 'withdraw' })
          });
          if (!res.ok) throw new Error('撤回失败');
          confirmDlg?.close();
          showAlert(null, 'success', '已撤回 Lauds 授权，并已发送确认邮件。');
          loadAiConsentPortal();
        } catch (err) {
          confirmDlg?.close();
          showAlert(null, 'error', err.message || '撤回失败，请重试。');
        } finally {
          confirmOk.disabled = false;
        }
      });
`
    html = replaceOnce(
      html,
      "      btnNavSubmit.addEventListener('click', window.gpAction((e) => {",
      aiHandlers + "      btnNavSubmit.addEventListener('click', window.gpAction((e) => {",
      'privacy ai event handlers'
    )

    html = replaceOnce(
      html,
      "        if (path === '/portal/account-log') {",
      "        if (path === '/portal/ai') {\n          await openProtectedView('ai', null, false);\n        } else if (path === '/portal/account-log') {",
      'privacy init route /portal/ai'
    )
  }

  if (!html.includes("destination === '/portal/ai'")) {
    html = replaceOnce(
      html,
      "          if (destination === '/portal/account-log') await openProtectedView('account-log', null, false);",
      "          if (destination === '/portal/ai') await openProtectedView('ai', null, false);\n          else if (destination === '/portal/account-log') await openProtectedView('account-log', null, false);",
      'privacy login destination /portal/ai'
    )
  }
  if (html.includes("if(/^\\/portal\\/(export|delete|history|account-log)$/.test(pending.next))next=pending.next;")) {
    html = replaceOnce(
      html,
      "if(/^\\/portal\\/(export|delete|history|account-log)$/.test(pending.next))next=pending.next;",
      "if(/^\\/portal\\/(export|delete|history|account-log|ai)$/.test(pending.next))next=pending.next;",
      'privacy oauth callback allow /portal/ai'
    )
    html = html.replaceAll(
      "next.endsWith('history')?'history':next.endsWith('account-log')?'account-log':'submit'",
      "next.endsWith('/ai')?'ai':next.endsWith('history')?'history':next.endsWith('account-log')?'account-log':'submit'"
    )
  }

  html = html.replaceAll('GPAway AI', 'Lauds')
  fs.writeFileSync(file, html)
}

function patchComplianceAuthPatch() {
  const file = 'assets/compliance-auth-patch.js'
  if (!fs.existsSync(file)) return
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (src.includes("document.querySelector('[data-page=\"analysis\"]')?.click();")) return

  src = replaceOnce(
    src,
    "          document.querySelector('[data-page=\"home\"]')?.click();",
    "          document.querySelector('[data-page=\"analysis\"]')?.click();",
    'compliance-auth-patch default /app -> analysis'
  )
  src = replaceOnce(
    src,
    "      if (t.matches('[data-page=\"home\"]')) setAppPath('/app');",
    "      if (t.matches('[data-page=\"home\"], [data-page=\"analysis\"], [data-m-tab=\"analysis\"]')) setAppPath('/app');",
    'compliance-auth-patch analysis click -> /app'
  )
  fs.writeFileSync(file, src)
}

function patchWelcomeCopy() {
  // Update public homepage: unified Noto Serif SC font, multi-model AI copy (no SCNet), Passkey security copy,
  // remove outdated OCR-only claims, remove underline on privacy portal link, rename GPAway AI -> Lauds,
  // and renumber footnotes strictly 1..9 matching #fn-1..#fn-9.
  const wFile = 'welcome.html'
  if (fs.existsSync(wFile)) {
    let w = fs.readFileSync(wFile, 'utf8').replace(/\r\n/g, '\n')
    if (!(w.includes('id="fn-9"') && w.includes('fonts.loli.net') && w.includes('通行密钥') && !w.includes('GPAway AI') && w.includes('.trust-card a{color:#e4d3bc;text-decoration:none}'))) {
      // 1. Load full Noto Serif SC (400/600/700) and prioritize it before subsetted fonts
      if (!w.includes('fonts.loli.net')) {
        w = replaceOnce(
          w,
          '</head>',
          '<link rel="preconnect" href="https://fonts.loli.net" crossorigin>\n<link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap">\n</head>',
          'welcome.html Noto Serif SC stylesheet'
        )
      }
      w = w.replace(
        '--font-serif:"Times New Roman",EnTimes,SourceHanSerif,',
        '--font-serif:"Times New Roman",EnTimes,"Noto Serif SC",SourceHanSerif,'
      )

      // 2. Remove underline on privacy portal link inside .trust-card
      w = w.replace(
        '.trust-card a{color:#e4d3bc;text-decoration:underline;text-underline-offset:4px}',
        '.trust-card a{color:#e4d3bc;text-decoration:none}'
      )

      // 3. Multi-model AI copy (never mention SCNet)
      w = w
        .replace('并使用由 DeepSeek 驱动的 GPAway AI 规划每个学期', '并使用多模型驱动的 Lauds 规划每个学期')
        .replace('<span class="gpa-delta">DeepSeek 驱动</span>', '<span class="gpa-delta">多模型驱动</span>')
        .replace('<span class="ai-tag">DeepSeek V4 Pro</span>', '<span class="ai-tag">Qwen · Kimi · GLM</span>')
        .replace('<h2>由 DeepSeek 驱动，<br>懂你课表的学业顾问</h2>', '<h2>汇聚多款前沿模型，<br>懂你课表的学业顾问</h2>')
        .replace(
          '内置由 DeepSeek 驱动的 GPAway AI，支持 DeepSeek V4.1 Flash 与 DeepSeek V4 Pro<sup class="fn"><a href="#fn-5" aria-label="注释 5">5</a></sup>（均提供四档推理强度）及公开联网检索。',
          '内置 Lauds，支持 DeepSeek、Qwen、Kimi、GLM 等多款模型自由切换<sup class="fn"><a href="#fn-3" aria-label="注释 3">3</a></sup>，提供四档推理强度与公开联网检索。'
        )
        .replace(
          '<sup class="fn"><a href="#fn-6" aria-label="注释 6">6</a></sup>。',
          '<sup class="fn"><a href="#fn-4" aria-label="注释 4">4</a></sup>。'
        )
        .replace(
          '<small>支持四档推理强度、联网检索与成绩截图离线识别。</small>',
          '<small>支持四档推理强度、联网检索与图片文档分析。</small>'
        )
        .replace(
          '<li><strong>隐私隔离</strong><span>仅分析当前登录账号，拒绝按姓名或学号查询他人记录；课程成绩截图在站内离线识别课号与等第后再分析，原始图片不发给模型。</span></li>',
          '<li><strong>隐私隔离</strong><span>仅在获得明确授权后按需读取你的学业记录，并可自主控制原图视觉分析权限。</span></li>'
        )

      // 4. Renumber body citations strictly 1 -> 9 (features: 1,2; ai: 3,4; sync: 5,6; calculator: 7; privacy: 8,9)
      w = w
        .replace(
          '安装通用浏览器插件<sup class="fn"><a href="#fn-3" aria-label="注释 3">3</a></sup>后',
          '安装通用浏览器插件<sup class="fn"><a href="#fn-5" aria-label="注释 5">5</a></sup>后'
        )
        .replace(
          '通用插件自动识别 · 无需粘贴文本<sup class="fn"><a href="#fn-8" aria-label="注释 8">8</a></sup>',
          '通用插件自动识别 · 无需粘贴文本<sup class="fn"><a href="#fn-6" aria-label="注释 6">6</a></sup>'
        )
        .replace(
          '主站内置美方与中方「预设成绩」<sup class="fn"><a href="#fn-4" aria-label="注释 4">4</a></sup>',
          '主站内置美方与中方「预设成绩」<sup class="fn"><a href="#fn-7" aria-label="注释 7">7</a></sup>'
        )

      // 5. Passkey security copy & updated AI training boundary card
      w = w
        .replace(
          '<h3>多方式登录与 TOTP 二步验证</h3>\n          <p>支持邮箱、Google 与 Microsoft 账号登录，内置标准 TOTP 动态口令二步验证，全面兼容 Okta Verify、Google Authenticator 与 Microsoft Authenticator。</p>',
          '<h3>多方式登录、通行密钥与二步验证</h3>\n          <p>支持邮箱、Google、Microsoft 与通行密钥（Passkey）无密码快捷登录，并内置标准 TOTP 动态口令二步验证，兼容 Okta Verify、Google Authenticator 与 Microsoft Authenticator。</p>'
        )
        .replace(
          'GPAway AI 完全可选。除非你主动同意并启用智能分析，否则你的学业记录与对话数据不会被用于训练 AI 模型<sup class="fn"><a href="#fn-7" aria-label="注释 7">7</a></sup>；启用后也仅传输脱敏后的必要关键词与摘要，原始成绩截图仅在站内离线识别。',
          'Lauds 完全可选。除非你主动同意并启用智能分析，否则你的学业记录与对话数据不会被用于训练 AI 模型<sup class="fn"><a href="#fn-9" aria-label="注释 9">9</a></sup>；启用后仅按最小必要原则传输相关学业摘要与授权附件。'
        )

      // 6. Replace footnotes list strictly #fn-1..#fn-9 matching body citation order
      const newFnList = `<ol class="footnotes-list">
      <li id="fn-1"><span class="fn-num">1.</span><span>GPAway 由温州肯恩大学学生独立开发与维护，与温州肯恩大学及美国肯恩大学无隶属、合作或官方背书关系。平台信息与测算结果仅供个人学业规划参考，正式选课、辅修认定、学分核算与毕业审核请以校方官方系统及学院通知为准。</span></li>
      <li id="fn-2"><span class="fn-num">2.</span><span>专业培养方案、两校辅修要求与 4,553 门美方独立课号、68 门中方课程数据基于平台当前收录版本整理。不同入学年份的适用方案以及各学期实际开课班次、先修条件与名额可能调整，选课前请对照当期官方培养方案与选课系统核实。</span></li>
      <li id="fn-3"><span class="fn-num">3.</span><span>Lauds 支持 DeepSeek、Qwen、Kimi、GLM 等多款模型及四档推理强度，实际可用模型、联网检索能力与额度以主站界面实时展示为准，并可能随版本迭代持续优化。</span></li>
      <li id="fn-4"><span class="fn-num">4.</span><span>Lauds 提供的选课建议、主辅修对照及研究生项目先修条件对应分析功能仍在持续完善中，AI 回复可能存在遗漏或偏差，不构成官方录取或毕业认定依据。目标院校项目的先修门槛、申请截止时间与录取要求请以招生官网当期公告为准。</span></li>
      <li id="fn-5"><span class="fn-num">5.</span><span>课程同步插件目前处于持续完善阶段，支持桌面端 Chrome、Edge 与 Firefox 浏览器。受学校教务系统页面结构或接口不定期调整影响，如遇识别偏差，请在勾选确认前逐项核对，并建议同步前先导出 JSON 学业备份。</span></li>
      <li id="fn-6"><span class="fn-num">6.</span><span>本页展示的课程信息、学分构成、插件同步状态、试算绩点与 AI 问答均为功能演示示例，不代表任何真实学生记录。</span></li>
      <li id="fn-7"><span class="fn-num">7.</span><span>「预设成绩」及首页示例试算仅用于情景模拟，不会覆盖或写入个人正式成绩记录。默认美方 4.0 与中方绩点换算规则支持在主站自定义调整，特殊成绩标记、重修替代及转学分计入规则请以学校正式成绩单为准。</span></li>
      <li id="fn-8"><span class="fn-num">8.</span><span>云端同步、Lauds、通行密钥（Passkey）、TOTP 二步验证及隐私门户功能需登录云账号后使用。</span></li>
      <li id="fn-9"><span class="fn-num">9.</span><span>Lauds 为完全可选功能，不启用时不向任何 AI 服务商发送个人学业记录。当你主动同意并发送问题后，平台仅按最小必要原则传输相关学业摘要与授权附件内容；数据处理详情见<a href="/legal/privacy">《隐私权政策》</a>。</span></li>
    </ol>`
      if (!/<ol class="footnotes-list">[\s\S]*?<\/ol>/.test(w)) {
        throw new Error('Missing footnotes-list in welcome.html')
      }
      w = w.replace(/<ol class="footnotes-list">[\s\S]*?<\/ol>/, newFnList)

      // 7. Rename all remaining GPAway AI labels (including floating dock short label)
      w = w
        .replace('<span class="dock-full">GPAway AI</span><span class="dock-short" aria-hidden="true">AI</span>', '<span class="dock-full">Lauds</span><span class="dock-short" aria-hidden="true">Lauds</span>')
        .replaceAll('GPAway AI', 'Lauds')
      fs.writeFileSync(wFile, w)
    }
  }

  const iFile = 'assets/welcome-i18n.js'
  if (fs.existsSync(iFile)) {
    let s = fs.readFileSync(iFile, 'utf8').replace(/\r\n/g, '\n')
    if (!(s.includes('Passkeys') && s.includes('#fn-9') && !s.includes('GPAway AI'))) {
      // Multi-model copy (zero em-dashes, zero en-dashes, zero SCNet)
      s = s
        .replace("setText(qs('#ai .ai-bar .gpa-delta'), 'Powered by DeepSeek');", "setText(qs('#ai .ai-bar .gpa-delta'), 'Multi-Model AI');")
        .replace("tags: ['Graduate Prerequisite Mapping', 'Public Web Search', 'DeepSeek V4 Pro']", "tags: ['Graduate Prerequisite Mapping', 'Public Web Search', 'Qwen, Kimi, GLM']")
        .replace("setHtml(qs('#ai .copy-col h2'), 'Powered by DeepSeek,<br>built around your degree');", "setHtml(qs('#ai .copy-col h2'), 'Multiple leading models,<br>built around your degree');")
        .replace(
          'GPAway AI runs on DeepSeek V4.1 Flash and DeepSeek V4 Pro<sup class="fn"><a href="#fn-5" aria-label="Note 5">5</a></sup> (both with four reasoning levels) plus optional public web search.',
          'Lauds lets you switch freely across DeepSeek, Qwen, Kimi, and GLM<sup class="fn"><a href="#fn-3" aria-label="Note 3">3</a></sup> with four reasoning levels and optional public web search.'
        )
        .replace(
          '<sup class="fn"><a href="#fn-6" aria-label="Note 6">6</a></sup>.',
          '<sup class="fn"><a href="#fn-4" aria-label="Note 4">4</a></sup>.'
        )
        .replace(
          "if (smalls[0]) setText(smalls[0], '4 reasoning levels, web search, and offline screenshot recognition.');",
          "if (smalls[0]) setText(smalls[0], '4 reasoning levels, web search, and image or document analysis.');"
        )
        .replace(
          "setText(qs('span', aList[1]), 'Analyzes only the signed-in account and refuses lookups by name or student number. Transcript screenshots are parsed locally through optical character recognition, so raw images are never sent to the model.');",
          "setText(qs('span', aList[1]), 'Reads your academic records only after explicit consent, with independent control over original image analysis.');"
        )

      // Renumber EN body citations strictly 1 -> 9
      s = s
        .replace(
          'Settings → Course Sync<sup class="fn"><a href="#fn-3" aria-label="Note 3">3</a></sup>',
          'Settings → Course Sync<sup class="fn"><a href="#fn-5" aria-label="Note 5">5</a></sup>'
        )
        .replace(
          'Automatic detection · No text pasting<sup class="fn"><a href="#fn-8" aria-label="Note 8">8</a></sup>',
          'Automatic detection · No text pasting<sup class="fn"><a href="#fn-6" aria-label="Note 6">6</a></sup>'
        )
        .replace(
          'Built-in United States and Chinese-side what-if grades<sup class="fn"><a href="#fn-4" aria-label="Note 4">4</a></sup>',
          'Built-in United States and Chinese-side what-if grades<sup class="fn"><a href="#fn-7" aria-label="Note 7">7</a></sup>'
        )

      // Passkeys in EN Security card 2 & updated AI boundary card 3
      s = s
        .replace(
          "setText(qs('h3', tCards[1]), 'Flexible Sign-In and Two-Factor Authentication');\n      setText(qs('p', tCards[1]), 'Sign in with email, Google, or Microsoft. Standard time-based two-factor authentication works seamlessly with Okta Verify, Google Authenticator, and Microsoft Authenticator.');",
          "setText(qs('h3', tCards[1]), 'Flexible Sign-In, Passkeys, and Two-Factor Authentication');\n      setText(qs('p', tCards[1]), 'Sign in with email, Google, Microsoft, or passwordless Passkeys. Standard time-based two-factor authentication works seamlessly with Okta Verify, Google Authenticator, and Microsoft Authenticator.');"
        )
        .replace(
          'GPAway AI is completely optional. Unless you explicitly consent and enable analysis, your academic records and chat data are never used to train AI models<sup class="fn"><a href="#fn-7" aria-label="Note 7">7</a></sup>. When enabled, only minimized keywords and summaries are sent.',
          'Lauds is completely optional. Unless you explicitly consent and enable analysis, your academic records and chat data are never used to train AI models<sup class="fn"><a href="#fn-9" aria-label="Note 9">9</a></sup>. When enabled, only necessary academic summaries and authorized attachments are sent.'
        )

      // Replace EN fnTexts with 9 sequential notes (ZERO em/en dashes!)
      const newEnFnTexts = `const fnTexts = [
      'GPAway is independently built and maintained by Wenzhou-Kean University students and is not affiliated with, endorsed by, or sponsored by Wenzhou-Kean University or Kean University. Figures and forecasts are for personal planning only; always confirm official registration, minor declarations, credits, and graduation audits with university systems.',
      'Degree plans, dual-campus minor requirements, 4,553 United States course codes, and 68 Chinese-side courses reflect the currently archived catalog snapshot. Applicable plans by entry year, actual term offerings, prerequisites, and seat availability may change; verify against current official catalogs before registering.',
      'Lauds supports DeepSeek, Qwen, Kimi, GLM, and other compatible models with four reasoning levels. Available models, web search, and quotas reflect what is shown live in the app and may evolve across releases.',
      'Course recommendations, major and minor checks, and graduate-program prerequisite mapping in Lauds are continuously evolving and may contain omissions or inaccuracies. Always verify admission prerequisites, deadlines, and policies on official graduate admissions sites.',
      'The course sync extension is under continuous refinement and supports desktop Chrome, Edge, and Firefox. Because school portal layouts or endpoints can change periodically, please review each detected item before syncing and keep a JSON backup beforehand.',
      'All courses, credit breakdowns, extension sync states, sample GPAs, and AI conversations on this page are illustrative examples and do not represent real student records.',
      'What-if grades and homepage calculator examples are strictly for simulation and never overwrite official grade records. Default United States 4.0 and Chinese-side GPA scales can be customized in the main app; official transcripts govern special marks, retakes, and transfer credits.',
      'Cloud sync, Lauds, Passkeys, two-factor authentication, and the Privacy Portal require a signed-in account.',
      'Lauds is strictly optional; no academic data is sent to any AI provider when disabled. Only after you opt in and submit a question are necessary academic summaries and authorized attachments sent to generate your answer. See our <a href="/legal/privacy">Privacy Policy</a> for details.'
    ];`
      if (!/const fnTexts = \[[\s\S]*?\];/.test(s)) {
        throw new Error('Missing fnTexts in assets/welcome-i18n.js')
      }
      s = s.replace(/const fnTexts = \[[\s\S]*?\];/, newEnFnTexts)

      // Rename all remaining GPAway AI occurrences & dock short label
      s = s
        .replace("const dockShort = ['AI', 'Courses', 'Minors', 'Sync', 'GPA', 'Privacy'];", "const dockShort = ['Lauds', 'Courses', 'Minors', 'Sync', 'GPA', 'Privacy'];")
        .replaceAll('GPAway AI', 'Lauds')
      fs.writeFileSync(iFile, s)
    }
  }
}

function patchI18nFiles() {
  // 1. Prioritize Noto Serif SC in zh --font-editorial & --font-serif inside assets/i18n-en.css
  const cssFile = 'assets/i18n-en.css'
  if (fs.existsSync(cssFile)) {
    let css = fs.readFileSync(cssFile, 'utf8').replace(/\r\n/g, '\n')
    css = css.replace(
      '--font-editorial: "Times New Roman", "EnTimes", "GPAway Tinos", "GPAway Privacy Chinese", "Noto Serif SC", "GPAway Noto Serif SC", "Source Han Serif SC", "Songti SC", serif;',
      '--font-editorial: "Times New Roman", "EnTimes", "GPAway Tinos", "Noto Serif SC", "GPAway Noto Serif SC", "GPAway Privacy Chinese", "Source Han Serif SC", "Songti SC", serif;'
    )
    css = css.replace(
      '--font-serif: "Times New Roman", "EnTimes", "GPAway Tinos", SourceHanSerif, SourceHanSerifPrivacy, SourceHanSerifExt, SourceHanSerifFallback, "Source Han Serif SC", "Songti SC", serif;',
      '--font-serif: "Times New Roman", "EnTimes", "GPAway Tinos", "Noto Serif SC", "GPAway Noto Serif SC", SourceHanSerif, SourceHanSerifPrivacy, SourceHanSerifExt, SourceHanSerifFallback, "Source Han Serif SC", "Songti SC", serif;'
    )
    fs.writeFileSync(cssFile, css)
  }

  // 2. Rename GPAway AI -> Lauds in assets/i18n-dict-en.js and add Lauds portal keys
  const dictFile = 'assets/i18n-dict-en.js'
  if (fs.existsSync(dictFile)) {
    let d = fs.readFileSync(dictFile, 'utf8').replace(/\r\n/g, '\n')
    d = d.replaceAll('GPAway AI', 'Lauds')
    if (!d.includes("'Lauds 授权':")) {
      d = replaceOnce(
        d,
        "'智能分析尚未开放':",
        "'Lauds 授权': 'Lauds Consent',\n  '返回 Lauds': 'Back to Lauds',\n  '允许在上传图片与文件时发送原始内容': 'Send original images and files when uploading',\n  '智能分析尚未开放':",
        'i18n-dict-en add Lauds portal keys'
      )
    }
    fs.writeFileSync(dictFile, d)
  }

  // 3. Rename GPAway AI -> Lauds in assets/i18n-legal-en.js
  const legalEnFile = 'assets/i18n-legal-en.js'
  if (fs.existsSync(legalEnFile)) {
    let l = fs.readFileSync(legalEnFile, 'utf8').replace(/\r\n/g, '\n')
    l = l.replaceAll('GPAway AI', 'Lauds')
    fs.writeFileSync(legalEnFile, l)
  }
}

function patchSiteI18nPerf() {
  const file = 'assets/site-i18n.js'
  if (!fs.existsSync(file)) return
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (src.includes("m.target.closest?.('#analysis-page')")) return

  src = replaceOnce(
    src,
    "      for (const m of mutations) {\n        if (m.type === 'childList') {",
    "      for (const m of mutations) {\n        if (m.target?.nodeType === 1 && m.target.closest?.('#analysis-page')) continue;\n        if (m.type === 'childList') {",
    'site-i18n layout observer skip analysis-page'
  )

  src = replaceOnce(
    src,
    "    const obs = new MutationObserver(mutations => {\n      for (const m of mutations) {\n        if (m.type === 'characterData') {",
    "    const obs = new MutationObserver(mutations => {\n      for (const m of mutations) {\n        const mt = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;\n        if (mt?.closest?.('[data-i18n-skip]')) continue;\n        if (m.type === 'characterData') {",
    'site-i18n translation observer skip data-i18n-skip'
  )

  fs.writeFileSync(file, src)
}

function patchLiquidGlassPerf() {
  const file = 'assets/liquid-glass-auth.js'
  if (!fs.existsSync(file)) return
  let src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (!src.includes('inAiView')) {
    src = replaceOnce(
      src,
      '          const adjustments = [];\n          for (const pill of document.querySelectorAll(pillSelector)) {',
      "          const adjustments = [];\n          const inAiView = Boolean(document.querySelector('#analysis-page:not([hidden])'));\n          for (const pill of inAiView ? [] : document.querySelectorAll(pillSelector)) {",
      'liquid-glass drawLight skip pills in AI view'
    )
  }
  if (!src.includes('skipAiPointerMove')) {
    src = replaceOnce(
      src,
      "        window.addEventListener('pointermove', event => {\n          if (event.pointerType !== 'mouse' || reduceMotion.matches || reduceTransp.matches) return;",
      "        window.addEventListener('pointermove', event => {\n          if (event.pointerType !== 'mouse' || reduceMotion.matches || reduceTransp.matches) return;\n          const skipAiPointerMove = Boolean(document.querySelector('#analysis-page:not([hidden])') && !event.target?.closest?.('.masthead, dialog[open]'));\n          if (skipAiPointerMove) return;",
      'liquid-glass pointermove skip inside AI workspace'
    )
  }
  fs.writeFileSync(file, src)
}

function patchPreBuild() {
  patchLegalDefaults()
  patchCoreApp()
  patchIndexHtml()
  patchPrivacyHtml()
  patchComplianceAuthPatch()
  patchWelcomeCopy()
  patchI18nFiles()
  patchSiteI18nPerf()
  patchLiquidGlassPerf()
}

function patchPostBuild() {
  const wFile = 'welcome.html'
  if (fs.existsSync(wFile)) {
    let w = fs.readFileSync(wFile, 'utf8').replace(/\r\n/g, '\n')
    if (w.includes('GPAway AI')) {
      w = w
        .replaceAll('<a href="#ai">GPAway AI</a>', '<a href="#ai">Lauds</a>')
        .replaceAll('GPAway AI', 'Lauds')
      fs.writeFileSync(wFile, w)
    }
  }
  const cFile = 'assets/core-bundle.js'
  if (fs.existsSync(cFile)) {
    let c = fs.readFileSync(cFile, 'utf8').replace(/\r\n/g, '\n')
    if (c.includes('GPAway AI')) {
      c = c.replaceAll('GPAway AI', 'Lauds')
      fs.writeFileSync(cFile, c)
    }
  }
}

function patchAdmin() {
  const file = 'admin.html'
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const alreadyWired = html.includes('id="panel-ai-db"') && html.includes('data-dash-tab="ai-db"') && html.includes('id="ai-models-config-root"') && html.includes('id="gp-admin-ai-upgrade-style"') && html.includes('<span>Lauds 管理</span>') && html.includes('<span>Lauds 数据库管理</span>')
  if (alreadyWired) return

  // 0. Native Graphite styles for AI model routing & knowledge base panels/dialogs
  if (!html.includes('id="gp-admin-ai-upgrade-style"')) {
    const adminUpgradeCss = `<style id="gp-admin-ai-upgrade-style">
    #admin-dashboard-section .aim-box {
      background: #1a1a1c;
      border: 1px solid #ffffff14;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 14px;
      container-type: inline-size;
    }
    #admin-dashboard-section .aim-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    #admin-dashboard-section .aim-head strong {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      color: var(--ad-ink);
      margin-right: auto;
    }
    #admin-dashboard-section .aim-head output {
      font-size: 12px;
      color: #a1a1a6;
      font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section .aim-head output:empty { display: none; }
    #admin-dashboard-section .aim-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-top: 14px;
    }
    #admin-dashboard-section .aim-grid.is-four {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    #admin-dashboard-section .aim-field {
      display: grid;
      gap: 6px;
      color: #a1a1a6;
      font-size: 12px;
      min-width: 0;
    }
    #admin-dashboard-section .aim-select,
    #admin-dashboard-section .ad-select {
      color-scheme: dark;
      height: 34px;
      min-width: 0;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #141415;
      color: #EDEDED;
      font-size: 13px;
      outline: none;
      box-sizing: border-box;
    }
    #admin-dashboard-section .ad-select {
      height: 36px;
      background: var(--ad-card);
      border-color: var(--ad-border-strong);
    }
    #admin-dashboard-section .aim-select:focus,
    #admin-dashboard-section .ad-select:focus {
      border-color: rgba(255, 255, 255, 0.32);
    }
    #admin-dashboard-section .aim-table-card { margin-bottom: 18px; }
    #admin-dashboard-section .aim-cap-cell { font-size: 12.5px; color: var(--ad-ink-2); }
    #admin-dashboard-section .aim-date-cell { font-size: 12.5px; color: var(--ad-ink-2); white-space: nowrap; }
    #admin-dashboard-section .aim-act-cell { white-space: nowrap; }
    #admin-dashboard-section .aim-chk-cell { width: 36px; text-align: center; }
    #admin-dashboard-section .aim-ver { font-size: 11.5px; font-weight: 400; color: var(--ad-ink-3); margin-left: 4px; }
    #admin-dashboard-section .aim-flag { color: #FCD34D; }
    #admin-dashboard-section .ad-table-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: nowrap;
    }
    #admin-dashboard-section .ad-page-head-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    #admin-dashboard-section .ad-head-sub {
      font-size: 13px;
      font-weight: 400;
      color: var(--ad-ink-3);
      margin-left: 10px;
    }
    #admin-dashboard-section .ad-head-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    #admin-dashboard-section .ad-check,
    dialog.ad-modal .ad-check-row input[type="checkbox"] {
      appearance: none;
      -webkit-appearance: none;
      width: 16px;
      height: 16px;
      margin: 0;
      padding: 0;
      flex: none;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.24) !important;
      background: #141415 !important;
      display: inline-grid;
      place-content: center;
      cursor: pointer;
      vertical-align: middle;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    #admin-dashboard-section .ad-check:hover,
    dialog.ad-modal .ad-check-row input[type="checkbox"]:hover {
      border-color: rgba(255, 255, 255, 0.42) !important;
    }
    #admin-dashboard-section .ad-check:checked,
    dialog.ad-modal .ad-check-row input[type="checkbox"]:checked {
      background: #EDEDED !important;
      border-color: #EDEDED !important;
    }
    #admin-dashboard-section .ad-check:checked::after,
    dialog.ad-modal .ad-check-row input[type="checkbox"]:checked::after {
      content: "";
      width: 4px;
      height: 8px;
      border: solid #141415;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg) translate(-0.5px, -1px);
    }
    dialog.ad-modal.ad-modal-wide { width: min(540px, calc(100vw - 32px)); }
    dialog.ad-modal.ad-modal-lg { width: min(680px, calc(100vw - 32px)); }
    dialog.ad-modal .ad-form-grid { display: grid; gap: 12px; }
    dialog.ad-modal .ad-form-hint { margin: 0; font-size: 12.5px; color: #8F8F96; line-height: 1.5; }
    dialog.ad-modal .ad-form-row-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    dialog.ad-modal .ad-form-row-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    dialog.ad-modal .ad-field { display: grid; gap: 6px; font-size: 12.5px; color: #A1A1A6; min-width: 0; }
    dialog.ad-modal .ad-field-input,
    dialog.ad-modal .ad-field-textarea {
      color-scheme: dark;
      width: 100%;
      box-sizing: border-box;
      background: #141415 !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important;
      border-radius: 8px !important;
      color: #EDEDED !important;
      font-size: 13.5px;
      outline: none;
      transition: border-color 140ms ease;
    }
    dialog.ad-modal .ad-field-input { height: 38px; padding: 0 12px; }
    dialog.ad-modal .ad-field-textarea { padding: 10px 12px; line-height: 1.6; resize: vertical; }
    dialog.ad-modal .ad-field-input:focus,
    dialog.ad-modal .ad-field-textarea:focus { border-color: rgba(255, 255, 255, 0.34) !important; }
    dialog.ad-modal .ad-check-group { display: flex; flex-wrap: wrap; gap: 16px; }
    dialog.ad-modal .ad-check-row {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      font-size: 13px;
      color: #EAEAEB;
      cursor: pointer;
      user-select: none;
    }
    dialog.ad-modal .ad-warn-box {
      padding: 10px 12px;
      border-radius: 8px;
      background: rgba(245, 158, 11, 0.10);
      border: 1px solid rgba(245, 158, 11, 0.28);
      font-size: 12.5px;
      color: #FCD34D;
      line-height: 1.5;
    }
    dialog.ad-modal .ad-version-row { display: flex; gap: 6px; flex-wrap: wrap; }
    @container (max-width: 680px) {
      #admin-dashboard-section .aim-grid,
      #admin-dashboard-section .aim-grid.is-four { grid-template-columns: 1fr; gap: 10px; }
      #admin-dashboard-section .aim-head strong { width: 100%; }
    }
    @media (max-width: 640px) {
      dialog.ad-modal .ad-form-row-2,
      dialog.ad-modal .ad-form-row-3 { grid-template-columns: 1fr; }
    }
    </style>`
    html = replaceOnce(html, '</head>', adminUpgradeCss + '\n</head>', 'admin upgrade style')
  }

  // 1. Sidebar nav entry directly below "Lauds 管理"
  if (!html.includes('data-dash-tab="ai-db"')) {
    html = replaceOnce(
      html,
      '          <span>GPAway AI 管理</span>\n        </button>',
      `          <span>Lauds 管理</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="ai-db">
          <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>
          <span>Lauds 数据库管理</span>
        </button>`,
      'admin nav ai-db'
    )
  }
  html = html
    .replaceAll('<span>GPAway AI 管理</span>', '<span>Lauds 管理</span>')
    .replaceAll('<h1>GPAway AI 管理</h1>', '<h1>Lauds 管理</h1>')
    .replaceAll('<span>AI 数据库管理</span>', '<span>Lauds 数据库管理</span>')
    .replaceAll('GPAway AI', 'Lauds')

  // 2. Dynamic models config root inside #panel-ai
  if (!html.includes('id="ai-models-config-root"')) {
    html = replaceOnce(
      html,
      '          <form id="ai-token-limits">',
      '          <div id="ai-models-config-root"></div>\n          <form id="ai-token-limits">',
      'admin ai-models-config-root'
    )
  }

  // 3. #panel-ai-db section right before inbox panel
  if (!html.includes('id="panel-ai-db"')) {
    html = replaceOnce(
      html,
      '      <!-- 面板 4：邮件收件箱 -->',
      '      <section id="panel-ai-db" data-dash-panel="ai-db" hidden></section>\n      <!-- 面板 4：邮件收件箱 -->',
      'admin panel-ai-db'
    )
  }

  // 4. Script includes for admin-ai-models.js & admin-ai-db.js
  if (!html.includes('/assets/admin-ai-models.js')) {
    html = html.replace(
      /(<script defer src="\/assets\/admin-ai\.js(?:\?v=[\w.-]+)?"><\/script>)/,
      '<script defer src="/assets/admin-ai-models.js"></script>\n  $1\n  <script defer src="/assets/admin-ai-db.js"></script>'
    )
  }

  // 5. Tab loaders
  if (!html.includes('GPAwayAdminAiDbLoad')) {
    html = replaceOnce(
      html,
      "        if (tab === 'ai') window.GPAwayAdminAiLoad?.();",
      "        if (tab === 'ai') { window.GPAwayAdminAiLoad?.(); window.GPAwayAdminAiModelsLoad?.(); }\n        if (tab === 'ai-db') window.GPAwayAdminAiDbLoad?.();",
      'admin tab loader'
    )
  }

  // 6. Direct route /ai-db
  if (!html.includes("path === '/ai-db'")) {
    html = replaceOnce(
      html,
      "        else if (path === '/ai' || hash === 'ai') switchDashTab('ai', false, true);",
      "        else if (path === '/ai' || hash === 'ai') switchDashTab('ai', false, true);\n        else if (path === '/ai-db' || hash === 'ai-db') switchDashTab('ai-db', false, true);",
      'admin /ai-db route'
    )
  }

  fs.writeFileSync(file, html)
}

module.exports = { patchPreBuild, patchAdmin, patchPostBuild }