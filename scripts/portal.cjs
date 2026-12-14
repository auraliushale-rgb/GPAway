const fs=require('node:fs')
function edit(file,fn){
 const src=fs.readFileSync(file,'utf8')
 fs.writeFileSync(file,fn(src))
}
function swap(src,a,b){
 if(!src.includes(a))throw Error('Missing '+a)
 return src.replace(a,()=>b)
}
const links = s=>s.replace(/(<a\b[^>]*href="(?:https:\/\/gpaway\.cn)?\/legal\/(?:privacy|terms)"[^>]*>)(服务条款|隐私权政策)<\/a>/g,'$1《$2》</a>')
const style='<style id="gp-policy-links">'+
'html:has(#gp-policy-links) body a:is([href="/legal/privacy"],[href="/legal/terms"],[href="https://gpaway.cn/legal/privacy"],[href="https://gpaway.cn/legal/terms"],.privacy-login-policy):not(.terms-nav-item):not([role="tab"]){color:var(--gp-policy-blue,#1d4ed8)!important;text-decoration:none!important;border-bottom:none!important;background-image:none!important;box-shadow:none!important}'+
'html[data-theme="dark"]{--gp-policy-blue:#93c5fd}</style>'
for(const file of ['index','privacy','terms','appeal','suspended','admin']){
 edit(file+'.html',s=>links(s).replace('</head>',style+'\n</head>').replace(/(assets\/(?:subpage-auth|legal-reader)\.js)(?:\?[^"']*)?/g,'$1?v=20261212-portal2'))
}
edit('assets/legal-reader.js',s=>swap(s,'node.innerHTML = html;',[
 'node.innerHTML = html;',
 '      for (const link of node.querySelectorAll("a[href]")) {',
 '        if (!["https://gpaway.cn","https://privacy.gpaway.cn"].includes(link.origin) || !["/legal/privacy","/legal/terms"].includes(link.pathname)) continue;',
 '        const name = link.textContent.trim();',
 '        if (["服务条款","隐私权政策"].includes(name) && !link.previousSibling?.textContent?.endsWith("《")) link.textContent = "《" + name + "》";',
 '      }'].join('\n')))
edit('assets/subpage-auth.js',s=>{
 s=links(s).replace("fetch('/api/cloud-config', {","fetch('/api/cloud-config', { signal: AbortSignal.timeout(15000),")
 .replace("grant_type=password"+String.fromCharCode(96)+", {","grant_type=password"+String.fromCharCode(96)+", { signal: AbortSignal.timeout(20000),")
 .replace("if (typeof onSuccess === 'function') onSuccess();","if (typeof onSuccess === 'function') await onSuccess();")
 .replace(/} catch \{\s*showErr\('登录失败'\);\s*setBtnSpinner\(submitBtn/,"} catch (error) {\n        showErr(error.name === 'TimeoutError' ? '登录请求超时，请重试。' : '登录失败，请检查邮箱、密码和网络。');\n        setBtnSpinner(submitBtn")
 return s
})
edit('privacy.html',s=>{
 s=swap(s,'window.GPAwaySubpageLogin.ensureTabSession();',[
 "const fromAuth = new URLSearchParams(location.search).get('_from_auth') === '1';",
 "      // A new origin has separate sessionStorage. Let the server validate the shared session.",
 "      if (fromAuth) window.GPAwaySubpageLogin.ensureTabSession();",
 "      const sessionRequest = url => fetch(url, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(15000) });"
 ].join('\n'))
 s=s.replace(/fetch\(('\/api\/(?:user-totp\?action=privacy-status|account-status)'), \{ credentials: 'include' \}\)/g,'sessionRequest($1)')
 s=swap(s,"const verification = await sessionRequest('/api/user-totp?action=privacy-status');","const accountReq = sessionRequest('/api/account-status'); accountReq.catch(() => {});\n        const verification = await sessionRequest('/api/user-totp?action=privacy-status');")
 s=swap(s,"const res = await sessionRequest('/api/account-status');","const res = status.required ? await sessionRequest('/api/account-status') : await accountReq;")
 s=swap(s,"if (status.required) {","if (typeof status.required !== 'boolean') throw new Error('无法确认动态验证状态，请重试。');\n        if (status.required) {")
 s=swap(s,'return data.user?.id ? data.user : null;',[
 "if (data.user?.id) return data.user;",
 "        // Account status may omit personal fields. Both authenticated requests must succeed.",
 "        if (typeof status.required === 'boolean' && typeof data.suspension?.suspended === 'boolean') return { verified: true };",
 "        throw new Error('无法确认登录状态，请稍后重试。');"
 ].join('\n'))
 return swap(s,'openProtectedView(targetView, targetTab, false);','return openProtectedView(targetView, targetTab, false, true);')
 .replace('async function openProtectedView(targetView, targetTab, push = true)', 'async function openProtectedView(targetView, targetTab, push = true, justSignedIn = fromAuth)')
 .replace('try { currentUser = await checkSession(); }',"try { currentUser = await checkSession(); if (!currentUser && justSignedIn) throw new Error('登录会话未生效，请允许本站使用 Cookie 后重新登录。'); }")
 .replace("showAlert(null, 'error', error.message);","showAlert(null, 'error', error.name === 'TimeoutError' ? '验证登录状态超时，请重试。' : error.message);")
 .replace("policyLink.textContent = '查看隐私门户政策'","policyLink.textContent = '查看《隐私门户政策》'")
})

edit('index.html',s=>swap(s,'<head>',`<head>
<script>
(() => {
  try {
    const state = new URLSearchParams(location.search).get('state')
    if (!state?.startsWith('gpaway-google-')) return
    const raw = document.cookie.split('; ').find(c => c.startsWith('gpaway_oauth_req='))
    if (!raw) return
    const req = JSON.parse(decodeURIComponent(raw.slice(raw.indexOf('=')+1)))
    if (req.state === state && new URL(req.returnTo).origin === 'https://privacy.gpaway.cn')
      document.documentElement.classList.add('portal-callback')
  } catch {}
})()
</script>
<style>
html.portal-callback:has(#auth-boot-overlay:not([hidden])),html.portal-callback:has(#auth-boot-overlay:not([hidden])) body,
html.portal-callback #auth-boot-overlay,html.portal-callback #auth-boot-overlay .auth-boot-card,
html.portal-callback #gp-login-totp-panel::backdrop{background:#141415!important;color:#ededee!important}
html.portal-callback #auth-boot-overlay .auth-boot-logo{filter:brightness(0) invert(1)!important}
html.portal-callback #auth-boot-overlay .auth-boot-label{color:#b9b9c0!important}
html.portal-callback #auth-boot-overlay .auth-boot-spinner{border-color:#454549!important;border-top-color:#eee!important}
</style>`))
edit('assets/subpage-auth.js',s=>swap(s,"await onSuccess();","await onSuccess(data.access_token);"))
edit('privacy.html',s=>{
 s=s.replace('20261212-portal2','20261212-portal3')
 s=s.replaceAll("fetch('/api/", "portalFetch('/api/")
 s=swap(s,"const sessionRequest = url => fetch(url,",`let passwordToken = '';
      function sharedToken() {
        const entry = document.cookie.split(/;\\s*/).find(c => c.startsWith('gpaway_at='));
        try { return entry ? decodeURIComponent(entry.slice('gpaway_at='.length)) : ''; }
        catch { return ''; }
      }
      function portalFetch(path, options = {}) {
        const url = new URL(path, location.origin);
        if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) throw new Error('请求地址无效');
        const headers = new Headers(options.headers);
        const token = passwordToken || sharedToken();
        if (token) headers.set('Authorization', 'Bearer ' + token);
        return fetch(path, { ...options, headers, redirect: 'error' });
      }
      const sessionRequest = url => portalFetch(url,`)
 s=swap(s,"onSuccess: () => {","onSuccess: token => { passwordToken = token;")
 s=swap(s,"status.email || '', ''","status.email || '', passwordToken || sharedToken()")
 s=swap(s,"登录会话未生效，请允许本站使用 Cookie 后重新登录。","登录凭据已失效，请重新登录。")
 s=swap(s,"activeView = 'login';","passwordToken = ''; activeView = 'login';")
 s=swap(s,"const user = currentUser;","if (passwordToken && sharedToken() === passwordToken) passwordToken = '';\n        const user = currentUser;")
 return s.replace('</head>','<style>html[data-theme=dark],html[data-theme=dark] body.privacy-portal,#privacy-boot{background:#141415!important;color-scheme:dark}</style></head>')
})
