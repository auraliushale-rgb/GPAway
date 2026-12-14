const fs = require('node:fs');
function edit(file, transform) {
  const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const result = transform(source);
  if (file.endsWith('.js')) new Function(result);
  fs.writeFileSync(file, result);
}
function removeApple(html) {
  return html.replace(/^[ \t]*<button [^>]*(?:data-auth-provider="apple"|id="sub-apple-login")[^>]*>[\s\S]*?<\/button>\n/gm, '');
}
edit('assets/subpage-auth.js', source => removeApple(source)
  .replace(/    host\.querySelector\('#sub-apple-login'\)\.addEventListener[\s\S]*?\n    \}\);/, '')
  .replace(
    "document.cookie = `gpaway_at=${encodeURIComponent(accessToken)}; Path=/${domain}${secure}; SameSite=Lax`;",
    "document.cookie = `gpaway_at=${encodeURIComponent(accessToken)}; Path=/${domain}${secure}; SameSite=Lax; Max-Age=31536000`;"
  )
  .replace("if (!fromInternal) {\n        clearSessionCookies();\n      }", "")
  .replace(
    "for (let i = sessionStorage.length - 1; i >= 0; i--) {\n        const k = sessionStorage.key(i);\n        if (k && /^sb-.*-auth-token$/.test(k)) sessionStorage.removeItem(k);\n      }",
    "for (const store of [localStorage, sessionStorage]) {\n        for (let i = store.length - 1; i >= 0; i--) {\n          const k = store.key(i);\n          if (k && /^sb-.*-auth-token$/.test(k)) store.removeItem(k);\n        }\n      }"
  ));
for (const file of ['index.html','privacy.html','appeal.html','suspended.html','admin.html','terms.html']) {
  edit(file, html => {
    let out = removeApple(html)
      .replace('</head>', '<link rel="stylesheet" href="/assets/action-feedback.css">\n</head>')
      .replace(/<head([^>]*)>/, '<head$1>\n  <script defer src="/assets/action-feedback.js"></script>')
      .replace(/(assets\/(?:liquid-glass-auth|core-app|admin-legal|admin-authenticators|subpage-auth)\.js)\?[^"]+/g, '$1?v=20261212-actions');
    if (file === 'admin.html') {
      out = out.replace(
        /\s*if \(!sessionStorage\.getItem\('gpaway_admin_tab_alive'\)\) \{\s*await fetch\('\/api\/admin\?action=logout'[\s\S]*?sessionStorage\.setItem\('gpaway_admin_tab_alive', '1'\);\s*\}/,
        ''
      );
    }
    return out;
  });
}

// Wrap only explicit asynchronous action handlers, leaving validation and cooldowns intact.
function actions(source) {
  return source.replace(/^([ \t]*)([^\n]+?\.addEventListener\('(?:click|submit)', )(async [^\n]*?=> \{[\s\S]*?\n\1\})\);?$/gm,
    (match, indent, start, handler) => {
      if (start.trim().startsWith('send.addEventListener')) return match;
      return indent + start + 'window.gpAction(' + handler + '));';
    });
}
for (const file of ['assets/core-app.js','assets/admin-legal.js','assets/admin-authenticators.js']) edit(file, actions);
edit('assets/liquid-glass-auth.js', source => actions(source)
  .replace("    LGR.init();", "    if (!/Chrome\\//.test(navigator.userAgent)) LGR.init();")
  .replace('isNarrow ? 1.75 : 2.5', 'isNarrow ? 1.25 : 1.5')
  .replace('window.innerWidth <= 760 ? 30 : 15', '1000 / 30')
  .replace('        if (!change.oldVerified) {', "        showButtonSpinner(sendButton, '正在验证');\n        if (!change.oldVerified) {")
  .replace("try { sessionStorage.removeItem(SESSION_KEY); } catch {}", "try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch {}")
  .replace(
    "if (session.cloud) sessionStorage.removeItem(SESSION_KEY);\n        else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));",
    "if (session.cloud) { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); }\n        else localStorage.setItem(SESSION_KEY, JSON.stringify(session));"
  ));
edit('privacy.html', html => html.replace(/(btnNav(?:Enter|History|Log|Submit|Delete)\.addEventListener\('click', )([^\n]+=> \{[\s\S]*?\n      \})\);/g,
  (_, start, listener) => start + 'window.gpAction(' + listener.replace('        openProtectedView(', '        return openProtectedView(') + '));')
  .replace("() => openProtectedView('submit', 'export', true));", "window.gpAction(() => openProtectedView('submit', 'export', true)));"));
