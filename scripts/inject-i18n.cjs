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

function patchSharedPolish() {
  // 1. Replace hardcoded GPA dash with animated .pv-gpa in index.html & assets/auth-sketch.js
  const sketchFile = 'assets/auth-sketch.js';
  if (fs.existsSync(sketchFile)) {
    const sketch = fs.readFileSync(sketchFile, 'utf8');
    const nextSketch = sketch.replace(
      '<div class="pv-stat"><small>累计绩点</small><b>—</b></div>',
      '<div class="pv-stat"><small>累计绩点</small><b class="pv-gpa"></b></div>'
    );
    if (nextSketch !== sketch) fs.writeFileSync(sketchFile, nextSketch);
  }

  // 2. Patch assets/i18n-en.css: top-right floating language pill (above boot overlays),
  //    subpage topbar actions, inline blue link spacing, and animated GPA counter.
  const cssFile = 'assets/i18n-en.css';
  if (fs.existsSync(cssFile)) {
    let css = fs.readFileSync(cssFile, 'utf8').replace(/\r\n/g, '\n');
    if (!css.includes('/* gp-polish-v2 */')) {
      css += `
/* gp-polish-v2 */
/* Floating fallback language switcher always sits in the top-right corner, above boot overlays */
.gp-lang-switch-fixed,
html[data-lang="en"] .gp-lang-switch-fixed,
html[data-lang="zh-Hant"] .gp-lang-switch-fixed {
  top: 18px !important;
  right: 24px !important;
  bottom: auto !important;
  z-index: 140 !important;
}
.gp-lang-wrap .gp-lang-menu {
  position: absolute;
  top: calc(100% + 8px);
  bottom: auto;
  right: 0;
  z-index: 150;
}
@media (max-width: 760px) {
  .gp-lang-switch-fixed,
  html[data-lang="en"] .gp-lang-switch-fixed,
  html[data-lang="zh-Hant"] .gp-lang-switch-fixed {
    top: 12px !important;
    right: 14px !important;
    bottom: auto !important;
  }
}

/* Subpage topbar actions (suspended.html, appeal.html) align language switcher with logout button */
.subpage-topbar-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.subpage-topbar .gp-topbar-lang {
  position: relative !important;
  top: auto !important;
  right: auto !important;
  bottom: auto !important;
  z-index: 120;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0;
  flex-shrink: 0;
}
.subpage-topbar .gp-topbar-lang .gp-lang-switch {
  height: 36px;
  min-height: 0;
  padding: 0 13px;
  box-sizing: border-box;
  font-size: 13px;
  line-height: 1;
  font-weight: 500;
}
.subpage-topbar .gp-topbar-lang .gp-lang-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 130;
}
.subpage-topbar .subpage-btn-outline {
  height: 36px;
  min-height: 0;
  padding: 0 16px;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
}
@media (max-width: 520px) {
  .subpage-topbar .lang-label-full { display: none; }
  .subpage-topbar .lang-label-short { display: inline; }
  .subpage-topbar-actions { gap: 8px; }
  .subpage-topbar .gp-topbar-lang .gp-lang-switch {
    height: 32px;
    padding: 0 10px;
    font-size: 12px;
    gap: 5px;
  }
  .subpage-topbar .subpage-btn-outline {
    height: 32px;
    padding: 0 12px;
    font-size: 12px;
  }
}

/* Natural breathing room around inline blue hyperlinks */
a.gp-inline-link-gap {
  margin-inline: 0.22em;
}
a.gp-inline-link-gap-start {
  margin-inline-start: 0.22em;
}
a.gp-inline-link-gap-end {
  margin-inline-end: 0.22em;
}

/* Animated cumulative GPA counter inside login preview card */
@property --pv-gpa-i {
  syntax: "<integer>";
  inherits: false;
  initial-value: 3;
}
@property --pv-gpa-d {
  syntax: "<integer>";
  inherits: false;
  initial-value: 68;
}
.pv-gpa {
  --pv-gpa-i: 3;
  --pv-gpa-d: 86;
  counter-reset: pvgpa-i var(--pv-gpa-i) pvgpa-d var(--pv-gpa-d);
  font-variant-numeric: tabular-nums;
}
.pv-gpa::after {
  content: counter(pvgpa-i) "." counter(pvgpa-d, decimal-leading-zero);
}
.auth-scene-preview.is-active .pv-gpa {
  animation: pv-gpa-go 3.4s 0.35s ease-out forwards;
}
@keyframes pv-gpa-go {
  0%   { --pv-gpa-i: 3; --pv-gpa-d: 68; }
  36%  { --pv-gpa-i: 3; --pv-gpa-d: 74; }
  68%  { --pv-gpa-i: 3; --pv-gpa-d: 81; }
  100% { --pv-gpa-i: 3; --pv-gpa-d: 86; }
}
`;
      fs.writeFileSync(cssFile, css);
    }
  }
}

function injectPage(file, cfg) {
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

  if (file === 'index.html') {
    html = html
      .replaceAll('src="./assets/', 'src="/assets/')
      .replaceAll('href="./assets/', 'href="/assets/')
      .replaceAll('href="./favicon.png', 'href="/favicon.png')
      .replaceAll('href="./apple-touch-icon.png', 'href="/apple-touch-icon.png')
      .replace(
        '<div class="pv-stat"><small>累计绩点</small><b>—</b></div>',
        '<div class="pv-stat"><small>累计绩点</small><b class="pv-gpa"></b></div>'
      );
  }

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

  if (file === 'privacy.html') {
    html = html.replace(
      "const pending=JSON.parse(sessionStorage.getItem('portal.pkce'));",
      "const pkceCookie=document.cookie.match(/(?:^|; )gpaway_portal_pkce=([^;]+)/)?.[1];\n          const pending=JSON.parse(sessionStorage.getItem('portal.pkce')||(pkceCookie?decodeURIComponent(pkceCookie):'null'));\n          document.cookie='gpaway_portal_pkce=; Domain=.gpaway.cn; Path=/; Secure; SameSite=Lax; Max-Age=0';"
    );
  }

  if (!/<link\s+rel=["']canonical["']/i.test(html) && cfg.canonical) {
    html = html.replace('</head>', `  <link rel="canonical" href="${cfg.canonical}">\n</head>`);
  }

  const headMatch = html.match(/<head[^>]*>/i);
  if (!headMatch) throw new Error(`inject-i18n: missing <head> in ${file}`);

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

  html = html.replace(/\s*<link\s+rel=["']stylesheet["']\s+href=["']\/assets\/i18n-en\.css(?:\?v=[^"]*)?["']>\s*/gi, '\n');
  html = html.replace('</head>', '  <link rel="stylesheet" href="/assets/i18n-en.css">\n</head>');

  if (cfg.legal && !html.includes(cfg.legal)) {
    html = html.replace('</head>', `  <script src="${cfg.legal}"></script>\n</head>`);
  }

  if (cfg.dict && !html.includes(cfg.dict)) {
    html = html.replace('</head>', `  <script src="${cfg.dict}"></script>\n</head>`);
  }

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

  if (cfg.script && !html.includes(cfg.script)) {
    if (!html.includes('</body>')) throw new Error(`inject-i18n: missing </body> in ${file}`);
    html = html.replace('</body>', `  <script defer src="${cfg.script}"></script>\n</body>`);
  }

  if (file === 'welcome.html' || file === 'index.html') {
    const tags = [];
    html = html.replace(/<script src="(\/assets\/i18n-[^"]+\.js(?:\?v=[^"]*)?)"><\/script>/g, (_, src) => {
      tags.push(`<script defer src="${src}"></script>`);
      return '';
    });
    if (tags.length) html = html.replace(headMatch[0], headMatch[0] + '\n  ' + tags.join('\n  '));
  }
  fs.writeFileSync(file, html);
}

patchSharedPolish();
for (const [file, cfg] of Object.entries(PAGES)) {
  injectPage(file, cfg);
}
