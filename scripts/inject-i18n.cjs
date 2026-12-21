const fs = require('node:fs');

const PAGES = {
  'welcome.html': {
    script: '/assets/welcome-i18n.js',
    canonical: 'https://gpaway.cn/'
  },
  'index.html': {
    catalog: '/assets/i18n-catalog-en.js',
    dict: '/assets/i18n-dict-en.js',
    legal: '/assets/i18n-legal-en.js',
    script: '/assets/site-i18n.js',
    canonical: 'https://gpaway.cn/app'
  },
  'privacy.html': {
    dict: '/assets/i18n-dict-en.js',
    legal: '/assets/i18n-legal-en.js',
    script: '/assets/site-i18n.js',
    canonical: 'https://privacy.gpaway.cn/'
  },
  'terms.html': {
    dict: '/assets/i18n-dict-en.js',
    legal: '/assets/i18n-legal-en.js',
    script: '/assets/site-i18n.js',
    canonical: 'https://gpaway.cn/legal/terms'
  },
  'suspended.html': {
    dict: '/assets/i18n-dict-en.js',
    script: '/assets/site-i18n.js',
    canonical: 'https://gpaway.cn/account/suspended'
  },
  'appeal.html': {
    dict: '/assets/i18n-dict-en.js',
    script: '/assets/site-i18n.js',
    canonical: 'https://gpaway.cn/account/appeal'
  }
};

function injectPage(file, cfg) {
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

  // Normalize relative asset paths in index.html without mutating published legal HTML text
  if (file === 'index.html') {
    html = html
      .replaceAll('src="./assets/', 'src="/assets/')
      .replaceAll('href="./assets/', 'href="/assets/')
      .replaceAll('href="./favicon.png', 'href="/favicon.png')
      .replaceAll('href="./apple-touch-icon.png', 'href="/apple-touch-icon.png');
  }

  // Ensure appeal.html tracks back-to-suspended state via data attribute instead of Chinese textContent
  if (file === 'appeal.html') {
    html = html.replace(
      "if (logoutBtn.textContent === '返回暂停说明') location.assign('/account/suspended');",
      "if (logoutBtn.dataset.backSuspended === '1' || logoutBtn.textContent === '返回暂停说明') location.assign('/account/suspended');"
    );
    html = html.replace(
      "logoutBtn.textContent = '返回暂停说明';",
      "logoutBtn.dataset.backSuspended = '1';\n        logoutBtn.textContent = '返回暂停说明';"
    );
    html = html.replace(
      "if (data.viaToken) logoutBtn.textContent = '返回首页';",
      "if (data.viaToken) { delete logoutBtn.dataset.backSuspended; logoutBtn.textContent = '返回首页'; }"
    );
  }

  // Ensure privacy.html portal OAuth callback can fall back to gpaway_portal_pkce cookie if sessionStorage is empty
  if (file === 'privacy.html') {
    html = html.replace(
      "const pending=JSON.parse(sessionStorage.getItem('portal.pkce'));",
      "const pkceCookie=document.cookie.match(/(?:^|; )gpaway_portal_pkce=([^;]+)/)?.[1];\n          const pending=JSON.parse(sessionStorage.getItem('portal.pkce')||(pkceCookie?decodeURIComponent(pkceCookie):'null'));\n          document.cookie='gpaway_portal_pkce=; Domain=.gpaway.cn; Path=/; Secure; SameSite=Lax; Max-Age=0';"
    );
  }

  // Ensure canonical link (only once)
  if (!/<link\s+rel=["']canonical["']/i.test(html) && cfg.canonical) {
    html = html.replace('</head>', `  <link rel="canonical" href="${cfg.canonical}">\n</head>`);
  }

  const headMatch = html.match(/<head[^>]*>/i);
  if (!headMatch) throw new Error(`inject-i18n: missing <head> in ${file}`);

  // Inject synchronous i18n-core.js + i18n-zh-hant.js + optional catalog right after <head>
  if (!html.includes('/assets/i18n-core.js')) {
    const headTags = [
      '<script src="/assets/i18n-core.js"></script>',
      '<script src="/assets/i18n-zh-hant.js"></script>',
      cfg.catalog ? `<script src="${cfg.catalog}"></script>` : ''
    ].filter(Boolean).join('\n  ');
    html = html.replace(headMatch[0], `${headMatch[0]}\n  ${headTags}`);
  } else if (!html.includes('/assets/i18n-zh-hant.js')) {
    html = html.replace(
      /(<script\s+src="\/assets\/i18n-core\.js(?:\?v=[^"]*)?"><\/script>)/i,
      '$1\n  <script src="/assets/i18n-zh-hant.js"></script>'
    );
  }

  // Ensure i18n-en.css is loaded at the END of <head> so Times New Roman & Noto Serif TC always win cascade order
  html = html.replace(/\s*<link\s+rel=["']stylesheet["']\s+href=["']\/assets\/i18n-en\.css(?:\?v=[^"]*)?["']>\s*/gi, '\n');
  html = html.replace('</head>', '  <link rel="stylesheet" href="/assets/i18n-en.css">\n</head>');

  // Independently ensure i18n-legal-en.js is loaded synchronously in <head> before legal-reader.js
  if (cfg.legal && !html.includes(cfg.legal)) {
    html = html.replace('</head>', `  <script src="${cfg.legal}"></script>\n</head>`);
  }

  // Independently ensure i18n-dict-en.js is loaded synchronously in <head> before site-i18n.js
  if (cfg.dict && !html.includes(cfg.dict)) {
    html = html.replace('</head>', `  <script src="${cfg.dict}"></script>\n</head>`);
  }

  // Inject homepage language toggle button inside header.site-header .header-actions
  if (file === 'welcome.html' && !html.includes('id="lang-toggle"')) {
    const anchor = '<div class="header-actions">\n    <a class="header-link"';
    if (html.includes(anchor)) {
      html = html.replace(
        anchor,
        '<div class="header-actions">\n    <button type="button" id="lang-toggle" class="lang-toggle" aria-label="Switch language">简体中文</button>\n    <a class="header-link"'
      );
    } else if (html.includes('<div class="header-actions">')) {
      html = html.replace(
        '<div class="header-actions">',
        '<div class="header-actions">\n    <button type="button" id="lang-toggle" class="lang-toggle" aria-label="Switch language">简体中文</button>'
      );
    } else {
      throw new Error('inject-i18n: missing .header-actions in welcome.html');
    }
  }

  // Inject deferred page i18n script before </body>
  if (cfg.script && !html.includes(cfg.script)) {
    if (!html.includes('</body>')) throw new Error(`inject-i18n: missing </body> in ${file}`);
    html = html.replace('</body>', `  <script defer src="${cfg.script}"></script>\n</body>`);
  }

  if (file === 'welcome.html' || file === 'index.html') {
    // Preserve dictionary order ahead of the deferred readers without blocking HTML parsing.
    const tags = [];
    html = html.replace(/<script src="(\/assets\/i18n-[^"]+\.js(?:\?v=[^"]*)?)"><\/script>/g, (_, src) => {
      tags.push(`<script defer src="${src}"></script>`);
      return '';
    });
    if (tags.length) html = html.replace(headMatch[0], headMatch[0] + '\n  ' + tags.join('\n  '));
  }
  fs.writeFileSync(file, html);
}

for (const [file, cfg] of Object.entries(PAGES)) {
  injectPage(file, cfg);
}
