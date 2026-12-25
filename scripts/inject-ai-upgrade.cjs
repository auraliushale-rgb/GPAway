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
  const release = JSON.parse(fs.readFileSync('api/_lib/consent-release.json', 'utf8'))
  const currentSha = crypto.createHash('sha256').update(JSON.stringify(docs)).digest('hex')
  if (currentSha === release.sha256) return

  const now = '2026-12-25T05:00:00.000Z'

  // 1. Terms: update section 9.4 (terms-third-party)
  const tp = docs.terms.blocks['terms-third-party']
  const aiTermsBlock = '<h3>9.4 GPAway AI 智能学业助手</h3><p>GPAway AI 采用独立首次启用授权机制。未完成三步引导并明确勾选同意前，平台不会向任何模型服务发送您的学业数据或附件。平台默认优先通过 SCNet 超算互联网模型服务调用动态发现的兼容模型，并在预算上限、代金券耗尽或接口异常时回退至能力相匹配的 DeepSeek 官方模型（或管理员已测试启用的合规 HTTPS 模型）。所有精确 GPA 计算、学分统计与毕业审核均由确定性程序执行；先修课候选映射、选课规划草案及研究生申请匹配结果仅供参考，不代表校方正式审核或录取结论。未经您明确确认，AI 不会修改您的正式个人计划课程。仅上传您有权处理的资料，禁止提交密码、验证码或实施提示词注入攻击。</p>'
  if (!/<h3>9\.4[\s\S]*$/.test(tp)) throw new Error('Missing terms-third-party 9.4 section')
  docs.terms.blocks['terms-third-party'] = tp.replace(/<h3>9\.4[\s\S]*$/, aiTermsBlock)
  docs.terms.updated_at = now
  docs.terms.revision = 3

  // 2. Privacy: update section 3.5 (privacy-academic) & table in 4.1 (privacy-third-party)
  const pa = docs.privacy.blocks['privacy-academic']
  const aiPrivacyBlock = '<h3>3.5 独立的 GPAway AI 数据处理、授权与留存</h3><p>您须在 GPAway AI 三步首次启用引导中主动勾选同意后，方可使用 AI 对话、图片/文件上传及自动学业分析功能。启用后，平台仅在您主动发起请求时读取当前账号已授权的课程、成绩、GPA、专业、学期及主动上传的附件，并结合共享知识库（仅含已发布公开资料，严格隔离所有学生私人数据）生成回答。在您明确开启原图视觉授权且所选模型支持视觉识别时，原图可直接交给该模型处理，不再强制灰度转换或仅限 OCR。平台按套餐保留服务端对话历史：Free 保留 1 天、Plus 保留 1 年、Pro 长期保留。您可随时在「设置」或隐私门户 /portal/ai 撤回授权；撤回后立即停止后续 AI 数据处理，同时保留全部非 AI 功能及数据导出/注销入口。</p>'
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
  docs.privacy.revision = 4

  // 3. Portal: update portal-requests AI paragraph
  const pr = docs.portal.blocks['portal-requests']
  const aiPortalBlock = '<h3>GPAway AI 授权与撤回管理</h3><p>您可登录隐私门户进入「AI 授权」（/portal/ai）查看当前 AI 授权版本、授权时间与已披露第三方模型服务商（SCNet / DeepSeek），随时调整图片原图发送偏好，或一键撤回 GPAway AI 授权。撤回授权立即停止后续 AI 数据处理，不影响课程管理、GPA 计算、数据导出及账号注销等非 AI 功能。如需查阅或删除服务端保存的 AI 调用与审计记录，请联系 <a href="mailto:privacy@gpaway.cn">privacy@gpaway.cn</a>。</p>'
  if (!/<h3>智能学业分析相关请求[\s\S]*$/.test(pr)) throw new Error('Missing portal-requests AI section')
  docs.portal.blocks['portal-requests'] = pr.replace(/<h3>智能学业分析相关请求[\s\S]*$/, aiPortalBlock)
  docs.portal.updated_at = now
  docs.portal.revision = 3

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
  if (src.includes('getUserProfile')) return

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

  fs.writeFileSync(file, src)
}

function patchIndexHtml() {
  const file = 'index.html'
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (html.includes('/assets/ai-workspace.js') && html.includes('profile-ai-withdraw-btn') && !html.includes('data-page="home"') && !html.includes('data-m-tab="home"') && html.includes('<section id="analysis-page" aria-labelledby="study-title"></section>')) return

  if (!html.includes('/assets/ai-workspace.css')) {
    html = html.replace(
      /(<link rel="stylesheet" href="\.?\/assets\/guide\.css(?:\?v=[\w.-]+)?">)/,
      '$1<link rel="stylesheet" href="/assets/ai-workspace.css">'
    )
  }

  // Point brand wordmark to GPAway AI default workspace
  if (html.includes('<button class="wordmark" data-page="home"')) {
    html = replaceOnce(
      html,
      '<button class="wordmark" data-page="home" aria-label="GPAway 首页">',
      '<button class="wordmark" data-page="analysis" aria-label="GPAway AI">',
      'index wordmark target analysis'
    )
  }

  // Reorder desktop nav: GPAway AI first (default active), remove standalone home/dashboard entry
  if (!html.includes('<button data-page="analysis" aria-current="page">')) {
    const aiBtn = '        <button data-page="analysis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg>GPAway AI</button>\n'
    html = replaceOnce(html, aiBtn, '', 'index nav remove analysis btn')
    html = replaceOnce(
      html,
      '        <button data-page="home" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/></svg>首页</button>',
      '        <button data-page="analysis" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg>GPAway AI</button>',
      'index nav replace home with analysis'
    )
  }

  // Insert Settings -> Profile AI consent & withdraw row
  if (!html.includes('profile-ai-withdraw-btn')) {
    const aiConsentRow = `            <div class="profile-detail-row">
              <div class="profile-row-left">
                <strong>GPAway AI 授权与隐私</strong>
                <span id="profile-ai-consent-desc">查看 AI 授权状态、撤回授权或管理原图发送偏好</span>
              </div>
              <div class="profile-row-right" style="display:inline-flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
                <button type="button" id="profile-ai-withdraw-btn" class="button danger-soft profile-mini-btn" hidden>撤回授权</button>
                <a class="button secondary profile-mini-btn" href="https://privacy.gpaway.cn/portal/ai" target="_blank" rel="noopener noreferrer">管理授权</a>
              </div>
            </div>

`
    html = replaceOnce(
      html,
      '            <div class="profile-detail-row">\n              <div class="profile-row-left">\n                <strong>服务条款与隐私权政策</strong>',
      aiConsentRow + '            <div class="profile-detail-row">\n              <div class="profile-row-left">\n                <strong>服务条款与隐私权政策</strong>',
      'index settings ai consent row'
    )
  }

  // Reorder mobile dock: AI first (default active), remove standalone home/dashboard entry
  if (html.includes('data-m-tab="home"')) {
    const mAiBtn = '    <button type="button" class="mobile-dock-tab" data-m-tab="analysis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg><span>分析</span></button>\n'
    html = replaceOnce(html, mAiBtn, '', 'index mobile dock remove analysis')
    html = replaceOnce(
      html,
      '    <button type="button" class="mobile-dock-tab" data-m-tab="home" aria-current="page">\n      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 10.5 12 3.5l8.5 7v9a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6.5h-5V21H5a1.5 1.5 0 0 1-1.5-1.5z"/></svg>\n      <span>首页</span>\n    </button>',
      '    <button type="button" class="mobile-dock-tab" data-m-tab="analysis" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 1-9 9H3l1.5-4A9 9 0 1 1 21 12Z"/><path d="M8 14v-2m4 2V8m4 6v-4"/></svg><span>AI</span></button>',
      'index mobile dock replace home with analysis'
    )
  }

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
  if (html.includes('btn-nav-ai') && html.includes('view-ai-consent') && html.includes('loadAiConsentPortal')) return

  html = replaceOnce(
    html,
    '        <a href="/portal/account-log" id="btn-nav-log" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h4"/></svg><span>账号日志</span></a>',
    '        <a href="/portal/account-log" id="btn-nav-log" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18H6zM9 8h6m-6 4h6m-6 4h4"/></svg><span>账号日志</span></a>\n        <a href="/portal/ai" id="btn-nav-ai" class="privacy-topbar-btn" hidden><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg><span>AI 授权</span></a>',
    'privacy nav-ai'
  )

  const viewMarkup = `    <main id="view-ai-consent" class="subpage-main privacy-view" hidden>
      <h1 class="subpage-title">GPAway AI 授权管理</h1>
      <p class="subpage-lead">管理 GPAway AI 的首次启用授权、第三方模型服务范围与图片原图分析偏好。撤回授权后将立即停止后续 AI 数据处理，但不影响非 AI 功能。</p>
      <div id="ai-consent-box" class="subpage-box" style="display:grid;gap:14px;">
        <div id="ai-consent-status-text">正在读取授权状态…</div>
        <div style="font-size:13.5px;color:rgba(245,245,247,0.75);">
          <p style="margin:0 0 6px;">相关条款：<a href="https://gpaway.cn/legal/terms" target="_blank" rel="noopener noreferrer">《服务条款与 AI 使用条款》</a> · <a href="https://gpaway.cn/legal/privacy" target="_blank" rel="noopener noreferrer">《隐私权政策与第三方披露》</a></p>
          <p style="margin:0;">已披露服务商：SCNet 超算互联网模型服务（默认）、DeepSeek 官方模型服务（备用及联网检索）。</p>
        </div>
        <label class="subpage-checkbox" id="ai-consent-vision-wrap" hidden>
          <input type="checkbox" id="ai-consent-vision-check">
          <span>允许在上传图片且模型支持视觉识别时发送原图</span>
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" id="btn-ai-withdraw" class="subpage-btn-black subpage-btn-danger" style="margin-top:0;" hidden>撤回 GPAway AI 授权</button>
          <a href="https://gpaway.cn/app" class="subpage-btn-outline" style="text-decoration:none;display:inline-flex;align-items:center;">返回 GPAway AI</a>
        </div>
      </div>
    </main>

`
  html = replaceOnce(
    html,
    '    <main id="view-account-log" class="subpage-main privacy-view" hidden>',
    viewMarkup + '    <main id="view-account-log" class="subpage-main privacy-view" hidden>',
    'privacy view-ai-consent'
  )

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
            statusEl.innerHTML = '<strong>当前状态：已授权启用</strong>' + (data.record?.grantedAt ? '（授权时间 ' + new Date(data.record.grantedAt).toLocaleString('zh-CN') + '）' : '');
            visionWrap.hidden = false;
            visionCheck.checked = data.record?.allowVisionRawImage !== false;
            withdrawBtn.hidden = false;
          } else if (data.record?.status === 'withdrawn') {
            statusEl.innerHTML = '<strong>当前状态：已撤回授权</strong>（撤回后所有 AI 数据处理已停止，非 AI 功能不受影响）';
            visionWrap.hidden = true;
            withdrawBtn.hidden = true;
          } else {
            statusEl.innerHTML = '<strong>当前状态：尚未授权</strong>（前往 GPAway AI 首页完成三步启用引导即可使用）';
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
          showAlert(null, 'success', '已更新图片原图分析偏好。');
        } catch { showAlert(null, 'error', '更新失败，请重试。'); }
      });
      document.getElementById('btn-ai-withdraw')?.addEventListener('click', async () => {
        if (!confirm('确认撤回 GPAway AI 授权？撤回后将立即停止后续 AI 数据处理，但不影响课程管理、GPA 计算、导出及删除账号等非 AI 功能。')) return;
        try {
          const res = await portalFetch('/api/account-status?action=ai-consent', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json', ...(currentUser?.id ? { 'X-GPAway-Account': currentUser.id } : {}) },
            body: JSON.stringify({ op: 'withdraw' })
          });
          if (!res.ok) throw new Error('撤回失败');
          showAlert(null, 'success', '已撤回 GPAway AI 授权，后续 AI 数据处理已立即停止。');
          loadAiConsentPortal();
        } catch (err) { showAlert(null, 'error', err.message || '撤回失败，请重试。'); }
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

  fs.writeFileSync(file, html)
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
  if (src.includes('inAiView')) return

  src = replaceOnce(
    src,
    '          const adjustments = [];\n          for (const pill of document.querySelectorAll(pillSelector)) {',
    "          const adjustments = [];\n          const inAiView = Boolean(document.querySelector('#analysis-page:not([hidden])'));\n          for (const pill of inAiView ? [] : document.querySelectorAll(pillSelector)) {",
    'liquid-glass drawLight skip pills in AI view'
  )

  fs.writeFileSync(file, src)
}

function patchPreBuild() {
  patchLegalDefaults()
  patchCoreApp()
  patchIndexHtml()
  patchPrivacyHtml()
  patchSiteI18nPerf()
  patchLiquidGlassPerf()
}

function patchAdmin() {
  const file = 'admin.html'
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const alreadyWired = html.includes('id="panel-ai-db"') && html.includes('data-dash-tab="ai-db"') && html.includes('id="ai-models-config-root"') && html.includes('id="gp-admin-ai-upgrade-style"')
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
    dialog.ad-modal .ad-field .ad-input { width: 100%; margin: 0; box-sizing: border-box; }
    dialog.ad-modal .ad-field select.ad-input { color-scheme: dark; height: 38px; padding: 0 10px; }
    dialog.ad-modal .ad-check-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: #D4D4D8;
      cursor: pointer;
    }
    dialog.ad-modal .ad-check-group {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      align-items: center;
    }
    dialog.ad-modal .ad-ver-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: #141415;
    }
    dialog.ad-modal .ad-ver-row strong { display: block; font-size: 13px; color: #EDEDED; }
    dialog.ad-modal .ad-ver-row small { display: block; font-size: 12px; color: #8F8F96; margin-top: 2px; }
    dialog.ad-modal .ad-status-out { margin: 0; font-size: 12.5px; color: #A1A1A6; line-height: 1.5; }
    dialog.ad-modal .ad-status-out:empty { display: none; }
    @container (max-width: 720px) {
      #admin-dashboard-section .aim-grid,
      #admin-dashboard-section .aim-grid.is-four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container (max-width: 460px) {
      #admin-dashboard-section .aim-grid,
      #admin-dashboard-section .aim-grid.is-four { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      dialog.ad-modal .ad-form-row-2,
      dialog.ad-modal .ad-form-row-3 { grid-template-columns: 1fr; }
    }
    </style>`
    html = replaceOnce(html, '</head>', adminUpgradeCss + '\n</head>', 'admin upgrade style')
  }

  // 1. Sidebar nav entry directly below "GPAway AI 管理"
  if (!html.includes('data-dash-tab="ai-db"')) {
    html = replaceOnce(
      html,
      '          <span>GPAway AI 管理</span>\n        </button>',
      `          <span>GPAway AI 管理</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="ai-db">
          <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>
          <span>AI 数据库管理</span>
        </button>`,
      'admin nav ai-db'
    )
  }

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

module.exports = { patchPreBuild, patchAdmin }
