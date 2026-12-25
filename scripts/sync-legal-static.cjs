const { readFileSync, writeFileSync } = require('node:fs');

// 从 api/_lib/legal-defaults.json 同步最新公开协议至静态页面，确保首屏即展示最新内容，消除先显示旧文案再切换的闪烁。
const legalDefaults = JSON.parse(readFileSync('api/_lib/legal-defaults.json', 'utf8'));
const release=require('../api/_lib/consent-release.json')
if (require('node:crypto').createHash('sha256').update(JSON.stringify(legalDefaults)).digest('hex')!==release.sha256)
 throw Error('Review changes and update the consent release and database allowlist before publishing')
const formatLegalDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'Asia/Shanghai' });

// 将已核准的协议内容同步到静态页面。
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
// 刷新隐私门户样式缓存键，确保深色模式表格样式即时生效。
privacyHtml = privacyHtml.replace(/privacy-portal\.css(?:\?v=[^"]+)?/g, 'privacy-portal.css?v=20261214-portal-tables');
writeFileSync('privacy.html', privacyHtml);

// 为隐私门户深色主题补充规范的协议表格与子标题排版样式（桌面端优雅分栏 + 移动端卡片堆叠，无横向溢出）。
const portalCssPath = 'assets/privacy-portal.css';
const portalCss = readFileSync(portalCssPath, 'utf8');
if (!portalCss.includes('.privacy-portal #view-policy .terms-table-wrap')) {
  writeFileSync(portalCssPath, portalCss + `

/* 隐私门户说明页深色表格与层级排版 */
.privacy-portal #view-policy .terms-section h3 {
  margin: 20px 0 10px;
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: 0.01em;
}
.privacy-portal #view-policy .terms-callout p {
  margin: 0;
}
.privacy-portal #view-policy .terms-callout p + p {
  margin-top: 10px;
}
.privacy-portal #view-policy .terms-table-wrap {
  width: 100%;
  overflow-x: auto;
  margin: 16px 0 22px;
  border-radius: 14px;
  background: var(--portal-card);
  border: 1px solid var(--portal-edge);
  box-shadow: none;
  container: portal-legal-table / inline-size;
}
.privacy-portal #view-policy .terms-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  line-height: 1.68;
  color: rgba(245, 245, 247, 0.88);
  table-layout: auto;
}
.privacy-portal #view-policy .terms-table thead th {
  padding: 12px 15px;
  text-align: left;
  vertical-align: middle;
  font-weight: 700;
  color: var(--ink);
  background: var(--portal-raised);
  border-bottom: 1px solid var(--portal-edge);
  white-space: nowrap;
}
.privacy-portal #view-policy .terms-table tbody td {
  padding: 12px 15px;
  text-align: left;
  vertical-align: top;
  border-top: 1px solid var(--portal-edge);
  color: rgba(245, 245, 247, 0.86);
  word-break: break-word;
}
.privacy-portal #view-policy .terms-table tbody tr:first-child td {
  border-top: none;
}
.privacy-portal #view-policy .terms-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.025);
}
.privacy-portal #view-policy .terms-table tbody td:first-child {
  color: var(--ink);
  font-weight: 600;
  min-width: 132px;
}
.privacy-portal #view-policy .terms-table tbody td strong {
  color: var(--ink);
  font-weight: 600;
}
@container portal-legal-table (max-width: 620px) {
  .privacy-portal #view-policy .terms-table thead {
    display: none;
  }
  .privacy-portal #view-policy .terms-table,
  .privacy-portal #view-policy .terms-table tbody,
  .privacy-portal #view-policy .terms-table tr,
  .privacy-portal #view-policy .terms-table td {
    display: block;
    width: 100%;
    box-sizing: border-box;
  }
  .privacy-portal #view-policy .terms-table tbody tr {
    padding: 12px 14px;
    border-top: 1px solid var(--portal-edge);
  }
  .privacy-portal #view-policy .terms-table tbody tr:first-child {
    border-top: none;
  }
  .privacy-portal #view-policy .terms-table tbody td {
    padding: 6px 0;
    border-top: none;
    min-width: 0;
  }
  .privacy-portal #view-policy .terms-table tbody td::before {
    content: attr(data-label);
    display: block;
    font-size: 0.78rem;
    font-weight: 700;
    color: rgba(245, 245, 247, 0.54);
    margin-bottom: 3px;
  }
}
@media (max-width: 680px) {
  .privacy-portal #view-policy .terms-table thead {
    display: none;
  }
  .privacy-portal #view-policy .terms-table,
  .privacy-portal #view-policy .terms-table tbody,
  .privacy-portal #view-policy .terms-table tr,
  .privacy-portal #view-policy .terms-table td {
    display: block;
    width: 100%;
    box-sizing: border-box;
  }
  .privacy-portal #view-policy .terms-table tbody tr {
    padding: 12px 14px;
    border-top: 1px solid var(--portal-edge);
  }
  .privacy-portal #view-policy .terms-table tbody tr:first-child {
    border-top: none;
  }
  .privacy-portal #view-policy .terms-table tbody td {
    padding: 6px 0;
    border-top: none;
    min-width: 0;
  }
  .privacy-portal #view-policy .terms-table tbody td::before {
    content: attr(data-label);
    display: block;
    font-size: 0.78rem;
    font-weight: 700;
    color: rgba(245, 245, 247, 0.54);
    margin-bottom: 3px;
  }
}
`);
}

let index = readFileSync('index.html','utf8')
let intro=0
index=index.replace(/(<div class="terms-callout">)[\s\S]*?(<\/div>)/g,(_,a,b)=>{
  const key=['terms','privacy'][intro++]
  return a+'\n'+legalDefaults[key].blocks.intro.trim()+'\n'+b
})
if(intro!==2) throw Error('Unexpected agreement layout')
for(const key of ['terms','privacy']){
  for(const [id,html] of Object.entries(legalDefaults[key].blocks)){
    if(id==='intro') continue
    const re=new RegExp('(<section data-legal-block="'+id+'"[^>]*>)[\\s\\S]*?(</section>)')
    if(!re.test(index)) throw Error('Missing agreement section '+id)
    index=index.replace(re,(_,a,b)=>a+'\n'+html.trim()+'\n'+b)
  }
}
const newest=Math.max(...['terms','privacy'].map(k=>Date.parse(legalDefaults[k].updated_at)))
index=index.replace(/<p class="kicker">最后更新：[^<]+/, '<p class="kicker">最后更新：'+formatLegalDate.format(newest))
writeFileSync('index.html',index)
