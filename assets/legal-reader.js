(() => {
  const isEn = () => Boolean(window.GPAwayI18n?.isEn?.());
  const formatDateZh = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'Asia/Shanghai' });
  const formatDateEn = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'Asia/Shanghai' });

  function formatUpdatedLabel(updatedAt) {
    const dt = new Date(updatedAt);
    if (!Number.isFinite(dt.getTime())) return '';
    return isEn()
      ? 'Last updated: ' + formatDateEn.format(dt)
      : '最后更新：' + formatDateZh.format(dt);
  }

  /** 将同一份发布正文应用到公开页面和主站协议弹窗，保留章节锚点；英文模式下优先渲染英文译本且不被异步中文响应覆盖。 */
  function render(root, document, updateLabel, forceEn = false) {
    if (!root || !document) return;
    if (!forceEn && !document.revision) return;
    if (document.blocks) {
      for (const [id, html] of Object.entries(document.blocks)) {
        const node = id === 'intro' ? root.querySelector('.terms-callout') :
          root.querySelector('[data-legal-block="' + CSS.escape(id) + '"], #' + CSS.escape(id));
        if (!node) continue;
        if (node.innerHTML.trim() !== html.trim()) {
          const fragment = window.document.createElement('template');
          fragment.innerHTML = html;
          const allowed = new Set('P STRONG A H2 H3 DIV TABLE THEAD TR TH TBODY TD BR UL LI CODE EM OL SPAN'.split(' '));
          for (const el of fragment.content.querySelectorAll('*')) {
            if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !allowed.has(el.tagName)) {
              el.remove();
              continue;
            }
            for (const attr of [...el.attributes]) {
              if (['class', 'data-label', 'rowspan', 'colspan', 'scope', 'title'].includes(attr.name)) continue;
              if (el.tagName === 'A' && attr.name === 'href' && /^(https:|mailto:|\/(?!\/)|#)/.test(attr.value.trim())) continue;
              el.removeAttribute(attr.name);
            }
          }
          node.replaceChildren(fragment.content);
          if (!isEn()) {
            for (const link of node.querySelectorAll('a[href]')) {
              if (!['https://gpaway.cn', 'https://privacy.gpaway.cn'].includes(link.origin) || !['/legal/privacy', '/legal/terms'].includes(link.pathname)) continue;
              const name = link.textContent.trim();
              if (['服务条款', '隐私权政策'].includes(name) && !link.previousSibling?.textContent?.endsWith('《')) link.textContent = '《' + name + '》';
            }
          }
        }
        const heading = node.querySelector('h2');
        if (heading) {
          for (const link of window.document.querySelectorAll('.terms-toc a[href="#' + CSS.escape(id) + '"]')) {
            if (link.textContent !== heading.textContent) link.textContent = heading.textContent;
          }
        }
      }
    }
    if (updateLabel && document.updated_at) {
      const nextLabel = formatUpdatedLabel(document.updated_at);
      if (nextLabel && updateLabel.textContent !== nextLabel) updateLabel.textContent = nextLabel;
    }
  }

  function applyEnglishLegal() {
    const enDocs = window.GPAwayI18n?.LEGAL_EN;
    if (!enDocs) return;
    const targets = { terms: 'panel-terms', privacy: 'panel-privacy', portal: 'privacy-policy-article' };
    for (const [key, id] of Object.entries(targets)) {
      const root = document.getElementById(id);
      if (root && enDocs[key]) render(root, enDocs[key], root.querySelector('.terms-doc-meta'), true);
    }
    const modal = document.getElementById('agreement-dialog');
    if (modal) {
      const sections = modal.querySelectorAll('.agreement-full-doc');
      if (sections[0] && enDocs.terms) render(sections[0], enDocs.terms, null, true);
      if (sections[1] && enDocs.privacy) render(sections[1], enDocs.privacy, null, true);
      const kicker = modal.querySelector('.kicker');
      if (kicker && /最后更新：(\d{4})年(\d{1,2})月(\d{1,2})日/.test(kicker.textContent)) {
        const m = kicker.textContent.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        if (m) {
          const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 4));
          kicker.textContent = 'Last updated: ' + formatDateEn.format(dt);
        }
      }
    }
    for (const meta of document.querySelectorAll('.terms-doc-meta')) {
      const m = meta.textContent.match(/最后更新：(\d{4})年(\d{1,2})月(\d{1,2})日/);
      if (m) {
        const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 4));
        meta.textContent = 'Last updated: ' + formatDateEn.format(dt);
      }
    }
  }

  if (isEn()) {
    applyEnglishLegal();
  }

  window.GPAwayLegalReady = (async () => {
    const response = await fetch('/api/legal-documents', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('协议加载失败');
    const { documents } = await response.json();
    const enMode = isEn();
    const targets = { terms: 'panel-terms', privacy: 'panel-privacy', portal: 'privacy-policy-article' };
    for (const [key, id] of Object.entries(targets)) {
      const root = document.getElementById(id);
      if (!root || !documents[key]) continue;
      if (enMode) {
        const updateLabel = root.querySelector('.terms-doc-meta');
        if (updateLabel && documents[key].updated_at) {
          const nextLabel = formatUpdatedLabel(documents[key].updated_at);
          if (nextLabel && updateLabel.textContent !== nextLabel) updateLabel.textContent = nextLabel;
        }
      } else {
        render(root, documents[key], root.querySelector('.terms-doc-meta'));
      }
    }
    const modal = document.getElementById('agreement-dialog');
    if (modal) {
      if (!enMode) {
        const sections = modal.querySelectorAll('.agreement-full-doc');
        render(sections[0], documents.terms);
        render(sections[1], documents.privacy);
      }
      const newest = [documents.terms, documents.privacy].filter(item => item?.revision)
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
      if (newest) {
        const nextKicker = formatUpdatedLabel(newest.updated_at);
        const kicker = modal.querySelector('.kicker');
        if (kicker && nextKicker && kicker.textContent !== nextKicker) kicker.textContent = nextKicker;
      }
    }
  })().catch(() => {});
})();
