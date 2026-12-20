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

  // Ensure canonical link (only once)
  if (!/<link\s+rel=["']canonical["']/i.test(html) && cfg.canonical) {
    html = html.replace('</head>', `  <link rel="canonical" href="${cfg.canonical}">\n</head>`);
  }

  const headMatch = html.match(/<head[^>]*>/i);
  if (!headMatch) throw new Error(`inject-i18n: missing <head> in ${file}`);

  // Inject synchronous i18n-core.js + optional catalog + i18n-en.css
  if (!html.includes('/assets/i18n-core.js')) {
    const headTags = [
      '<script src="/assets/i18n-core.js"></script>',
      cfg.catalog ? `<script src="${cfg.catalog}"></script>` : '',
      '<link rel="stylesheet" href="/assets/i18n-en.css">'
    ].filter(Boolean).join('\n  ');
    html = html.replace(headMatch[0], `${headMatch[0]}\n  ${headTags}`);
  }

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
        '<div class="header-actions">\n    <button type="button" id="lang-toggle" class="lang-toggle" aria-label="Switch to English">EN</button>\n    <a class="header-link"'
      );
    } else if (html.includes('<div class="header-actions">')) {
      html = html.replace(
        '<div class="header-actions">',
        '<div class="header-actions">\n    <button type="button" id="lang-toggle" class="lang-toggle" aria-label="Switch to English">EN</button>'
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

  fs.writeFileSync(file, html);
}

for (const [file, cfg] of Object.entries(PAGES)) {
  injectPage(file, cfg);
}
