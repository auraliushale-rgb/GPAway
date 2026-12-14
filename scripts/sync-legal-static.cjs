const { readFileSync, writeFileSync } = require('node:fs');

// 从 api/_lib/legal-defaults.json 同步最新公开协议至静态页面，确保首屏即展示最新内容，消除先显示旧文案再切换的闪烁。
const legalDefaults = JSON.parse(readFileSync('api/_lib/legal-defaults.json', 'utf8'));
const formatLegalDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'Asia/Shanghai' });

function applyLegalBlocks(html, docKey, articleId) {
  const doc = legalDefaults[docKey];
  if (!doc || !doc.blocks) throw new Error('Missing legal defaults for ' + docKey);
  const articleRe = new RegExp('(<article[^>]*id="' + articleId + '"[^>]*>)([\\s\\S]*?)(</article>)');
  if (!articleRe.test(html)) throw new Error('Missing article #' + articleId);
  return html.replace(articleRe, (_, open, body, close) => {
    let next = body;
    if (doc.blocks.intro) {
      next = next.replace(/(<div class="terms-callout">)[\s\S]*?(<\/div>)/, (_, a, b) => a + '\n' + doc.blocks.intro.trim() + '\n' + b);
    }
    for (const [id, content] of Object.entries(doc.blocks)) {
      if (id === 'intro') continue;
      const sectionRe = new RegExp('(<section id="' + id + '"[^>]*>)[\\s\\S]*?(</section>)');
      if (!sectionRe.test(next)) throw new Error('Missing legal section #' + id);
      next = next.replace(sectionRe, (_, a, b) => a + '\n' + content.trim() + '\n' + b);
    }
    if (doc.updated_at) {
      const label = '最后更新：' + formatLegalDate.format(new Date(doc.updated_at));
      next = next.replace(/<p class="terms-doc-meta">[^<]*<\/p>/g, '<p class="terms-doc-meta">' + label + '</p>');
    }
    return open + next + close;
  });
}

let termsHtml = readFileSync('terms.html', 'utf8');
termsHtml = applyLegalBlocks(termsHtml, 'terms', 'panel-terms');
termsHtml = applyLegalBlocks(termsHtml, 'privacy', 'panel-privacy');
writeFileSync('terms.html', termsHtml);

let privacyHtml = readFileSync('privacy.html', 'utf8');
privacyHtml = applyLegalBlocks(privacyHtml, 'portal', 'privacy-policy-article');
writeFileSync('privacy.html', privacyHtml);
