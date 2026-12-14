/**
 * 构建期 HTML 与 CSS 合规补丁脚本
 * 负责：注入思源宋体（Noto Serif SC）开源字体、同步最新协议条款、修复历史失效链接、
 * 注入用户端动态验证器（user-totp.js）、清理闭源字体声明与未使用字体引用，并统一刷新静态资源缓存版本号。
 */
const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.join(__dirname, '..');
const indexPath = path.join(rootDir, 'index.html');
const termsPath = path.join(rootDir, 'terms.html');
const stylesPath = path.join(rootDir, 'assets', 'styles.css');
const ASSET_VER = '20261210-totp-original';

const NOTO_SERIF_HEAD_LINKS = `  <link rel="preconnect" href="https://fonts.loli.net" crossorigin>
  <link rel="preconnect" href="https://gstatic.loli.net" crossorigin>
  <link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap"></noscript>`;

/**
 * 向目标 HTML 文档的 <head> 注入非阻塞加载的开源思源宋体（Noto Serif SC）样式表。
 * @param {string} doc HTML 文档内容
 * @returns {string} 注入后的 HTML 文档
 */
function injectFullSongtiLink(doc) {
  if (doc.includes('fonts.loli.net/css2?family=Noto+Serif+SC')) return doc;
  return doc.replace('</head>', `${NOTO_SERIF_HEAD_LINKS}\n</head>`);
}

/**
 * 从 terms.html 中提取指定协议文章主体，供首页注册弹窗复用，确保双端协议完全一致。
 * @param {string} source terms.html 源码
 * @param {string} articleId 文章节点 ID（panel-terms / panel-privacy）
 * @returns {string} 清理锚点与重复 ID 后的 HTML 片段
 */
function extractArticleInner(source, articleId) {
  const openRe = new RegExp(`<article[^>]*id="${articleId}"[^>]*>`, 'i');
  const match = openRe.exec(source);
  if (!match) throw new Error('Could not find article #' + articleId + ' in terms.html');
  const start = match.index + match[0].length;
  const end = source.indexOf('</article>', start);
  if (end < 0) throw new Error('Unclosed article #' + articleId);
  return source.slice(start, end)
    .replace(/<span[^>]*class="terms-anchor"[^>]*><\/span>/g, '')
    .replace(/<header class="terms-doc-header">[\s\S]*?<\/header>/g, '')
    .replace(/\sid="[^"]*"/g, '');
}

/**
 * 清理 assets/styles.css 中未使用的斜体字体声明以及非开源商业字体回退名称（SimSun/宋体/Times New Roman），
 * 统一替换为 SIL OFL 1.1 开源可商用的 Tinos + 思源宋体（Noto Serif SC）。
 */
function sanitizeStylesCssFonts() {
  if (!fs.existsSync(stylesPath)) return;
  let css = fs.readFileSync(stylesPath, 'utf8');
  css = css
    .replace(/@font-face\s*\{[^}]*tinos-(?:Italic|BoldItalic)\.woff2[^}]*\}\s*/g, '')
    .replace(/font-family:\s*"GPAway Times New Roman";/g, 'font-family: "GPAway Tinos";')
    .replace(/font-family:\s*"GPAway Song";/g, 'font-family: "GPAway Noto Serif SC";')
    .replace(
      /--font-editorial:\s*[^;]+;/g,
      '--font-editorial: "GPAway Tinos", "Noto Serif SC", "GPAway Noto Serif SC", serif;'
    );
  fs.writeFileSync(stylesPath, css, 'utf8');
}

sanitizeStylesCssFonts();

let html = fs.readFileSync(indexPath, 'utf8');
const termsHtml = fs.readFileSync(termsPath, 'utf8');

const fullTermsContent = extractArticleInner(termsHtml, 'panel-terms');
const fullPrivacyContent = extractArticleInner(termsHtml, 'panel-privacy');

/* 确保存在 <base href="/">，避免深层路径加载 ./assets/* 时出现 404 */
if (!html.includes('<base href="/">')) {
  html = html.replace('<head>', '<head>\n  <base href="/">');
}

/* 预加载 Tinos Bold 并避免阻塞于子集版思源宋体 */
html = html.replace(
  /<link rel="preload" href="\.?\/assets\/fonts\/noto-serif-sc-Regular\.woff2[^"]*" as="font" type="font\/woff2" crossorigin>/g,
  '<link rel="preload" href="./assets/fonts/tinos-Bold.woff2" as="font" type="font/woff2" crossorigin>'
);
html = injectFullSongtiLink(html);

/* 清理已废弃的 account-support.css 与 account-support.html 失效链接 */
html = html.replace(/\s*<link rel="stylesheet" href="\.\/assets\/account-support\.css">/g, '');
html = html
  .replaceAll('href="./account-support.html?action=export"', 'href="https://privacy.gpaway.cn/portal/export"')
  .replaceAll('href="./account-support.html?action=delete"', 'href="https://privacy.gpaway.cn/portal/delete"')
  .replaceAll('href="./account-support.html?action=appeal"', 'href="/account/appeal"');

if (!html.includes('compliance-overrides.css')) {
  html = html.replace(
    '</head>',
    `  <link rel="stylesheet" href="./assets/compliance-overrides.css?v=${ASSET_VER}">\n</head>`
  );
} else {
  html = html.replace(/compliance-overrides\.css\?v=[^"]+/g, `compliance-overrides.css?v=${ASSET_VER}`);
}

if (!html.includes('id="auth-boot-overlay"')) {
  html = html.replace(
    '<section id="auth-page" class="auth-page" aria-labelledby="auth-heading" hidden>',
    `<div id="auth-boot-overlay" class="auth-boot-overlay" role="status" aria-live="polite" hidden>
    <div class="auth-boot-card">
      <img src="./assets/gpaway-logo.svg" alt="GPAway" class="auth-boot-logo">
      <span class="auth-boot-spinner" aria-hidden="true"></span>
      <p id="auth-boot-label" class="auth-boot-label">正在核验登录状态…</p>
    </div>
  </div>

  <section id="auth-page" class="auth-page" aria-labelledby="auth-heading" hidden>`
  );
}

html = html.replace(/\s*<p class="auth-independent-notice">[\s\S]*?<\/p>/g, '');
const disclaimerHtml = '<p class="auth-bottom-disclaimer">GPAway 是面向温州肯恩大学学生的独立学业规划平台，非学校官方系统。如您无法访问账号，可前往 <a href="https://privacy.gpaway.cn/">隐私门户</a> 管理您的个人数据。</p>';
if (html.includes('auth-bottom-disclaimer')) {
  html = html.replace(/<p class="auth-bottom-disclaimer">[\s\S]*?<\/p>/, disclaimerHtml);
} else {
  html = html.replace(
    '      </form>\n    </div>\n  </section>',
    `      </form>\n    </div>\n    ${disclaimerHtml}\n  </section>`
  );
}

html = html.replaceAll(
  '<a id="m-open-terms" class="auth-terms-link" href="https://terms.gpaway.cn/terms.html">《用户服务协议与免责声明》</a>',
  '<a id="m-open-terms" class="auth-terms-link" href="/legal/terms">《服务条款》</a>和<a class="auth-terms-link" href="/legal/privacy">《隐私权政策》</a>'
);
html = html.replaceAll(
  '<a class="auth-terms-link" href="https://terms.gpaway.cn/terms.html">《用户服务协议与免责声明》</a>',
  '<a class="auth-terms-link" href="/legal/terms">《服务条款》</a>和<a class="auth-terms-link" href="/legal/privacy">《隐私权政策》</a>'
);

const startMarker = '<dialog id="agreement-dialog" aria-labelledby="agreement-title">';
const endMarker = '</dialog>';
const startIdx = html.indexOf(startMarker);
const endIdx = startIdx >= 0 ? html.indexOf(endMarker, startIdx) : -1;
if (startIdx >= 0 && endIdx > startIdx) {
  const newDialog = `<dialog id="agreement-dialog" aria-labelledby="agreement-title">
    <form id="agreement-form" novalidate>
      <header class="dialog-head">
        <div><p class="kicker">最后更新：2026年12月7日</p><h2 id="agreement-title">服务条款与隐私权政策</h2></div>
      </header>
      <div class="dialog-body agreement-body">
        <p class="agreement-meta"><strong>请完整滚动阅读以下全部《服务条款》与《隐私权政策》内容</strong> · <a href="/legal/terms" target="_blank" rel="noopener noreferrer">在独立协议中心打开</a></p>
        <h3 class="agreement-doc-heading">第一部分：GPAway 服务条款</h3>
        <div class="agreement-full-doc">${fullTermsContent}</div>
        <hr class="agreement-divider">
        <h3 class="agreement-doc-heading">第二部分：GPAway 隐私权政策</h3>
        <div class="agreement-full-doc">${fullPrivacyContent}</div>
      </div>
      <div class="agreement-modal-consent-row" id="agreement-modal-consent-row">
        <label class="agreement-modal-check-label">
          <input type="checkbox" id="agreement-modal-check" disabled>
          <span>我已完整阅读并主动同意《GPAway 服务条款》和《GPAway 隐私权政策》</span>
        </label>
      </div>
      <div class="dialog-actions" id="agreement-register-actions">
        <button type="button" class="button secondary" data-close>暂不同意</button>
        <button type="submit" id="agreement-confirm-btn" class="button primary" disabled>请先阅读协议（剩余 15 秒）</button>
      </div>
      <div class="dialog-actions" id="agreement-review-actions" hidden>
        <button type="button" id="agreement-object-delete" class="button danger-soft">对此协议有异议并删除账号</button>
        <button type="button" class="button primary" data-close>关闭</button>
      </div>
    </form>
  </dialog>`;
  html = html.slice(0, startIdx) + newDialog + html.slice(endIdx + endMarker.length);
}

html = html.replace(
  `<script>
  if (!window.__gpawayActiveAccount) {
    document.getElementById('auth-page').hidden = false;
  }
  </script>`,
  `<script>
  (function () {
    var hasOAuth = /[?&]state=gpaway-google-|access_token=/.test(location.search + location.hash);
    var hasSbSession = false;
    try {
      var stores = [localStorage, sessionStorage];
      for (var s = 0; s < stores.length && !hasSbSession; s++) {
        for (var i = 0; i < stores[s].length; i++) {
          var k = stores[s].key(i);
          if (k && /^sb-.*-auth-token$/.test(k) && stores[s].getItem(k)) { hasSbSession = true; break; }
        }
      }
      if (!hasSbSession && localStorage.getItem('gpaway.session.v1')) hasSbSession = true;
    } catch (e) {}
    if (hasOAuth || hasSbSession) {
      var overlay = document.getElementById('auth-boot-overlay');
      if (overlay) overlay.hidden = false;
      var label = document.getElementById('auth-boot-label');
      if (label && hasOAuth) label.textContent = '正在完成第三方登录验证…';
    } else if (!window.__gpawayActiveAccount) {
      document.getElementById('auth-page').hidden = false;
    }
  })();
  </script>`
);

if (!html.includes('compliance-auth-patch.js')) {
  html = html.replace(
    /<script src="\.\/assets\/cloud-account\.js(?:\?v=[^"]+)?" defer><\/script>/,
    `<script src="./assets/compliance-auth-patch.js?v=${ASSET_VER}" defer></script>\n  <script src="./assets/user-totp.js?v=${ASSET_VER}" defer></script>\n  <script src="./assets/cloud-account.js?v=${ASSET_VER}" defer></script>`
  );
} else {
  html = html.replace(/compliance-auth-patch\.js\?v=[^"]+/g, `compliance-auth-patch.js?v=${ASSET_VER}`);
  if (!html.includes('user-totp.js')) {
    html = html.replace(
      /<script src="\.\/assets\/cloud-account\.js(?:\?v=[^"]+)?" defer><\/script>/,
      `<script src="./assets/user-totp.js?v=${ASSET_VER}" defer></script>\n  <script src="./assets/cloud-account.js?v=${ASSET_VER}" defer></script>`
    );
  } else {
    html = html.replace(/user-totp\.js\?v=[^"]+/g, `user-totp.js?v=${ASSET_VER}`);
  }
  html = html.replace(/cloud-account\.js\?v=[^"]+/g, `cloud-account.js?v=${ASSET_VER}`);
}

fs.writeFileSync(indexPath, html, 'utf8');

/* 同步所有子页面的思源宋体链接、Tinos Bold 预加载与资源版本号 */
for (const fileName of ['admin.html', 'privacy.html', 'terms.html', 'appeal.html', 'suspended.html']) {
  const p = path.join(rootDir, fileName);
  if (!fs.existsSync(p)) continue;
  let content = fs.readFileSync(p, 'utf8');
  content = content
    .replace(
      /<link rel="preload" href="\/assets\/fonts\/noto-serif-sc-Regular\.woff2[^"]*" as="font" type="font\/woff2" crossorigin>/g,
      '<link rel="preload" href="/assets/fonts/tinos-Bold.woff2" as="font" type="font/woff2" crossorigin>'
    )
    .replace(/\?v=20261207-v(?:12|13|14|15|16|17|18|19|20|21|22|23|24)/g, `?v=${ASSET_VER}`);
  content = injectFullSongtiLink(content);
  fs.writeFileSync(p, content, 'utf8');
}

console.log('Patched all HTML pages and CSS fonts successfully (v=' + ASSET_VER + ').');
