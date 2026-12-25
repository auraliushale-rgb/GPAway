(() => {
  const panel = document.getElementById('panel-legal');
  if (!panel) return;
  const form = panel.querySelector('form');
  form.querySelector('button[type=submit]').textContent = '保存并同步';
  form.querySelector('button[type=submit]').classList.add('ad-btn', 'ad-btn-solid');
  const docSelect = panel.querySelector('#legal-document');
  const sectionSelect = panel.querySelector('#legal-section');
  const source = panel.querySelector('#legal-source');
  const editor = document.createElement('div');
  editor.id = 'legal-visual-editor';
  editor.className = 'ad-record-body';
  editor.contentEditable = 'false';
  editor.setAttribute('role', 'textbox');
  editor.setAttribute('aria-label', '协议正文');
  editor.setAttribute('aria-multiline', 'true');
  const label = source.closest('label');
  label.before(editor);
  sectionSelect.closest('label').firstChild.textContent = '跳到章节';
  label.remove();
  panel.querySelector('#legal-refresh-links').parentElement.remove();
  panel.querySelector('#legal-links').remove();
  panel.querySelector('.legal-link-row').remove();

  const dialog = document.createElement('dialog');
  dialog.className = 'ad-modal legal-link-dialog';
  dialog.setAttribute('aria-labelledby', 'legal-link-title');
  dialog.innerHTML = '<form method="dialog" class="ad-card-pad"><h2 id="legal-link-title">插入超链接</h2>' +
    '<label>链接地址<input type="text" name="url" placeholder="https://…" required></label>' +
    '<p role="alert"></p><div class="ad-actions"><button class="ad-btn ad-btn-ghost" value="cancel" formnovalidate>取消</button>' +
    '<button class="ad-btn ad-btn-primary" value="apply">应用</button></div></form>';
  panel.append(dialog);
  let linkRange;

  const linkForm = dialog.querySelector('form');
  const urlInput = linkForm.elements.url;

  for (const [tab, path] of [
    ['legal','M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 M8 17h8'],
    ['authenticators','M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z M9 12l2 2 4-4']
  ]) {
    const nav = document.querySelector('[data-dash-tab="' + tab + '"]');
    if (!nav || nav.querySelector('svg')) continue;
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const shape = document.createElementNS(ns, 'path');
    shape.setAttribute('d', path);
    icon.append(shape);
    nav.prepend(icon);
  }
  const updated = panel.querySelector('#legal-updated');
  const status = panel.querySelector('#legal-status');
  const dateFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Shanghai' });
  let documents;
  let key = docSelect.value;
  let loading = false;

  /** 保留原有段落和表格，邮箱链接在编辑界面按普通文字显示。 */
  function renderBlocks(blocks) {
    editor.replaceChildren();
    for (const [id, html] of blocks) {
      const section = document.createElement('section');
      section.dataset.editorBlock = id;
      section.contentEditable = 'true';
      section.innerHTML = html;
      editor.append(section);
    }
  }

  // 保存当前选择。
  function remember() {
    if (!documents) return;
    for (const section of editor.children) {
      const id = section.dataset.editorBlock;
      if (id && Object.hasOwn(documents[key].blocks, id)) documents[key].blocks[id] = section.innerHTML;
    }
  }

  const menu = document.createElement('button');
  menu.id = 'legal-context-link';
  menu.className = 'ad-btn ad-btn-ghost';
  menu.type = 'button';
  menu.textContent = '插入超链接';
  menu.hidden = true;
  panel.append(menu);

  // 查找协议区块。
  function blockFor(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return element?.closest('[data-editor-block]');
  }

  editor.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  });
  editor.addEventListener('contextmenu', event => {
    menu.hidden = true;
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed || !selection.toString().trim()) return;
    const range = selection.getRangeAt(0);
    const block = blockFor(range.startContainer);
    if (!block?.isContentEditable || !editor.contains(block) || block !== blockFor(range.endContainer)) return;
    event.preventDefault();
    linkRange = range.cloneRange();
    menu.style.left = event.clientX + 'px';
    menu.style.top = event.clientY + 'px';
    menu.hidden = false;
    menu.style.left = Math.max(0, Math.min(event.clientX, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(event.clientY, innerHeight - menu.offsetHeight)) + 'px';
  });
  menu.addEventListener('pointerdown', event => event.preventDefault());
  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) menu.hidden = true;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') menu.hidden = true;
  });
  menu.addEventListener('click', () => {
    menu.hidden = true;
    urlInput.value = '';
    dialog.querySelector('[role=alert]').textContent = '';
    dialog.showModal();
  });
  linkForm.addEventListener('submit', event => {
    if (event.submitter?.value !== 'apply') return;
    event.preventDefault();
    const url = urlInput.value.trim();
    const relative = /^\/(?![\/\\])[^\s]*$|^#[^\s]+$/.test(url);
    if (!relative && !/^https?:\/\/[^\s/\\]+[^\s\\]*$|^mailto:[^\s@]+@[^\s@]+$/i.test(url)) {
      dialog.querySelector('[role=alert]').textContent = '请输入有效的链接地址。';
      return;
    }
    const block = linkRange && blockFor(linkRange.startContainer);
    if (!block?.isContentEditable || !editor.contains(block)) {
      dialog.close();
      return;
    }
    dialog.close();
    block.focus();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(linkRange);
    document.execCommand('createLink', false, url);
    remember();
  });
  editor.addEventListener('paste', event => {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
  });
  editor.addEventListener('drop', event => event.preventDefault());

  /** 加载当前文档的章节选项与服务器更新时间。 */
  function picker(select) {
    const label = select.closest('label');
    const title = label.textContent.slice(0, label.firstChild.length).trim();
    const details = document.createElement('details');
    details.className = 'legal-picker';
    const summary = document.createElement('summary');
    const list = document.createElement('div');
    details.append(summary, list);
    select.hidden = true;
    const wrapper = document.createElement('div');
    label.after(wrapper);
    wrapper.append(label, details);
    label.removeAttribute('for');
    // 关闭当前界面。
    function close() {
      details.open = false;
      summary.focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', event => {
      if (!details.contains(event.target)) details.open = false;
    });
    details.addEventListener('keydown', event => {
      if (event.key === 'Escape') close();
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        details.open = true;
        const index = [...list.children].indexOf(document.activeElement);
        const next = index < 0 ? select.selectedIndex : index + (event.key === 'ArrowDown' ? 1 : -1);
        list.children[(next + list.children.length) % list.children.length]?.focus();
      }
    });
    details.addEventListener('focusout', event => {
      if (event.relatedTarget && !details.contains(event.relatedTarget)) details.open = false;
    });
    // 刷新当前数据。
    function refresh() {
      summary.textContent = select.selectedOptions[0]?.text || '';
      summary.setAttribute('aria-label', title + ' ' + summary.textContent);
      list.replaceChildren(...Array.from(select.options, option => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = option.text;
        button.setAttribute('aria-pressed', String(option.selected));
        // 选中协议并通知原生下拉框。
        button.onclick = () => {
          if (select.disabled) return;
          close();
          select.value = option.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        };
        return button;
      }));
    }
    select.addEventListener('change', refresh);
    return refresh;
  }
  const refreshDocument = picker(docSelect);
  const refreshSection = picker(sectionSelect);

  const notice = document.createElement('div');
  notice.innerHTML = '<label><input type="checkbox"> 通知已有用户（生效日前首次登录时发送一次）</label>' +
    '<div hidden><label>生效日期（北京时间）<input type="date"></label>' +
    '<label>更新摘要<input type="text" maxlength="300"></label></div>';
  const publish = form.querySelector('button[type=submit]').parentElement;
  publish.classList.add('legal-publish');
  notice.className = 'legal-notice';
  publish.prepend(notice);
  const [notify, effective, summary] = notice.querySelectorAll('input');
  // 响应选择变化。
  notify.onchange = () => {
    notice.lastElementChild.hidden = !notify.checked;
    effective.required = summary.required = notify.checked;
  };

  // 选择待编辑文档。
  function selectDocument() {
    key = docSelect.value;
    notice.hidden = key !== 'terms';
    notify.checked = false;
    effective.value = summary.value = '';
    notify.onchange();
    const data = documents[key];
    const numbers = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];
    const chapters = Object.entries(data.blocks).map(([id, html]) => {
      const heading = new DOMParser().parseFromString(html, 'text/html').querySelector('h2');
      const title = id === 'intro' ? '开头说明' : (heading?.textContent.trim() || id);
      const number = numbers.indexOf(title.split('、')[0]);
      return { id, html, title, order: id === 'intro' ? -1 : number < 0 ? Infinity : number };
    }).sort((a, b) => a.order - b.order);
    sectionSelect.replaceChildren(...chapters.map(({ title, id }) => new Option(title, id)));
    refreshDocument();
    refreshSection();
    renderBlocks(chapters.map(({ id, html }) => [id, html]));
    editor.scrollTop = 0;
    updated.textContent = '最后更新 ' + dateFormat.format(new Date(data.updated_at)) + ' (UTC+8)';
  }

  // 加载当前数据。
  async function load() {
    if (documents || loading) return;
    loading = true;
    panel.querySelector('#legal-retry').hidden = true;
    status.textContent = '正在读取协议…';
    try {
      const response = await fetch('/api/legal-documents', { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('无法读取协议，请重试。');
      ({ documents } = await response.json());
      selectDocument();
      form.hidden = false;
      status.textContent = '';
    } catch (error) {
      status.textContent = error.message;
      panel.querySelector('#legal-retry').hidden = false;
    }
    finally { loading = false; }
  }

  docSelect.addEventListener('change', () => { remember(); selectDocument(); });
  sectionSelect.addEventListener('change', () => {
    const target = editor.children[sectionSelect.selectedIndex];
    if (target) editor.scrollTop += target.getBoundingClientRect().top - editor.getBoundingClientRect().top;
  });
  panel.querySelector('#legal-retry').addEventListener('click', load);
  form.addEventListener('submit', window.gpAction(async event => {
    event.preventDefault();
    remember();
    const publishKey = key;
    const data = documents[publishKey];
    const inputs = [...form.elements];
    inputs.forEach(input => { input.disabled = true; });
    editor.querySelectorAll('[data-editor-block]').forEach(section => { section.contentEditable = 'false'; });
    status.textContent = '正在发布…';
    try {
      const response = await fetch('/api/legal-documents', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: publishKey, revision: data.revision, blocks: data.blocks,
          emailNotice: publishKey === 'terms' && notify.checked ?
            { effective_date: effective.value, summary: summary.value.trim() } : null }),
        signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '发布失败，请重试。');
      documents[publishKey] = result.document;
      selectDocument();
      status.textContent = '已发布。公开页面和登录协议将使用新内容。';
    } catch (error) { status.textContent = error.message; }
    finally {
      inputs.forEach(input => { input.disabled = false; });
      editor.querySelectorAll('[data-editor-block]').forEach(section => { section.contentEditable = 'true'; });
    }
  }));
  panel.querySelector('#legal-retry').hidden = true;
  window.GPAwayAdminLegalLoad = load;
})();
