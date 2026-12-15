const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

const patch = readFileSync(join(__dirname, 'privacy-approval.patch'), 'utf8');
const files = new Map();
for (const block of patch.split(/^diff --git /m).slice(1)) {
  const path = block.match(/^a\/(api\/[\w-]+\.js) /)?.[1];
  if (!path) throw new Error('Unexpected file in privacy approval patch');
  let source = readFileSync(path, 'utf8');
  const hunks = block.split(/^@@[^\n]*\n/m).slice(1);
  for (const [index, hunk] of hunks.entries()) {
    const lines = hunk.trimEnd().split('\n');
    const relevant = line => ' +-'.includes(line[0]) && line.length > 0;
    const before = lines.filter(line => relevant(line) && line[0] !== '+').map(line => line.slice(1)).join('\n');
    const after = lines.filter(line => relevant(line) && line[0] !== '-').map(line => line.slice(1)).join('\n');
    const offset = source.indexOf(before);
    if (!before || offset < 0 || source.indexOf(before, offset + before.length) >= 0) {
      throw new Error(`Privacy approval patch does not match ${path}, section ${index + 1}`);
    }
    source = source.slice(0, offset) + after + source.slice(offset + before.length);
  }
  files.set(path, source);
}

for (const [path, source] of files) {
  writeFileSync(path, source);
  execFileSync(process.execPath, ['--check', path], { stdio: 'inherit' });
}

function editSource(path, before, after) {
  const source = readFileSync(path, 'utf8');
  const offset = source.indexOf(before);
  if (offset < 0 || source.indexOf(before, offset + before.length) !== -1) {
    throw new Error(`Source edit does not match ${path}`);
  }
  writeFileSync(path, source.slice(0, offset) + after + source.slice(offset + before.length));
}

editSource('assets/liquid-glass-auth.js',
  "      else logoutDialog.close();\n      leaveToAuthPage();",
  "      else logoutDialog.close();\n      history.replaceState(null, '', '/');\n      leaveToAuthPage();");
editSource('assets/cloud-account-entry.js',
  '正在完成 Google 登录验证…',
  '正在完成 Google 登录验证');
editSource('scripts/patch-index.js',
  '正在完成第三方登录验证…',
  '正在完成第三方登录验证');
editSource('api/export-data.js',
  "          expiresAt: item.expires_at,\n          expiresAtFormatted: item.expires_at ? formatBeijingTime(item.expires_at) : null,",
  "          expiresAt: approvalStatus(item) === 'approved' ? item.expires_at : null,\n          expiresAtFormatted: approvalStatus(item) === 'approved' && item.expires_at ? formatBeijingTime(item.expires_at) : null,");
editSource('api/export-data.js',
  "          completedAt: item.completed_at,\n          completedAtFormatted: item.completed_at ? formatBeijingTime(item.completed_at) : null,",
  "          completedAt: approvalStatus(item) === 'approved' ? item.handled_at : null,\n          completedAtFormatted: approvalStatus(item) === 'approved' ? formatBeijingTime(item.handled_at) : null,");
editSource('api/export-data.js',
  "          completedAt: result.completedAt,\n          completedAtFormatted: formatBeijingTime(result.completedAt),\n          expiresAt: result.expiresAt,\n          expiresAtFormatted: formatBeijingTime(result.expiresAt)",
  "          approval: 'pending'");
const stylePath = 'assets/compliance-overrides.css';
writeFileSync(stylePath, readFileSync(stylePath, 'utf8') + `
#gp-login-totp-panel {
  align-items: stretch;
  gap: 0;
  padding: clamp(20px, 5vw, 30px);
}
#gp-login-totp-panel .auth-card-head,
#gp-login-totp-panel .gp-totp-step {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
#gp-login-totp-panel .auth-forgot-link {
  background: transparent;
  -webkit-tap-highlight-color: transparent;
}
#gp-login-totp-panel .auth-error:not(.is-visible):empty { display: none; }
#gp-login-totp-panel .gp-totp-step > .auth-submit { margin-top: 14px; }
`);
editSource('index.html', 'assets/liquid-glass-auth.js?v=20261205-major-code', 'assets/liquid-glass-auth.js?v=20261210-logout-home');

editSource('assets/cloud-account-entry.js',
  "const pending2faKey = 'gpaway.pending-2fa';\nconst agreementVersion = 'v2.0';",
  "const pending2faKey = 'gpaway.pending-2fa';\nconst microsoftRequestKey = 'gpaway.microsoft-oauth';\nconst agreementVersion = 'v2.0';");

editSource('assets/cloud-account-entry.js', "async function attach(user, session) {", "async function verifyMicrosoftLogin(user, session) {\n  const token = session?.access_token;\n  if (!token) return false;\n  const res = await fetch('/api/user-totp?action=status', {\n    credentials: 'include',\n    headers: { Authorization: 'Bearer ' + token }\n  });\n  if (!res.ok) return false;\n  const status = await res.json();\n  if (status?.ok !== true || typeof status.enabled !== 'boolean') return false;\n  if (!status.enabled) return true;\n  if (typeof window.__gpawayPromptTotpChallenge !== 'function') return false;\n  window.__gpawaySetAuthBootLoading?.(false);\n  window.__gpawayRevealAuthPage?.();\n  try {\n    return Boolean(await window.__gpawayPromptTotpChallenge(user.email || '', token));\n  } finally {\n    window.__gpawayFinishTotpPanel?.();\n  }\n}\n\nasync function attach(user, session) {");

editSource('assets/cloud-account-entry.js',
  "  client.auth.onAuthStateChange((event, session) => {\n    if (sessionStorage.getItem(pending2faKey) === '1') return;",
  "  client.auth.onAuthStateChange((event, session) => {\n    if (sessionStorage.getItem(microsoftRequestKey)) return;\n    if (sessionStorage.getItem(pending2faKey) === '1') return;");

editSource('assets/cloud-account-entry.js',
  "      if (error || !data?.url) throw error || new Error('Social authorization unavailable');\n      return data.url;",
  "      if (error || !data?.url) throw error || new Error('Social authorization unavailable');\n      if (provider === 'azure') sessionStorage.setItem(microsoftRequestKey, '1');\n      return data.url;");

editSource('assets/cloud-account-entry.js',
  "    const { data: sessionData } = await client.auth.getSession();\n    if (!sessionData?.session) clearSharedCookie('gpaway_at');",
  "    const { data: sessionData } = await client.auth.getSession();\n    if (sessionStorage.getItem(microsoftRequestKey)) {\n      clearSharedCookie('gpaway_at');\n      try {\n        const session = sessionData?.session;\n        const { data, error } = session ? await client.auth.getUser() : {};\n        if (error || !data?.user?.identities?.some(identity => identity.provider === 'azure')) {\n          throw new Error('Microsoft identity unavailable');\n        }\n        if (!await verifyMicrosoftLogin(data.user, session)) {\n          throw new Error('Microsoft sign-in verification incomplete');\n        }\n        sessionStorage.removeItem(microsoftRequestKey);\n        await attach(data.user, session);\n      } catch {\n        await client.auth.signOut({ scope: 'local' }).catch(() => {});\n        clearSharedCookie('gpaway_at');\n        window.__gpawayFinishTotpPanel?.();\n        window.__gpawaySetAuthBootLoading?.(false);\n        window.__gpawayRevealAuthPage?.();\n        window.__gpawayShowAuthError?.('Microsoft 登录未完成，请重试。');\n      } finally {\n        sessionStorage.removeItem(microsoftRequestKey);\n      }\n      return;\n    }\n    if (!sessionData?.session) clearSharedCookie('gpaway_at');");

editSource('index.html', 'assets/liquid-glass-auth.js?v=20261210-logout-home', 'assets/liquid-glass-auth.js?v=20261211-login-feedback');
editSource('scripts/patch-index.js',
  '请完整滚动阅读以下全部《服务条款》与《隐私权政策》内容',
  '请阅读以下协议。15 秒后，在底部勾选同意，再点击「确认同意并继续」。');
editSource('assets/cloud-account-entry.js',
  '    await recordServerConsent();',
  "    window.__gpawaySetAuthBootLoading?.(true, '正在保存协议并登录');\n    await recordServerConsent();");
const patchIndex = 'scripts/patch-index.js';
const patchIndexText = readFileSync(patchIndex, 'utf8');
const complianceAsset = 'compliance-auth-patch.js?v=${ASSET_VER}';
if (!patchIndexText.includes(complianceAsset)) throw new Error('Expected compliance script URL');
writeFileSync(patchIndex, patchIndexText.replaceAll(complianceAsset, 'compliance-auth-patch.js?v=20261211-login-feedback'));

editSource('index.html', 'assets/liquid-glass-auth.js?v=20261211-login-feedback', 'assets/liquid-glass-auth.js?v=20261211-ms-redirect');
const accountSource = 'assets/cloud-account-entry.js';
const accountText = readFileSync(accountSource, 'utf8');
const settingsStart = accountText.indexOf("      const response = await fetch(new URL('/auth/v1/settings', config.url)", accountText.indexOf('    async socialLoginUrl(provider)'));
const oauthStart = accountText.indexOf('      const { data, error } = await client.auth.signInWithOAuth({', settingsStart);
if (settingsStart < 0 || oauthStart < 0) throw new Error('Social login flow not found');
const settingsCheck = accountText.slice(settingsStart, oauthStart);
writeFileSync(accountSource, accountText.slice(0, settingsStart)
  + "      if (provider !== 'azure') {\n" + settingsCheck.trimEnd().split('\n').map(line => '  ' + line).join('\n') + '\n      }\n'
  + accountText.slice(oauthStart));
editSource(accountSource,
  "        options: { scopes: 'email', redirectTo: redirect, skipBrowserRedirect: true }",
  "        options: { scopes: 'email', redirectTo: provider === 'azure' ? location.origin + '/' : redirect, skipBrowserRedirect: true,\n          ...(provider === 'azure' ? { queryParams: { prompt: 'select_account' } } : {}) }");
const patchIndexVersion = readFileSync(patchIndex, 'utf8');
const cloudAsset = 'cloud-account.js?v=${ASSET_VER}';
if (!patchIndexVersion.includes(cloudAsset)) throw new Error('Expected cloud account script URL');
writeFileSync(patchIndex, patchIndexVersion.replaceAll(cloudAsset, 'cloud-account.js?v=20261211-ms-redirect'));
editSource('index.html', 'assets/liquid-glass-auth.js?v=20261211-ms-redirect', 'assets/liquid-glass-auth.js?v=20261211-oauth-return-agreement');
editSource('scripts/patch-index.js',
  '请阅读以下协议。15 秒后，在底部勾选同意，再点击「确认同意并继续」。',
  '请阅读以下协议，然后在底部勾选同意并点击「确认同意并继续」。');
editSource('scripts/patch-index.js',
  "    var hasSbSession = false;",
  "    try { if (sessionStorage.getItem('gpaway.microsoft-oauth') && /[?&](?:code|error)=/.test(location.search)) hasOAuth = true; } catch (e) {}\n    var hasSbSession = false;");
writeFileSync(patchIndex, readFileSync(patchIndex, 'utf8').replaceAll('cloud-account.js?v=20261211-ms-redirect', 'cloud-account.js?v=20261211-oauth-return-agreement'));
editSource(accountSource, 'async function attach(user, session) {',
  'async function attach(user, session, consentBeforeRegistration = false, oauthProvider) {');
editSource(accountSource, '    if (!await window.__gpawayReadCloudAgreement()) {',
  '    if (!consentBeforeRegistration && !await window.__gpawayReadCloudAgreement()) {');
editSource(accountSource, '  await attach(data.user, data.session);\n}', `  try {
    await attach(data.user, data.session, false, 'google');
  } finally {
    sessionStorage.removeItem(pending2faKey);
  }
}`);
editSource(accountSource, '        sessionStorage.removeItem(microsoftRequestKey);\n        await attach(data.user, session);',
  "        await attach(data.user, session, false, 'microsoft');");
editSource(accountSource, "  if (googleCallback) {\n    window.__gpawaySetAuthBootLoading?.(true, '正在完成 Google 登录验证');\n  }",
  "  if (googleCallback || (sessionStorage.getItem(microsoftRequestKey) && /[?&](?:code|error)=/.test(location.search))) {\n    window.__gpawaySetAuthBootLoading?.(true, '正在完成登录验证');\n  }");
editSource('assets/liquid-glass-auth.js',
  "        if (mode === 'register') {\n          openEmailVerification('register');",
  "        if (mode === 'register') {\n          if (!await window.__gpawayReadCloudAgreement()) {\n            showError('未同意协议，已取消注册。');\n            return;\n          }\n          openEmailVerification('register');");
editSource('assets/liquid-glass-auth.js', '            await window.__gpawayCloud.finishEmailLogin();',
  "            await window.__gpawayCloud.finishEmailLogin(purpose === 'register');");
editSource(accountSource, '    async finishEmailLogin() {', '    async finishEmailLogin(consentBeforeRegistration = false) {');
editSource(accountSource, '      await attach(user);\n      pendingUser = undefined;',
  '      await attach(user, undefined, consentBeforeRegistration);\n      pendingUser = undefined;');

editSource(accountSource, `  if (data.session) syncSessionCookie(data.session);
  recordLoginEvent(data.user);
  if (callback.returnTo) {`, `  if (callback.returnTo) {
    if (data.session) syncSessionCookie(data.session);
    recordLoginEvent(data.user);`);
editSource(accountSource, "  try {\n    await attach(data.user, data.session, false, 'google');",
  "  sessionStorage.setItem(pending2faKey, '1');\n  try {\n    await attach(data.user, data.session, false, 'google');");
editSource(accountSource, '  if (activeSession) syncSessionCookie(activeSession);\n  else {',
  '  if (!activeSession) {');
editSource(accountSource, '    if (activeSession) syncSessionCookie(activeSession);\n  }\n\n  recordLoginEvent(user);',
  `  }
  if (!oauthProvider) {
    if (activeSession) syncSessionCookie(activeSession);
    recordLoginEvent(user);
  }`);
editSource(accountSource, '  if (suspended) {\n    redirectToSuspended();',
  '  if (suspended) {\n    if (oauthProvider && activeSession) syncSessionCookie(activeSession);\n    redirectToSuspended();');
editSource(accountSource, `      await client.auth.signOut({ scope: 'local' });
      clearSharedCookie('gpaway_at');
      window.__gpawayFinishTotpPanel?.();
      window.__gpawayRevealAuthPage?.();
      window.__gpawayShowAuthError?.('登录失败');`, `      const revokeGoogle = oauthProvider === 'google' && fetch('/api/google-exchange', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke' }),
        signal: AbortSignal.timeout(6500)
      }).then(response => response.ok).catch(() => false);
      clearSharedCookie('gpaway_at');
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
      window.__gpawayFinishTotpPanel?.();
      window.__gpawayRevealAuthPage?.();
      window.__gpawayShowAuthError?.('未同意协议，已取消登录。');
      if (revokeGoogle && !await revokeGoogle) {
        window.__gpawayShowAuthError?.('未同意协议，已取消登录。请在 Google 账号的第三方连接中移除 GPAway 授权。');
      }`);
editSource(accountSource, "  const keyId = 'cloud-' + user.id;",
  `  if (oauthProvider) {
    if (activeSession) syncSessionCookie(activeSession);
    recordLoginEvent(user);
  }
  const keyId = 'cloud-' + user.id;`);

const googleExchange = 'api/google-exchange.js';
editSource(googleExchange, 'const { applyCors }', 'const { applyCors, parseCookies }');
editSource(googleExchange, '  const clientId = process.env.GPAWAY_GOOGLE_WEB_CLIENT_ID;', `  response.setHeader('Cache-Control', 'no-store');
  if (request.body?.action === 'revoke') {
    const token = parseCookies(request.headers.cookie).gpaway_google_at;
    response.setHeader('Set-Cookie', 'gpaway_google_at=; Path=/; Domain=.gpaway.cn; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    if (!token) return response.status(409).end();
    try {
      const result = await fetch('https://oauth2.googleapis.com/revoke', {
        method: 'POST',
        body: new URLSearchParams({ token }),
        signal: AbortSignal.timeout(5000)
      });
      return response.status(result.ok ? 204 : 502).end();
    } catch {
      return response.status(502).end();
    }
  }

  const clientId = process.env.GPAWAY_GOOGLE_WEB_CLIENT_ID;`);
editSource(googleExchange, '    return response.json({ idToken });', `    else {
      response.setHeader('Set-Cookie', 'gpaway_google_at=; Path=/; Domain=.gpaway.cn; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    }
    return response.json({ idToken });`);
execFileSync(process.execPath, ['--check', googleExchange], { stdio: 'inherit' });

for (const path of [
  'scripts/patch-index.js',
  'assets/subpage-auth.js',
  'index.html',
  'terms.html',
  'api/_lib/email.js',
  'supabase/templates/gpaway-account-suspended.html'
]) {
  editSource(path, '是面向温州肯恩大学学生的独立', '是由温州肯恩大学学生构建、面向本校学生的独立');
}
editSource('terms.html', '是由独立开发者团队运营维护的个人学业规划辅助平台',
  '是由温州肯恩大学学生构建、由独立开发者团队运营维护的个人学业规划辅助平台');
for (const path of ['privacy.html', 'appeal.html', 'suspended.html']) {
  const source = readFileSync(path, 'utf8');
  writeFileSync(path, source.replace(/subpage-auth\.js\?v=[\w-]+/g, 'subpage-auth.js?v=20261211-student-built'));
}

// 清理经过静态检查确认无引用的前端局部变量。
editSource('assets/core-app.js', "    const plan = require('../data/plan')\nconst { parseRules } = require('./rules')",
  "const { parseRules } = require('./rules')");
for (const declaration of [
  "    const agreeStatus = document.getElementById('auth-agree-status');\n",
  "      const mobile = window.matchMedia('(max-width: 760px)').matches;\n",
  "    const kwExtBadge = document.getElementById('kw-ext-badge');\n",
  "    const cnExtBadge = document.getElementById('cn-ext-badge');\n",
  "    const mCoursesNav = document.getElementById('mobile-courses-nav');\n",
  "      const homeVisible = !document.getElementById('home-page')?.hidden;\n"
]) {
  editSource('assets/liquid-glass-auth.js', declaration, '');
}

// 固定使用开源字体组合，邮件客户端缺少指定字体时使用通用衬线体。
for (const path of ['api/admin.js', 'api/_lib/email.js', 'api/_lib/user-totp-email.js']) {
  editSource(path, "'Times New Roman', Times, 'Songti SC', SimSun, STSong, 'Noto Serif SC', serif",
    "'Tinos', 'Noto Serif SC', serif");
}
for (const path of [
  'supabase/templates/gpaway-account-suspended.html',
  'supabase/templates/gpaway-email-change.html',
  'supabase/templates/gpaway-login.html'
]) {
  editSource(path, "'Times New Roman',SimSun,'Songti SC',serif", "'Tinos','Noto Serif SC',serif");
}

editSource('assets/privacy-portal.css', '/assets/fonts/privacy-ui-zh.woff") format("woff")',
  '/assets/fonts/privacy-ui-zh.woff2") format("woff2")');
const privacyPage = readFileSync('privacy.html', 'utf8');
writeFileSync('privacy.html', privacyPage.replace(/privacy-portal\.css(?:\?v=[^"]+)?/g,
  'privacy-portal.css?v=20261211-ofl'));

editSource('api/admin.js', `    // Legacy auth methods are permanently disabled — TOTP only for login
    if (request.method === 'POST' && ['login', 'login-code', 'reset-password', 'register'].includes(action)) {
      return response.status(403).json({ error: '其他登录方式已全部停用，请使用动态验证码登录。' });
    }

`, '');

// 针对具名业务函数记录职责，便于维护导出、管理鉴权与通知链路。
const maintenanceComments = {
  'api/admin.js': {
    getAdminTotpEntries: '统一读取新旧格式的管理员动态验证器配置。',
    isPrivateIp: '识别内网与保留地址，避免向地理位置服务发送这些地址。',
    resolveIpLocation: '查询公网地址的地理位置，并在查询失败时回退。',
    parseUserAgent: '从用户代理字符串整理日志展示所需的设备和浏览器。',
    getResendInboxKey: '读取管理员收件箱使用的 Resend 凭据。',
    escapeHtml: '转义邮件 HTML 中具有特殊含义的字符。',
    extractEmailAddress: '从邮件地址字段提取实际地址。',
    detectTargetMailbox: '识别接收邮件的 GPAway 邮箱。',
    renderInboxReplyHtml: '将管理员回复以邮件 HTML 格式呈现。',
    fetchResendReceivedList: '从 Resend 分页读取收到的邮件。',
    formatProviderLabel: '将身份提供方转换成后台显示名称。',
    formatLogProvider: '为登录日志整理身份提供方标签。',
    formatSuspensionReasonLabel: '将账号暂停原因转成可读说明。',
    listAllAuthUsers: '逐页读取 Supabase Auth 用户，供后台列表使用。',
    verifyAdminEmailCode: '核对并消耗添加管理员验证器的邮箱验证码。',
    getPrimaryAdmin: '读取最早创建的管理员记录作为主管理员。',
    adminHandler: '处理管理员登录和鉴权后的账号、申诉、邮件与导出操作。'
  },
  'api/export-data.js': {
    approvalStatus: '读取导出审核状态，并兼容缺少独立审核字段的旧记录。',
    downloadStatus: '将文件生成状态与管理员审核状态合成为用户可见的下载状态。'
  },
  'api/_lib/email.js': {
    getAppealTokenSecret: '读取为申诉和导出令牌签名的服务端密钥。',
    signAppealToken: '签发绑定申诉记录和有效期的令牌。',
    verifyAppealToken: '校验申诉令牌的完整性和有效期。',
    signExportToken: '签发绑定导出记录和有效期的令牌。',
    verifyExportToken: '校验下载令牌的完整性和有效期。',
    escapeHtml: '转义插入邮件模板的文本。',
    wrapEmailLayout: '为事务通知包裹统一的品牌样式和页脚。',
    renderMajorChangeCodeEmail: '生成专业变更验证码通知。',
    renderDeleteAccountCodeEmail: '生成删除账号验证码通知。',
    renderAdminAuthorizeCodeEmail: '生成管理员验证器授权验证码通知。',
    renderTemplateString: '使用提供的变量渲染邮件模板。',
    resolveTemplate: '查找并选择本次事务邮件的模板。',
    sendAutomatedEmail: '发送事务邮件并记录事件，供重复发送检查。',
    sendRawTransactionalEmail: '向 Resend 提交已渲染的事务邮件。'
  },
  'api/account-login-log.js': {
    parseUserAgent: '识别登录日志的设备、操作系统及浏览器类型。',
    accountLoginLog: '返回当前账号有权访问的登录历史。'
  },
  'assets/glisse-ui.jsx': {
    readIcon: '读取原始控件的图标供增强组件复用。',
    SyncedControl: '同步 React 控件与页面原有按钮的状态和操作。',
    enhance: '在匹配的节点挂载增强控件。',
    enhanceProgress: '增强页面上的进度展示。'
  }
};
for (const [path, entries] of Object.entries(maintenanceComments)) {
  let source = readFileSync(path, 'utf8');
  for (const [name, description] of Object.entries(entries)) {
    const declaration = new RegExp('^([ \\t]*(?:module\\.exports = )?(?:async )?function ' + name + '\\()', 'm');
    source = source.replace(declaration, (_, line) => (line.match(/^[ \t]*/)?.[0] || '') + '/** ' + description + ' */\n' + line);
  }
  writeFileSync(path, source);
}

// 只允许正式域名及当前部署自己的 Vercel 域名进行带凭据的跨域请求。
editSource('api/_lib/supabase.js', `    if (ALLOWED_HOSTS.has(parsed.hostname)) return true;
    if (parsed.hostname.endsWith('.vercel.app') && parsed.hostname.includes('gpaway')) return true;
    return false;`, `    if (parsed.origin !== origin || parsed.protocol !== 'https:') return false;
    if (ALLOWED_HOSTS.has(parsed.host)) return true;
    return [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].includes(parsed.host);`);
editSource('api/_lib/supabase.js', `  const origin = request.headers.origin;
  if (origin && isAllowedOrigin(origin)) {`, `  const origin = request.headers.origin;
  response.setHeader('Vary', 'Origin');
  if (isAllowedOrigin(origin)) {`);
editSource('api/_lib/supabase.js', "    response.setHeader('Vary', 'Origin');\n", '');
editSource('api/_lib/totp.js', "createCipheriv('aes-256-gcm', key, iv)",
  "createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 })");
editSource('api/_lib/totp.js', "createDecipheriv('aes-256-gcm', key, iv)",
  "createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 })");

const draftClauses = {
  "terms-acceptance": "<p><strong>协议当事人与适用范围。</strong>本条款适用于由温州肯恩大学学生构建并由 GPAway 独立运营团队提供的 GPAway 网站、学业规划功能及配套账户服务。服务面向本校学生。学校与美国肯恩大学均未运营、授权或为本项目背书。涉及个人信息的处理规则及自助操作分别见<a href=\"https://gpaway.cn/legal/privacy\">《隐私权政策》</a>与<a href=\"https://privacy.gpaway.cn/\">《隐私门户说明》</a>。</p>\n<p><strong>阅读与确认。</strong>公开协议可在登录前阅览。邮箱新用户按注册页面提示确认协议。Google 或 Microsoft 用户先在身份提供方完成验证，返回 GPAway 后，如首次使用或需要重新确认现行版本，须在 GPAway 弹窗中主动确认后才可完成本次登录。第三方授权同意与 GPAway 协议确认是两个独立动作。拒绝或关闭弹窗会取消本次 GPAway 登录。第三方验证阶段可能已生成用于认证的身份记录，后续处理见隐私政策。</p>\n",
  "terms-scope": "<p>GPAway 提供个人课程与成绩记录、GPA 测算、学分统计、专业及辅修规划、离线保存、可选云同步和账户管理。当前学业规划功能免费。将来若引入收费功能，将另行说明价格、计费和取消条件，并在收费前取得必要确认。</p>\n<p>所有测算结果取决于用户填写的信息、所选培养方案、成绩换算规则及目录版本。课程与学分规则可能按入学年级和学校政策变化。请以注册办、院系及学校系统确认的正式记录为准，尤其是在选课、转专业、毕业审核和申请奖学金前。平台内的更改仅作用于 GPAway，不会代替学校的申请或审批，也不会写入学校教务系统。</p>\n",
  "terms-account": "<p>目前支持邮箱登录及 Google、Microsoft 个人账号登录。邮箱账户可按页面提示使用密码或一次性验证码。Microsoft 工作或学校账号不在当前支持范围内。预留的登录按钮所对应的功能以页面实际可用状态为准。</p>\n<p>请仅登录有权使用的账号，妥善保管密码、邮箱、验证器、恢复方式和已登录设备。GPAway 不会要求您通过邮件发送密码、一次性验证码或动态验证器密钥。共享设备使用后请退出并按需清除浏览器站点数据。发现异常登录、误授权或设备丢失，可通过隐私门户查看登录日志，并联系 <a href=\"mailto:support@gpaway.cn\">support@gpaway.cn</a>。</p>\n<p>如已开启动态验证，系统按页面提示核验动态验证码或可用的备用验证方式。删除账号等敏感操作可能还需要独立的邮箱验证。退出当前会话、取消第三方授权、删除 GPAway 账号和删除身份提供方账号，分别有不同结果。</p>\n",
  "terms-major-change": "<p>平台内的专业更换会改变规划使用的培养方案。为防止盗号和滥用，更换须经过注册邮箱的一次性验证码验证，并由服务器判断频率。滚动 30 天内第 3 次经验证的请求可能触发自动暂停及后续核查。离线编辑、选课调整和 GPA 模拟本身不等于提交正式的专业更换请求。</p>\n<p>若受到暂停，可通过账户页面查看可提供的原因并申请人工复核。GPAway 的自动保护不会改变学校的正式专业信息，也不会自动删除已有的 GPAway 学业数据。若急需取回数据，可使用隐私门户。</p>\n",
  "terms-aup": "<ul><li>使用您自己有权访问的账号和数据，并遵守适用的法律及第三方服务规则。</li><li>禁止盗用身份、收集他人凭据或个人数据、绕过身份验证、批量尝试验证码、操控审核记录或访问他人私有导出。</li><li>禁止向服务发送恶意代码、垃圾内容，或以明显超过正常使用的方式占用资源、干扰服务及其他用户。</li><li>请勿冒用学校、GPAway 或他人的名义，或将个人规划结果作为学校签发的证明传播。</li><li>如发现安全问题，请通过 <a href=\"mailto:support@gpaway.cn\">support@gpaway.cn</a> 报告并避免接触他人数据或干扰实际服务。</li></ul>\n",
  "terms-ip": "<p>GPAway 的软件、原创界面和文档由对应权利人享有权利。开源组件、字体和第三方材料适用各自许可。学校名称、课程编号及学校公布的资料归各权利人所有，引用用于解释服务对象与规划规则。</p>\n<p>您保有对自己提交内容依法享有的权利。为保存、同步、显示、导出、排查故障和答复您的请求，您允许 GPAway 在提供相关功能所必要的范围内处理这些内容。该许可不包含将个人学业数据用于广告、经纪或公开发布。请仅上传您有权处理的资料，避免附上他人的成绩、账号凭据或不必要的身份文件。</p>\n",
  "terms-enforcement": "<p>发现登录异常、专业更换频率触发规则、疑似安全事件或严重违反使用规则时，可按风险采取再次核验、临时限制、暂停或在法律允许范围内终止访问。系统或人工判断可能出错。我们会在安全与法律允许的范围内说明原因和复核渠道。</p>\n<p>您可从暂停页面提交申诉，或联系 <a href=\"mailto:support@gpaway.cn\">support@gpaway.cn</a>。提交时说明操作背景和希望纠正的问题，无须提交密码或验证码。团队根据必要的账户活动和说明人工复核，并提供处理结果。复杂情况可能需要补充信息或延长处理。紧急安全或法律要求下，部分风险细节可能无法公开。</p>\n<p>暂停期间，您仍可查阅公开协议及在完成必要身份核验后申请导出或删除。依法需要向有权机构提供信息时，仅在所需范围内处理，并依适用要求告知或留存。</p>\n",
  "terms-privacy-ref": "<p>在<a href=\"https://privacy.gpaway.cn/\">隐私门户</a>可提交导出请求、查看历史状态、查阅近期登录记录及永久删除账号。导出文件生成与管理员审核是不同步骤。获批且仍在有效期内才可以下载，详细规则见门户说明。</p>\n<p>删除账号前请自行保存需要的数据。终止云端账号不自动清除设备上的浏览器存储、已下载的文件或第三方平台账户及授权。安全日志、事务邮件和必要证明可能按隐私政策继续有限保存。</p>\n",
  "terms-third-party": "<p>服务依赖 Supabase、Vercel、Resend、Google 和 Microsoft 等第三方。可选登录和外部网站各有自己的协议与隐私规则，请核对授权界面和请求来源。外部学校资料、第三方服务或其登录状态可能变化，GPAway 会在能力范围内处理受影响功能。数据接收方及用途详见<a href=\"https://gpaway.cn/legal/privacy\">《隐私权政策》</a>。</p>\n",
  "terms-disclaimer": "<p>GPAway 按可用状态提供个人规划工具。我们会合理维护公式、数据来源和安全措施，仍可能出现数据过时、同步冲突、估算误差或临时中断。账户恢复、数据导出、隐私权利及依法应当提供的服务按适用法律处理。</p>\n<p>任何责任限制仅在适用法律允许的范围内适用。法定消费者权利、个人信息保护责任，以及故意或重大过失造成依法不能免除的损失等，不因本条款排除或限制。</p>\n",
  "terms-indemnity": "<p>任何一方因违反法律或本条款给对方造成损失的，按适用法律承担相应责任。遇到超出合理控制的中断，例如自然灾害或重大基础设施故障，将根据实际影响采取合理的通知与减损措施。法定责任仍按适用法律确定。</p>\n",
  "terms-termination": "<p>条款自您有效确认后适用。您可停止使用，或经身份核验申请删除账号。需要对服务、数据处理或用户权利作重大调整时，我们会以页面提示、站内通知或邮件等适当方式告知，并在适用法律要求时重新取得您的确认。继续浏览公开页面不会代替需要主动完成的确认。</p>\n<p>本条款适用中华人民共和国法律，并保留依法适用的强制性权利。出现争议可先协商，也可依法向有管辖权的人民法院提起诉讼。个别条款不可执行时，其余条款在可独立适用的范围内继续有效。</p>\n<p>技术支持、安全报告及申诉请联系 <a href=\"mailto:support@gpaway.cn\">support@gpaway.cn</a>。个人信息相关事项请联系 <a href=\"mailto:privacy@gpaway.cn\">privacy@gpaway.cn</a>。</p>\n",
  "privacy-inventory": "<p>本政策说明 GPAway 独立运营团队在网站、账户系统、规划工具、隐私门户及事务支持中怎样处理个人信息。GPAway 由温州肯恩大学学生构建，面向本校学生。隐私联系为 <a href=\"mailto:privacy@gpaway.cn\">privacy@gpaway.cn</a>。</p>\n<div class=\"terms-table-wrap\"><table><thead><tr><th scope=\"col\">数据类别</th><th scope=\"col\">来源和用途</th><th scope=\"col\">提供条件</th></tr></thead><tbody>\n<tr><td>账户 ID、邮箱、登录方式、身份提供方标识及验证状态</td><td>由您提交、由认证服务生成或由您选用的第三方提供。用于注册、会话管理、账号找回及安全通知。</td><td>云端账户功能所需。可选择页面提供的身份验证方式。</td></tr>\n<tr><td>注册、登录、邮箱验证码与动态验证信息</td><td>认证流程生成，可能包含校验凭据、发送或失败次数、验证器名称、绑定时间和加密保存的动态验证密钥。用于安全核验和限制滥用。</td><td>按所用登录方式或所开启的安全功能处理。敏感操作可能必须另行验证。</td></tr>\n<tr><td>课程、成绩、学分、GPA 规则、专业与辅修规划、资料设置</td><td>来自手动填写、主动导入、设置操作和计算结果。用于个人规划、显示、恢复及云同步。</td><td>由您按需提供。启用云账户同步时，相关数据会传至服务器。</td></tr>\n<tr><td>IP、登录时间、登录方式、浏览器与设备、IP 所在城市</td><td>来自正常网络请求、登录事件和 IP 推算。用于识别异常登录、向本人展示记录，以及安全排查。城市是推算值，代理、漫游或运营商出口均可能使其失准。</td><td>与访问及安全功能相关。登录日志不依赖设备 GPS 定位。</td></tr>\n<tr><td>协议确认、风控、暂停、申诉及人工处理记录</td><td>来自确认动作、规则触发、客服沟通及处理操作。用于记录适用版本、调查异常及处理争议。</td><td>根据使用和请求产生，可按需提供补充说明。</td></tr>\n<tr><td>邮件、导出、下载与删除记录</td><td>含邮箱、问题说明、必要的附件、申请状态、生成或处理时间及通知结果。用于办理您的请求及履行必要的审计义务。</td><td>提交相应请求时处理。请省略密码、验证码、身份凭证和与事务无关的信息。</td></tr>\n</tbody></table></div>\n<p>处理依据依事项和适用法律确定，例如为订立或履行您请求的服务所必需、遵守法定义务，或依据您的有效同意。在依法需要单独同意的事项中会另行请求同意。拒绝提供必要信息可能影响对应功能。GPAway 不要求学校教务密码、学校会话 Cookie 或支付卡号来提供规划服务。</p>\n",
  "privacy-google": "<p><strong>Google 登录。</strong>您选择 Google 登录时，GPAway 请求基础 OpenID 与邮箱权限，用于确认第三方账号标识和邮箱。登录流程未请求读取 Gmail 邮件、云盘文档或其他学校资料。服务通过授权码兑换身份信息，并可能通过短期 HttpOnly Cookie 保有 Google 访问令牌，以在拒绝协议或删除时按条件尝试撤权。不会以撤回成功作保证。您可在 <a href=\"https://myaccount.google.com/connections\">Google 第三方连接</a>核对或移除授权。</p>\n<p>Google 用户数据依 <a href=\"https://developers.google.com/terms/api-services-user-data-policy\">Google API Services User Data Policy</a>所适用的要求处理，用于用户可见的登录和必要的安全维护。我们不会将这类数据出售或用于定向广告，也不据此训练通用模型。</p>\n<p><strong>Microsoft 登录。</strong>当前支持 Microsoft 个人账号。该认证流程可返回账号标识、邮箱及认证所需会话信息。GPAway 使用这些信息完成登录验证，不请求访问 Outlook 邮件、OneDrive 文件或组织目录。取消 GPAway 登录会结束本次 GPAway 会话。需解除 Microsoft 端的既有授权时，可通过 <a href=\"https://account.live.com/consent/Manage\">Microsoft 授权管理</a>处理。</p>\n<p><strong>登录后确认。</strong>第三方验证先于 GPAway 协议确认。验证阶段可能在身份认证系统中形成关联身份记录。若拒绝协议，本次会话退出，您不会通过本次流程进入学业规划。撤回第三方授权不自动删除 GPAway 已保存的数据。可另行联系隐私邮箱或在门户申请删除。</p>\n",
  "privacy-academic": "<p>课程和成绩是您的个人学业记录。手动填写、导入及测算用于个人规划。云端功能按经过认证的账号保存及同步，日常访问受权限控制。必要的安全核查、维护及处理您的隐私请求，可能由获授权人员在所需范围内进行。</p>\n<p>浏览器可能保留本地计划、缓存或恢复副本。更换设备和清除浏览器数据前，请按需要先导出。注销云端账号后，还可自行删除本地缓存、备份及已下载文件。</p>\n",
  "privacy-third-party": "<div class=\"terms-table-wrap\"><table><thead><tr><th scope=\"col\">服务及用途</th><th scope=\"col\">涉及的数据</th></tr></thead><tbody>\n<tr><td><a href=\"https://supabase.com/privacy\">Supabase</a>，认证、数据库及私有文件存储</td><td>账号与会话信息、同步的规划记录、安全和隐私请求记录、导出文件。</td></tr>\n<tr><td><a href=\"https://vercel.com/legal/privacy-policy\">Vercel</a>，网站与 API 托管</td><td>访问 IP、请求及技术日志。处理账户相关 API 时还会处理完成请求所必需的内容。</td></tr>\n<tr><td><a href=\"https://resend.com/legal/privacy-policy\">Resend</a>，验证码、事务通知和支持邮件</td><td>邮件地址、内容、发送及投递状态，以及在相关支持流程中发送的材料。</td></tr>\n<tr><td><a href=\"https://policies.google.com/privacy\">Google</a>、<a href=\"https://privacy.microsoft.com/privacystatement\">Microsoft</a>，您选择使用的外部登录</td><td>认证请求、授权回调及基础身份信息。各提供方在自身服务上的处理按其规则进行。</td></tr>\n<tr><td><a href=\"https://ip-api.com/docs/legal\">IP 地理信息服务</a>，可用时辅助识别登录 IP 的地区</td><td>网络 IP 及查询所需信息，返回国家、地区和城市估算。</td></tr>\n<tr><td>字体资源服务</td><td>访问外部样式表或字体资源时，提供方可收到常规网络请求信息，例如 IP 和浏览器标识。课程与成绩无需随字体请求发送。</td></tr>\n</tbody></table></div>\n<p>供应商处理范围以所需服务为限。我们不会出售个人信息或将学业记录提供给广告经纪商。依法必须披露或必须处理严重安全事件时，按适用规则限制披露对象、目的和范围。</p>\n",
  "privacy-cookies": "<p>GPAway 使用必要的 Cookie、浏览器本地存储和会话存储。站点共享会话标记用于主站与子页面识别有效登录。第三方认证流程的短期校验状态用于核对回调。浏览器本地存储可保存登录状态、界面偏好、离线规划及同步状态，具体保留取决于会话管理、设备和浏览器设置。</p>\n<div class=\"terms-table-wrap\"><table><thead><tr><th scope=\"col\">名称或类别</th><th scope=\"col\">用途与生命周期</th></tr></thead><tbody><tr><td><code>gpaway_at</code></td><td>在主站与相关子域间识别登录状态。退出时尝试清除，访问令牌自身也受有效期限制。</td></tr><tr><td><code>gpaway_oauth_req</code>、浏览器会话中的认证请求状态</td><td>用于关联第三方跳转与回调。流程完成、取消或超时后失去用途。</td></tr><tr><td><code>gpaway_google_at</code></td><td>短期存放可用于向 Google 发起撤权的凭据，由服务端设置并在相关流程中清除。</td></tr><tr><td>账户会话与本地规划缓存</td><td>用于在同一浏览器延续会话、恢复离线修改及记录偏好。浏览器本地记录可由用户清理。</td></tr></tbody></table></div>\n<p>当前核对的实现中未发现广告像素和用于定向营销的追踪组件。禁用必要存储可能使登录、同步或接口校验失效。您可退出并通过浏览器清理站点数据。清理浏览器数据不会删除云端账户。</p>\n",
  "privacy-transfer": "<p>提供认证、托管、邮件、外部登录及安全服务时，数据可能由您所在地区以外的服务商基础设施处理。已核实当前 Supabase 生产数据库项目位于日本东京区域（ap-northeast-1）。网站边缘网络、邮件投递、第三方身份验证和备份涉及的地区可能与数据库不同。各服务商处理地点及本项目适用的跨境安排应以经核实的实际配置为准。</p>\n<p>对于适用中国《个人信息保护法》的个人信息出境处理，将按适用要求说明境外接收方及其联系方式、处理目的和方式、数据类别、权利行使方式，并在依法需要时履行相应程序及取得单独同意。一般账号协议确认不替代法律要求的单独同意。</p>\n<p>当前实现使用 HTTPS 站点访问、身份校验、私有导出存储、短效签名下载以及对动态验证密钥加密保存。不同数据类型采用各自控制。发生依法须通知的个人信息安全事件时，将按适用规定采取处置、报告及通知措施。</p>\n",
  "privacy-retention": "<ul><li><strong>账户与云端规划。</strong>在您使用账户期间，为提供服务按需保存。完成删除后，账户和相关云端业务数据按删除流程处理。法定保存、正在进行的安全调查或争议所必要的记录，在用途和期限上受限。</li>\n<li><strong>导出文件。</strong>下载期限为文件生成后的 7 天。管理员批准是下载前提。签名链接最长 15 分钟且不超过文件剩余有效期。到期无法通过门户下载。下载失效时间与底层文件物理清理时间是两件事。</li>\n<li><strong>登录与安全。</strong>门户展示最近 7 天的普通登录日志。该展示窗口不代表后台同步删除所有日志。涉嫌敏感操作的安全记录可为调查、申诉和法定要求保留 30 天或更长，并按用途和必要性复核。</li>\n<li><strong>验证码、申诉、邮件、协议和审计。</strong>验证码按发送页面及相应流程限制有效期。申诉及权利处理材料在办理、核验结果和处理争议所需期间保存。必要的协议确认、审计和备份记录按适用要求及维护需要处理。</li></ul>\n",
  "privacy-rights": "<p>您可按适用法律请求查阅、复制、更正、补充、删除、限制或拒绝处理、撤回同意，或了解个人信息处理规则和自动化决定并申请人工复核。可先到<a href=\"https://privacy.gpaway.cn/\">隐私门户</a>查看可用功能，或发送邮件至 <a href=\"mailto:privacy@gpaway.cn\">privacy@gpaway.cn</a>。为保护账号，我们可能要求以与请求风险相称的方式验证身份。</p>\n<p>撤回同意后的处理按适用法律执行，撤回通常不影响撤回前已经合法进行的处理。需要依不同法律依据保存的记录另按相应依据处理。如您认为处理不当，也可依法向有权主管部门投诉或寻求救济。</p>\n<p>本服务面向高校学生，未满 14 周岁者请勿注册。监护人如发现未满 14 周岁的儿童提交个人信息，可联系隐私邮箱申请核查及处理。其他未成年人使用服务及个人信息处理，适用相应监护和法定规则。</p>\n<p>重要变更会通过适当渠道说明影响范围，并在依法需要时重新取得确认。可从<a href=\"https://gpaway.cn/legal/privacy\">协议中心</a>查阅现行版本。</p>\n",
  "portal-scope": "<p>隐私门户由 GPAway 独立运营团队维护，供已有账号的用户管理个人数据。公开说明可直接读取。办理事务须完成验证。账号暂停通常不影响根据流程提出数据请求。若无法访问注册邮箱、原登录方式或验证器，请联系 <a href=\"mailto:privacy@gpaway.cn\">privacy@gpaway.cn</a>。</p>\n<p>本说明补充<a href=\"https://gpaway.cn/legal/terms\">《服务条款》</a>及<a href=\"https://gpaway.cn/legal/privacy\">《隐私权政策》</a>，着重说明页面入口、状态和办理流程。适用法律所赋予的权利仍可通过其他合法渠道行使。</p>\n",
  "portal-requests": "<ol><li><strong>提交导出。</strong>登录门户后选择「导出数据」。根据当时的账号和云端记录生成结构化 JSON。内容可能涵盖账号基础信息、课程、成绩、GPA 规则、专业辅修及相关请求记录。本地独有记录需另行从设备保存。</li>\n<li><strong>查看审核。</strong>在「历史记录」展开对应记录查看状态。生成完成后仍须管理员批准，待审核或未批准时无法签发下载链接。获批且文件未过期后才出现安全下载入口。</li>\n<li><strong>查看登录日志。</strong>「账号日志」展示可用的时间、方式、设备、浏览器、IP 与推算城市。普通日志页面仅展示最近 7 天。怀疑账号异常时请及时联系支持。</li>\n<li><strong>删除账号。</strong>在「删除账号」发送并输入注册邮箱的 6 位验证码，阅读不可撤销说明后确认。删除会结束 GPAway 云端账号与相关服务，通常无法恢复，请先导出需要的数据。</li></ol>\n",
  "portal-verification": "<p>门户使用 GPAway 的认证体系。可按页面选择与既有账号对应的邮箱、Google 或 Microsoft 个人账号方式登录。第三方登录可能要求返回 GPAway 后确认协议。若开启动态验证，按提示进行额外核验。删除账号须完成指定的邮件验证码确认，即使当前已登录。</p>\n<p>我们仅请您提供核验所必要的资料。不要通过邮件发送密码、验证码、动态验证器密钥、签名下载链接或完整身份凭证。请在可信设备独立完成申请，操作结束后退出门户。</p>\n",
  "portal-retention": "<p><strong>下载期限。</strong>导出文件从生成起可用 7 天，批准后在剩余有效期内签发下载链接。单个链接最长 15 分钟，也不会超过文件的剩余有效期。请勿转发下载链接，链接失效后可在文件有效期内重新申请或签发。</p>\n<p><strong>账号删除后的处理。</strong>门户会尝试清理有关的云端记录与导出文件，并结束会话。为办理请求、履行法定义务、调查安全事件或解决争议，部分必要记录可能仍须有限保存。退出或删除云端账号后，请自行清除浏览器本地记录、下载文件与备份。</p>\n<p><strong>第三方撤权。</strong>如相关 Google 短期凭据仍可用，GPAway 可尝试发起撤权，也可到 <a href=\"https://myaccount.google.com/connections\">Google 第三方连接</a>确认。Microsoft 个人账号的授权可到 <a href=\"https://account.live.com/consent/Manage\">Microsoft 授权管理</a>移除。第三方授权和 GPAway 数据是分别管理的事项。</p>\n<p><strong>安全日志。</strong>日志页面的 7 天展示期限与后台安全留存不同。涉嫌敏感操作的安全日志可为审核、申诉或争议需要保留 30 天或更长，具体见<a href=\"https://gpaway.cn/legal/privacy\">《隐私权政策》</a>。</p>\n",
  "portal-contact": "<p>遇到导出期限、审核状态、删除失败、登录日志异议，或希望行使门户以外的查阅、更正、删除或解释等权利，请联系 <a href=\"mailto:privacy@gpaway.cn\">privacy@gpaway.cn</a>。可注明所用登录方式、相关请求编号及问题发生时间。技术支持和账号申诉请联系 <a href=\"mailto:support@gpaway.cn\">support@gpaway.cn</a>。</p>\n<p>我们将按适用法律的期限处理，并根据事项复杂程度说明需要的步骤。若无法提供有关数据，应在适用规则允许的范围内说明原因和可行的后续渠道。</p>\n"
};

// 在构建协议中心和登录弹窗前应用经核对的文案。
for (const [path, prefix] of [['terms.html', /^(terms|privacy)-/], ['privacy.html', /^portal-/]]) {
  let html = readFileSync(path, 'utf8');
  for (const [id, content] of Object.entries(draftClauses)) {
    if (!prefix.test(id)) continue;
    const section = new RegExp('(<section id="' + id + '"[^>]*>\\s*<h2>[^<]*</h2>)[\\s\\S]*?(</section>)');
    if (!section.test(html)) throw new Error('找不到协议章节 ' + id);
    html = html.replace(section, (_, heading, end) => heading + '\n' + content.trim() + '\n' + end);
  }
  html = html
    .replaceAll('Google 登录数据声明（Google API Services User Data Policy）', '第三方登录、授权和撤回')
    .replaceAll('处理时限、留存规则与 Google 授权撤销', '下载时限、数据留存与第三方撤权')
    .replaceAll('零广告追踪说明', '浏览器存储说明')
    .replace(/<p class="terms-doc-meta">[^<]*<\/p>/g, '<p class="terms-doc-meta">生效及最后更新：2026年12月11日</p>');
  writeFileSync(path, html);
}

// 正式版本与新同意记录使用同一协议版本，更新脚本缓存键。
editSource(accountSource, "const agreementVersion = 'v2.0';\nconst privacyVersion = 'v2.0';",
  "const agreementVersion = 'v2.1';\nconst privacyVersion = 'v2.1';");
editSource('api/cloud-config.js', "agreementVersion: 'v2.0',\n    privacyVersion: 'v2.0'",
  "agreementVersion: 'v2.1',\n    privacyVersion: 'v2.1'");
writeFileSync(patchIndex, readFileSync(patchIndex, 'utf8').replaceAll(
  'cloud-account.js?v=20261211-oauth-return-agreement', 'cloud-account.js?v=20261211-legal-v21'
));

// 协议正文以蓝色标识链接，深色门户使用更亮的蓝色。
for (const [path, selector, color, hover] of [
  ['assets/public-terms.css', '.terms-article a[href]', '#1756a6', '#123d79'],
  ['assets/privacy-portal.css', '.privacy-portal #view-policy .terms-article a[href]', '#8ab7ff', '#b3d2ff'],
  ['assets/compliance-overrides.css', '#agreement-dialog .agreement-full-doc a[href]', '#1756a6', '#123d79']
]) {
  const source = readFileSync(path, 'utf8');
  writeFileSync(path, source + '\n' + selector + ' { color: ' + color + '; text-decoration: none; }\n'
    + selector + ':hover { color: ' + hover + '; text-decoration: none; }\n');
}
for (const path of ['terms.html', 'privacy.html']) {
  const source = readFileSync(path, 'utf8');
  writeFileSync(path, source.replace(/(public-terms|privacy-portal)\.css\?v=[^"]+/g, '$1.css?v=20261211-legal-links'));
}
const htmlBuild = readFileSync(patchIndex, 'utf8');
writeFileSync(patchIndex, htmlBuild.replaceAll('compliance-overrides.css?v=${ASSET_VER}', 'compliance-overrides.css?v=20261211-legal-links'));

// 将协议表格统一为同一份标记，以便独立页面和弹窗共用列宽和窄屏布局。
const legalTableSource = readFileSync('terms.html', 'utf8');
const legalTables = legalTableSource.replace(/<div class="terms-table-wrap"><table>([\s\S]*?)<\/table><\/div>/g, (_, contents) => {
  const labels = Array.from(contents.matchAll(/<th scope="col">([^<]+)<\/th>/g), match => match[1]);
  const table = contents.replace(/<tr>([\s\S]*?)<\/tr>/g, (_, cells) => {
    let index = 0;
    return '<tr role="row">' + cells.replaceAll('<td>', () => '<td role="cell" data-label="' + labels[index++] + '">')
      .replaceAll('<th scope="col">', '<th role="columnheader" scope="col">') + '</tr>';
  });
  return '<div class="terms-table-wrap" data-columns="' + labels.length + '"><table class="terms-table" role="table">' + table + '</table></div>';
});
writeFileSync('terms.html', legalTables);

const legalTableCss = `
.terms-table-wrap {
  container: legal-table / inline-size;
  margin: 1rem 0 1.35rem;
  max-inline-size: 100%;
  overflow: hidden;
  border: 1px solid rgba(35, 44, 60, .15);
  border-radius: 14px;
  background: rgba(255, 255, 255, .5);
}
.terms-table-wrap > .terms-table {
  width: 100%;
  min-width: 0;
  margin: 0;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  font-size: .94rem;
}
.terms-table-wrap > .terms-table :is(th, td) {
  padding: 13px 16px;
  text-align: start;
  vertical-align: top;
  line-height: 1.62;
  overflow-wrap: anywhere;
  border: 0;
}
.terms-table-wrap > .terms-table thead th {
  background: rgba(29, 52, 82, .07);
  border-bottom: 1px solid rgba(35, 44, 60, .17);
  color: #222a36;
  font-weight: 700;
}
.terms-table-wrap > .terms-table tbody tr + tr > td {
  border-top: 1px solid rgba(35, 44, 60, .12);
}
.terms-table-wrap > .terms-table tbody td:first-child {
  color: #252d39;
  font-weight: 700;
}
.terms-table-wrap > .terms-table th:first-child:nth-last-child(2) { width: 34%; }
.terms-table-wrap > .terms-table th:first-child:nth-last-child(3) { width: 26%; }
.terms-table-wrap > .terms-table th:first-child:nth-last-child(3) + th { width: 46%; }
.terms-table-wrap > .terms-table th:first-child:nth-last-child(4) { width: 18%; }
.terms-table-wrap > .terms-table th:first-child:nth-last-child(4) + th { width: 32%; }
@container legal-table (min-width: 591px) {
  .terms-table-wrap > .terms-table tr > :is(th, td) + :is(th, td) {
    border-inline-start: 1px solid rgba(35, 44, 60, .15);
  }
}

@container legal-table (max-width: 590px) {
  .terms-table-wrap > .terms-table { display: block; }
  .terms-table-wrap > .terms-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .terms-table-wrap > .terms-table tbody { display: block; }
  .terms-table-wrap > .terms-table tbody tr { display: grid; }
  .terms-table-wrap > .terms-table tbody td,
  .terms-table-wrap > .terms-table tbody tr + tr > td {
    padding: 6px 14px;
    border: 0;
  }
  .terms-table-wrap > .terms-table tbody tr + tr {
    border-top: 1px solid rgba(35, 44, 60, .17);
  }
  .terms-table-wrap > .terms-table tbody td:first-child {
    padding-block: 11px;
    background: rgba(29, 52, 82, .07);
  }
  .terms-table-wrap > .terms-table tbody td:nth-child(2) { padding-top: 10px; }
  .terms-table-wrap > .terms-table tbody td:last-child { padding-bottom: 13px; }
  .terms-table-wrap > .terms-table tbody td:not(:first-child)::before {
    content: attr(data-label);
    display: block;
    margin-bottom: 3px;
    color: #364961;
    font-size: .83rem;
    font-weight: 700;
  }
}
`;
for (const path of ['assets/public-terms.css', 'assets/compliance-overrides.css']) {
  writeFileSync(path, readFileSync(path, 'utf8') + legalTableCss);
}
for (const path of ['terms.html', 'privacy.html', patchIndex]) {
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll('20261211-legal-links', '20261211-legal-tables'));
}

// 登录核验卡住时让请求有明确期限，保持动态验证在跳转前完成。
editSource(accountSource, "      headers: { Authorization: 'Bearer ' + token }\n    });",
  "      headers: { Authorization: 'Bearer ' + token },\n      signal: AbortSignal.timeout(8000)\n    });");
editSource(accountSource, '    headers: { Authorization: \'Bearer \' + token }\n  });',
  '    headers: { Authorization: \'Bearer \' + token },\n    signal: AbortSignal.timeout(8000)\n  });');
writeFileSync(accountSource, readFileSync(accountSource, 'utf8').replace(
  'await enforceTotpIfEnabled(data.user, data.session, false);',
  'await enforceTotpIfEnabled(data.user, data.session, true);'
));
editSource(accountSource, "  location.assign('/account/suspended');",
  "  try { sessionStorage.setItem('gpaway_tab_alive', '1'); } catch {}\n  location.replace('/account/suspended');");
editSource(accountSource, `  const { data: suspended, error: suspensionError } = await client.rpc('gpaway_is_suspended');
  if (suspensionError) throw suspensionError;
  if (suspended) {
    if (oauthProvider && activeSession) syncSessionCookie(activeSession);`, `  const { data: rpcSuspended, error: suspensionError } = await client
    .rpc('gpaway_is_suspended')
    .abortSignal(AbortSignal.timeout(6000));
  let suspended = rpcSuspended;
  if (suspensionError || typeof suspended !== 'boolean') {
    if (!activeSession?.access_token) throw new Error('缺少登录会话');
    const result = await fetch('/api/account-status', {
      headers: { Authorization: 'Bearer ' + activeSession.access_token },
      credentials: 'same-origin',
      signal: AbortSignal.timeout(8000)
    });
    const status = result.ok ? (await result.json()).suspension?.suspended : undefined;
    if (typeof status !== 'boolean') throw new Error('暂时无法确认账号状态，请重试');
    suspended = status;
  }
  if (suspended) {
    if (activeSession) syncSessionCookie(activeSession);`);
editSource('api/account-status.js', '    const suspensions = suspRes.ok ? await suspRes.json() : [];',
  "    if (!suspRes.ok) return response.status(503).json({ error: '暂时无法查询账号状态。' });\n    const suspensions = await suspRes.json();");

// 暂停说明页在状态服务临时不可用时提供重试入口，避免在登录页之间循环。
editSource('suspended.html', '    <span class="gp-spinner"', '    <p id="suspended-load-error" hidden>暂时无法读取账号状态，请重试。</p>\n    <button type="button" id="suspended-retry" class="subpage-btn-outline" hidden>重试</button>\n    <span id="suspended-load-spinner" class="gp-spinner"');
editSource('suspended.html', `      try {
        const res = await fetch('/api/account-status', { credentials: 'include' });
        if (!res.ok) { location.replace('/'); return; }
        const data = await res.json();
        if (!data?.suspension?.suspended) { location.replace('/'); return; }`, `      const retry = document.getElementById('suspended-retry');
      retry.addEventListener('click', () => location.reload());
      try {
        const res = await fetch('/api/account-status', {
          credentials: 'include',
          signal: AbortSignal.timeout(12000)
        });
        if (!res.ok) throw new Error('账号状态暂不可用');
        const data = await res.json();
        if (data?.suspension?.suspended === false) { location.replace('/'); return; }
        if (data?.suspension?.suspended !== true) throw new Error('账号状态无效');`);
editSource('suspended.html', "      } catch {\n        location.replace('/');\n      }",
  "      } catch {\n        document.getElementById('suspended-load-spinner').hidden = true;\n        document.getElementById('suspended-load-error').hidden = false;\n        retry.hidden = false;\n      }");
writeFileSync(patchIndex, readFileSync(patchIndex, 'utf8').replaceAll('cloud-account.js?v=20261211-legal-v21', 'cloud-account.js?v=20261211-suspension-fix'));

// 动态验证状态未知时结束本次登录，防止把网络故障当作未开启验证。
editSource(accountSource, `    if (res.ok) {
      const info = await res.json();
      if (info?.ok) window.__gpawayHydrateUserTotp?.(info);
      needTotp = Boolean(info?.enabled);
    }
  } catch {}`, `    if (!res.ok) throw new Error('动态验证状态暂不可用');
    const info = await res.json();
    if (info?.ok !== true || typeof info.enabled !== 'boolean') throw new Error('动态验证状态无效');
    window.__gpawayHydrateUserTotp?.(info);
    needTotp = info.enabled;
  } catch {
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    sessionStorage.removeItem(pending2faKey);
    clearSharedCookie('gpaway_at');
    throw new Error('动态验证状态检查失败，请重新登录');
  }`);

// 动态验证通过后，需要确认协议时先移除验证码界面，再打开协议。
editSource(accountSource, '    if (!consentBeforeRegistration && !await window.__gpawayReadCloudAgreement()) {',
  '    if (!consentBeforeRegistration) window.__gpawayFinishTotpPanel?.();\n    if (!consentBeforeRegistration && !await window.__gpawayReadCloudAgreement()) {');

const agreementCss = 'assets/compliance-overrides.css';
writeFileSync(agreementCss, readFileSync(agreementCss, 'utf8') + `
#agreement-dialog {
  background: #f9fafc;
  isolation: isolate;
}
#agreement-dialog::before,
#agreement-dialog::after {
  content: none;
}
#agreement-dialog:modal::backdrop {
  background: rgb(30 39 53 / 34%);
}
#agreement-dialog .agreement-meta a[href] {
  color: #1756a6;
  text-decoration: none;
}
#agreement-dialog .agreement-meta a[href]:hover {
  color: #123d79;
  text-decoration: none;
}
`);

const agreementBuild = readFileSync(patchIndex, 'utf8');
writeFileSync(patchIndex, agreementBuild
  .replaceAll('20261211-legal-tables', '20261215-agreement-grid')
  .replaceAll('20261211-suspension-fix', '20261211-agreement-cleanup')
  .replace('最后更新：2026年12月7日</p><h2 id="agreement-title">', '最后更新：2026年12月11日</p><h2 id="agreement-title">')
);

// 在已经确认暂停的同一标签页上保留短暂的展示提示，不包含账户详情或授权凭据。
editSource(accountSource, "    if (activeSession) syncSessionCookie(activeSession);\n    redirectToSuspended();",
  "    if (activeSession) syncSessionCookie(activeSession);\n    try { sessionStorage.setItem('gpaway.suspension-confirmed-at', String(Date.now())); } catch {}\n    redirectToSuspended();");
editSource(accountSource, "        active = undefined;\n        redirectToSuspended();\n        return 'suspended';",
  "        active = undefined;\n        try { sessionStorage.setItem('gpaway.suspension-confirmed-at', String(Date.now())); } catch {}\n        redirectToSuspended();\n        return 'suspended';");

// 暂停页只读取所需的暂停状态，申诉查询不再占用这个请求的等待时间。
editSource('api/account-status.js', '      supabaseRest(\n        env,\n        `/rest/v1/gpaway_appeals?user_id=eq.',
  "      request.query?.view === 'suspension' ? null : supabaseRest(\n        env,\n        `/rest/v1/gpaway_appeals?user_id=eq.");
editSource('api/account-status.js', 'const appeals = appealRes.ok ?', 'const appeals = appealRes?.ok ?');

editSource('suspended.html', "      try {\n        const res = await fetch('/api/account-status', {\n          credentials: 'include',\n          signal: AbortSignal.timeout(12000)\n        });",
  `      let recentlyConfirmed = false;
      try {
        const time = Number(sessionStorage.getItem('gpaway.suspension-confirmed-at'));
        recentlyConfirmed = time > 0 && Date.now() - time >= 0 && Date.now() - time < 300000;
      } catch {}
      const spinner = document.getElementById('suspended-load-spinner');
      const boot = document.getElementById('suspended-boot');
      const content = document.getElementById('subpage-content-wrap');
      const statusUrl = '/api/account-status?view=suspension';
      try {
        let res = await fetch(statusUrl, { credentials: 'same-origin', signal: AbortSignal.timeout(12000) });
        if (res.status === 401) {
          const configResponse = await fetch('/api/cloud-config', { signal: AbortSignal.timeout(5000) });
          if (!configResponse.ok) throw new Error('登录服务不可用');
          const { url } = await configResponse.json();
          const project = new URL(url).hostname.split('.')[0];
          const session = JSON.parse(sessionStorage.getItem('sb-' + project + '-auth-token') || 'null');
          if (typeof session?.access_token !== 'string' || session.expires_at <= Date.now() / 1000) {
            recentlyConfirmed = false;
            document.getElementById('suspended-load-error').textContent = '登录会话已失效，请返回首页重新登录。';
            document.getElementById('suspended-back').hidden = false;
            throw new Error('登录会话已失效');
          }
          res = await fetch(statusUrl, {
            credentials: 'same-origin',
            headers: { Authorization: 'Bearer ' + session.access_token },
            signal: AbortSignal.timeout(12000)
          });
        }`);
editSource('suspended.html', "        if (data?.suspension?.suspended === false) { location.replace('/'); return; }",
  "        if (data?.suspension?.suspended === false) {\n          try { sessionStorage.removeItem('gpaway.suspension-confirmed-at'); } catch {}\n          location.replace('/');\n          return;\n        }");
editSource('suspended.html', '    <button type="button" id="suspended-retry"', '    <a id="suspended-back" href="/" class="subpage-btn-outline" hidden>返回登录</a>\n    <button type="button" id="suspended-retry"');
editSource('suspended.html', `      } catch {
        document.getElementById('suspended-load-spinner').hidden = true;
        document.getElementById('suspended-load-error').hidden = false;
        retry.hidden = false;
      }`, `      } catch {
        spinner.hidden = true;
        if (recentlyConfirmed) {
          document.getElementById('suspended-body').textContent = '您的账号目前无法使用主站学业规划功能。暂停详情暂时无法加载，您仍可前往申诉或隐私门户。';
          document.getElementById('suspended-step1-desc').textContent = '如您认为暂停存在误判，可提交申诉并说明相关情况。';
          boot.hidden = true;
          content.hidden = false;
          return;
        }
        document.getElementById('suspended-load-error').hidden = false;
        retry.hidden = false;
      }`);
writeFileSync(patchIndex, readFileSync(patchIndex, 'utf8').replaceAll('20261211-agreement-cleanup', '20261211-suspension-session'));

// 申诉复用同一标签页的认证会话，或使用暂停通知邮件中的签名链接。
const appealPath = 'appeal.html';
editSource(appealPath, "      const loginHost = document.getElementById('subpage-login-host');\n", '');
editSource(appealPath, '      let activeToken = urlToken;', "      const activeToken = urlToken;\n      let sessionToken = '';");
editSource(appealPath, `      function showLogin() {
        activeToken = '';
        bootEl.hidden = true;
        contentWrap.hidden = true;
        loginHost.hidden = false;
        window.GPAwaySubpageLogin.mount('subpage-login-host', {
          title: '账号申诉中心',
          subtitle: '温州肯恩大学个人学业系统',
          onSuccess: () => { bootEl.hidden = false; loadAppeal(); }
        });
      }`, `      async function appealRequest(url, options = {}) {
        const headers = new Headers(options.headers);
        if (sessionToken) headers.set('Authorization', 'Bearer ' + sessionToken);
        return fetch(url, { ...options, headers, credentials: 'same-origin', signal: AbortSignal.timeout(12000) });
      }

      async function recoverAppealSession() {
        const response = await fetch('/api/cloud-config', { signal: AbortSignal.timeout(5000) });
        if (!response.ok) return false;
        const config = await response.json();
        const project = new URL(config.url).hostname.split('.')[0];
        const session = JSON.parse(sessionStorage.getItem('sb-' + project + '-auth-token') || 'null');
        if (typeof session?.access_token !== 'string' || !Number.isFinite(session.expires_at) || session.expires_at <= Date.now() / 1000) return false;
        sessionToken = session.access_token;
        return true;
      }

      function showUnavailable(message) {
        bootEl.hidden = true;
        contentWrap.hidden = false;
        formEl.hidden = true;
        logoutBtn.textContent = '返回暂停说明';
        showFeedback('error', message);
      }`);
editSource(appealPath, `          const res = await fetch(apiUrl, { credentials: 'include' });
          if (res.status === 401) { showLogin(); return; }
          if (!res.ok) { location.replace('/'); return; }
          const data = await res.json();
          if (!data.suspension) { location.replace('/'); return; }`, `          let res = await appealRequest(apiUrl);
          if (res.status === 401 && !activeToken && await recoverAppealSession()) {
            res = await appealRequest(apiUrl);
          }
          if (res.status === 401) {
            showUnavailable(activeToken ? '申诉链接无效或已过期。请使用有效的暂停通知邮件链接，或联系 support@gpaway.cn。'
              : '当前会话无法继续申诉。请从暂停通知邮件打开申诉链接，或联系 support@gpaway.cn。');
            return;
          }
          if (!res.ok) {
            const problem = await res.json().catch(() => ({}));
            showUnavailable(problem.error || '暂时无法读取申诉信息，请刷新重试。');
            return;
          }
          const data = await res.json();
          if (!data.suspension) { showUnavailable('当前账号没有待申诉的暂停记录。'); return; }`);
editSource(appealPath, '          showLogin();', "          showUnavailable('暂时无法读取申诉信息，请刷新重试。');");
editSource(appealPath, "        if (urlToken) location.assign('/');\n        else window.GPAwaySubpageLogin.logout();",
  "        if (logoutBtn.textContent === '返回暂停说明') location.assign('/account/suspended');\n        else if (urlToken) location.assign('/');\n        else window.GPAwaySubpageLogin.logout('/');");
editSource(appealPath, "          const res = await fetch('/api/appeal', {\n            method: 'POST', credentials: 'include',",
  "          const res = await appealRequest('/api/appeal', {\n            method: 'POST',");

// 申诉页以危险操作的红色样式区分账号删除入口。
editSource(appealPath, 'href="https://privacy.gpaway.cn/portal/delete" class="subpage-row subpage-row-link"',
  'href="https://privacy.gpaway.cn/portal/delete" class="subpage-row subpage-row-link subpage-row-danger"');
writeFileSync(appealPath, readFileSync(appealPath, 'utf8').replace(/subpages\.css\?v=[^"]+/g,
  'subpages.css?v=20261211-appeal-danger'));
const appealStyles = 'assets/subpages.css';
writeFileSync(appealStyles, readFileSync(appealStyles, 'utf8') + `
.subpage-row-link.subpage-row-danger { background: #fff3f3; }
.subpage-row-link.subpage-row-danger:is(:hover, :focus-visible) { background: #ffebeb; }
.subpage-row-danger :is(.subpage-row-icon, .subpage-row-title, .subpage-row-arrow) { color: #a12626; }
.subpage-row-danger .subpage-row-desc { color: #873c3c; }
`);

// 协议设置作为现有管理员导航的一部分，写入仍由服务端验证管理员会话。
editSource('admin.html', '      </nav>\n\n      <div class="ad-sidebar-foot">',
  '        <button type="button" class="ad-nav-btn" data-dash-tab="legal"><span>协议设置</span></button>\n      </nav>\n\n      <div class="ad-sidebar-foot">');
editSource('admin.html', '    <main class="ad-main">', `    <main class="ad-main">
      <section id="panel-legal" data-dash-panel="legal" hidden>
        <header class="ad-page-head"><h1>协议设置</h1></header>
        <div class="ad-card ad-card-pad">
          <p id="legal-status" role="status"></p>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="legal-retry">读取协议</button>
          <form class="legal-fields" hidden>
            <div class="legal-pickers">
              <label>协议<select id="legal-document"><option value="terms">服务条款</option><option value="privacy">隐私权政策</option><option value="portal">隐私门户政策</option></select></label>
              <label>章节<select id="legal-section"></select></label>
            </div>
            <p id="legal-updated"></p>
            <label>正文 HTML<textarea id="legal-source" spellcheck="false" maxlength="28000"></textarea></label>
            <div><button id="legal-refresh-links" type="button" class="ad-btn ad-btn-ghost ad-btn-sm">读取正文中的链接</button></div>
            <div id="legal-links"></div>
            <div class="legal-link-row">
              <input id="legal-new-text" placeholder="链接文字" aria-label="新链接文字">
              <input id="legal-new-url" placeholder="https://…" aria-label="新链接地址">
              <button id="legal-add-link" type="button" class="ad-btn ad-btn-ghost ad-btn-sm">插入链接</button>
            </div>
            <div><button type="submit" class="ad-btn ad-btn-primary">发布选中的协议</button></div>
          </form>
        </div>
      </section>`);
editSource('admin.html', "        window.scrollTo({ top: 0, behavior: 'instant' });\n      }\n      document.querySelectorAll('[data-dash-tab]')",
  "        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();\n        window.scrollTo({ top: 0, behavior: 'instant' });\n      }\n      document.querySelectorAll('[data-dash-tab]')");
editSource('admin.html', "        else switchDashTab('overview', false, true);",
  "        else if (path === '/legal' || hash === 'legal') switchDashTab('legal', false, true);\n        else switchDashTab('overview', false, true);");
editSource('admin.html', '</head>', '  <link rel="stylesheet" href="/assets/admin-legal.css?v=1">\n  <script defer src="/assets/admin-legal.js?v=1"></script>\n</head>');

// 标识复制到登录弹窗的章节，保留公开协议原来的锚点。
const termsSource = readFileSync('terms.html', 'utf8');
writeFileSync('terms.html', termsSource.replace(/<section id="((?:terms|privacy)-[^"]+)" class="terms-section">/g,
  '<section id="$1" data-legal-block="$1" class="terms-section">'));
for (const path of ['terms.html', 'privacy.html', 'index.html']) {
  editSource(path, '</head>', '  <script defer src="/assets/legal-reader.js?v=1"></script>\n</head>');
}
editSource('assets/liquid-glass-auth.js', '    window.__gpawayReadCloudAgreement = () => new Promise(resolve => {',
  '    window.__gpawayReadCloudAgreement = async () => {\n      await window.GPAwayLegalReady;\n      return new Promise(resolve => {');
editSource('assets/liquid-glass-auth.js', "      agreeDialog.addEventListener('close', () => resolve(agreementConfirmed), { once: true });\n    });",
  "        agreeDialog.addEventListener('close', () => resolve(agreementConfirmed), { once: true });\n      });\n    };");

// 打包 HTML 清理器，避免 Vercel 的 CommonJS 运行时直接加载依赖中的 ESM 模块。
require('esbuild').buildSync({
  entryPoints: [require.resolve('sanitize-html')], bundle: true, platform: 'node', format: 'cjs',
  outfile: 'api/_lib/legal-sanitizer.cjs'
});

// 在既有后台导航中添加动态验证器管理面板。
editSource('admin.html', '<button type="button" class="ad-nav-btn" data-dash-tab="legal"><span>协议设置</span></button>',
  '<button type="button" class="ad-nav-btn" data-dash-tab="legal"><span>协议设置</span></button>\n        <button type="button" class="ad-nav-btn" data-dash-tab="authenticators"><span>动态验证器</span></button>');
editSource('admin.html', '      <section id="panel-legal" data-dash-panel="legal" hidden>', `      <section id="panel-authenticators" data-dash-panel="authenticators" hidden>
        <header class="ad-page-head"><h1>动态验证器</h1></header>
        <p id="authenticator-status" role="status"></p>
        <div id="authenticator-list"></div>
        <div class="ad-toolbar">
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-prev" disabled>上一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-next" disabled>下一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-reload">刷新</button>
        </div>
        <dialog aria-labelledby="authenticator-dialog-title">
          <form class="ad-card ad-card-pad">
            <h2 id="authenticator-dialog-title"></h2><p></p>
            <label>操作原因<textarea name="reason" minlength="3" maxlength="240" required></textarea></label>
            <div role="alert"></div>
            <button type="button" class="ad-btn ad-btn-ghost" id="authenticator-cancel">取消</button>
            <button type="submit" class="ad-btn ad-btn-primary">确认操作</button>
          </form>
        </dialog>
      </section>
      <section id="panel-legal" data-dash-panel="legal" hidden>`);
editSource('admin.html', "        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();",
  "        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();\n        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();");
editSource('admin.html', "        else if (path === '/legal' || hash === 'legal')",
  "        else if (path === '/authenticators' || hash === 'authenticators') switchDashTab('authenticators', false, true);\n        else if (path === '/legal' || hash === 'legal')");
editSource('admin.html', '</head>', '  <script defer src="/assets/admin-authenticators.js?v=1"></script>\n</head>');
