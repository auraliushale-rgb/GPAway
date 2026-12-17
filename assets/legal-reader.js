(() => {
  const formatDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'Asia/Shanghai' });

  /** 将同一份发布正文应用到公开页面和主站协议弹窗，保留章节锚点；若内容已一致则跳过重复渲染，避免闪烁。 */
  function render(root, document, updateLabel) {
    if (!root || !document?.revision) return;
    for (const [id, html] of Object.entries(document.blocks)) {
      const node = id === 'intro' ? root.querySelector('.terms-callout') :
        root.querySelector('[data-legal-block="' + CSS.escape(id) + '"], #' + CSS.escape(id));
      if (!node) continue;
      if (node.innerHTML.trim() !== html.trim()) {
        const fragment=window.document.createElement('template')
        fragment.innerHTML=html
        const allowed=new Set('P STRONG A H2 H3 DIV TABLE THEAD TR TH TBODY TD BR UL LI CODE EM OL SPAN'.split(' '))
        for (const el of fragment.content.querySelectorAll('*')) {
          if (el.namespaceURI!=='http://www.w3.org/1999/xhtml' || !allowed.has(el.tagName)) {
            el.remove()
            continue
          }
          for (const attr of [...el.attributes]) {
            if (['class','data-label','rowspan','colspan','scope','title'].includes(attr.name)) continue
            if (el.tagName==='A' && attr.name==='href' && /^(https:|mailto:)$/.test(el.protocol)) continue
            el.removeAttribute(attr.name)
          }
        }
        node.replaceChildren(fragment.content)
      for (const link of node.querySelectorAll("a[href]")) {
        if (!["https://gpaway.cn","https://privacy.gpaway.cn"].includes(link.origin) || !["/legal/privacy","/legal/terms"].includes(link.pathname)) continue;
        const name = link.textContent.trim();
        if (["服务条款","隐私权政策"].includes(name) && !link.previousSibling?.textContent?.endsWith("《")) link.textContent = "《" + name + "》";
      }
      }
      const heading = node.querySelector('h2');
      if (heading) {
        for (const link of window.document.querySelectorAll('.terms-toc a[href="#' + CSS.escape(id) + '"]')) {
          if (link.textContent !== heading.textContent) link.textContent = heading.textContent;
        }
      }
    }
    if (updateLabel) {
      const nextLabel = '最后更新：' + formatDate.format(new Date(document.updated_at));
      if (updateLabel.textContent !== nextLabel) updateLabel.textContent = nextLabel;
    }
  }

  window.GPAwayLegalReady = (async () => {
    const response = await fetch('/api/legal-documents', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('协议加载失败');
    const { documents } = await response.json();
    const targets = { terms: 'panel-terms', privacy: 'panel-privacy', portal: 'privacy-policy-article' };
    for (const [key, id] of Object.entries(targets)) {
      const root = document.getElementById(id);
      render(root, documents[key], root?.querySelector('.terms-doc-meta'));
    }
    const modal = document.getElementById('agreement-dialog');
    if (modal) {
      const sections = modal.querySelectorAll('.agreement-full-doc');
      render(sections[0], documents.terms);
      render(sections[1], documents.privacy);
      const newest = [documents.terms, documents.privacy].filter(item => item.revision)
        .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
      if (newest) {
        const nextKicker = '最后更新：' + formatDate.format(new Date(newest.updated_at));
        const kicker = modal.querySelector('.kicker');
        if (kicker && kicker.textContent !== nextKicker) kicker.textContent = nextKicker;
      }
    }
  })().catch(() => {});
})();
