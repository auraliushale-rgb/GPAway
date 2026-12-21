(() => {
  const panel = document.getElementById('panel-authenticators');
  if (!panel) return;
  const list = panel.querySelector('#authenticator-list');
  const status = panel.querySelector('#authenticator-status');
  const previous = panel.querySelector('#authenticator-prev');
  const next = panel.querySelector('#authenticator-next');
  previous.hidden = next.hidden = true;
  const dialog = panel.querySelector('dialog');
  const form = dialog.querySelector('form');
  list.classList.add('ad-card');
  dialog.classList.add('ad-modal');
  form.classList.add('ad-template-plain');
  form.elements.reason.classList.add('ad-template-body-input');
  const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' });
  let offset = 0;
  let requestId = 0;
  let choice;
  let pending = false;
  let loadedAt = 0;
  const retry = panel.querySelector('#authenticator-reload');
  retry.textContent = '重试';
  retry.parentElement.hidden = true;

  /** 用文本节点显示绑定资料，不将用户输入拼成 HTML。 */
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }

  function button(label, row, operation, device = null) {
    const style = operation === 'remove' ? 'ad-btn-danger' : 'ad-btn-ghost';
    const node = element('button', 'ad-btn ' + style + ' ad-btn-sm', label);
    node.type = 'button';
    node.addEventListener('click', () => {
      choice = { row, operation, device };
      dialog.querySelector('h2').textContent = label;
      dialog.querySelector('p').textContent = operation === 'disable'
        ? '将关闭 ' + row.email + ' 的登录动态验证，已绑定的验证器仍保留。'
        : '将移除 ' + row.email + ' 的「' + (gpDisplayDevice(device.label) || '动态验证器') + '」。移除最后一个验证器也会关闭登录动态验证。';
      form.reset();
      dialog.showModal();
    });
    return node;
  }

  function render(rows) {
    list.replaceChildren();
    if (!rows.length) list.append(element('p', 'ad-empty', '本页没有已绑定的验证器。'));
    for (const row of rows) {
      const card = element('details', 'ad-list-item authenticator-record', '');
      const summary = element('summary', 'ad-list-row', '');
      const main = element('span', 'ad-row-main', '');
      main.append(element('span', 'ad-row-title', row.email || row.user_id));
      const right = element('span', 'ad-row-right', '');
      const statusBadge = element('span', 'ad-status ' + (row.enabled ? 'ad-status-green' : 'ad-status-amber'), '');
      statusBadge.append(element('span', 'ad-dot ' + (row.enabled ? 'ad-dot-green' : 'ad-dot-amber'), ''));
      statusBadge.append(document.createTextNode(row.enabled ? '已开启' : '已关闭'));
      const chevron = element('span', 'ad-chevron', '›');
      chevron.setAttribute('aria-hidden', 'true');
      right.append(statusBadge, chevron);
      summary.append(main, right);
      card.append(summary);

      const detail = element('div', 'ad-card-pad', '');
      detail.append(element('p', 'ad-row-sub', (row.authenticators || []).length + ' 个验证器'));
      const items = element('ul', '', '');
      for (const device of row.authenticators || []) {
        const item = element('li', '', '');
        const bound = device.createdAt && Number.isFinite(Date.parse(device.createdAt))
          ? date.format(new Date(device.createdAt)) : '时间未记录';
        item.append(element('span', '', [gpDisplayDevice(device.label) || '动态验证器', device.provider || '未知类型', bound].join(' · ')));
        if (device.id) item.append(button('移除', row, 'remove', device));
        items.append(item);
      }
      detail.append(items);
      if (row.enabled) detail.append(button('关闭登录动态验证', row, 'disable'));
      card.append(detail);
      list.append(card);
    }
  }

  async function load() {
    const stamp = ++requestId;
    pending = true;
    retry.parentElement.hidden = true;
    status.textContent = list.childElementCount ? '' : '加载中…';
    previous.disabled = next.disabled = true;
    try {
      const response = await fetch('/api/admin-authenticators?offset=' + offset, { signal: AbortSignal.timeout(10000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '无法读取列表。');
      if (stamp !== requestId) return;
      const rows = result.rows;
      if (result.hasMore && !list.childElementCount) render(rows);
      let more = result.hasMore;
      let pageOffset = offset + 50;
      while (more) {
        const pageResponse = await fetch('/api/admin-authenticators?offset=' + pageOffset, { signal: AbortSignal.timeout(10000) });
        const pageData = await pageResponse.json();
        if (!pageResponse.ok) throw new Error(pageData.error || '无法读取列表。');
        rows.push(...pageData.rows);
        more = pageData.hasMore;
        pageOffset += 50;
        if (stamp !== requestId) return;
      }
      const expanded = new Set([...list.querySelectorAll('details[open] .ad-row-title')].map(node => node.textContent));
      render(rows);
      for (const title of list.querySelectorAll('.ad-row-title')) {
        if (expanded.has(title.textContent)) title.closest('details').open = true;
      }
      loadedAt = Date.now();
      previous.disabled = offset === 0;
      next.disabled = !result.hasMore;
      status.textContent = '';
    } catch (error) { if (stamp === requestId) {
        status.textContent = error.message;
        retry.parentElement.hidden = false;
      }
    } finally {
      if (stamp === requestId) pending = false;
    }
  }

  previous.addEventListener('click', () => { offset = Math.max(0, offset - 50); load(); });
  next.addEventListener('click', () => { offset += 50; load(); });
  panel.querySelector('#authenticator-reload').addEventListener('click', load);
  panel.querySelector('#authenticator-cancel').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', window.gpAction(async event => {
    event.preventDefault();
    const selected = choice;
    if (!selected) return;
    const submit = form.querySelector('button[type=submit]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const response = await fetch('/api/admin-authenticators', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          userId: selected.row.user_id, operation: selected.operation, id: selected.device?.id,
          expectedAt: selected.row.updated_at, reason: form.elements.reason.value
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '操作失败。');
      dialog.close();
      await load();
      if (!status.textContent) status.textContent = '操作已完成并记录。';
    } catch (error) { dialog.querySelector('[role=alert]').textContent = error.message; }
    finally { submit.disabled = false; }
  }));
  dialog.addEventListener('close', () => { dialog.querySelector('[role=alert]').textContent = ''; });
  function ensureLoaded() {
    if (!pending && Date.now() - loadedAt > 30000) return load();
  }
  window.GPAwayAdminAuthenticatorsLoad = ensureLoaded;
  const dashboard = document.getElementById('admin-dashboard-section');
  function onVisibility() {
    if (dashboard.hidden) {
      requestId++;
      pending = false;
      loadedAt = 0;
      list.replaceChildren();
      return;
    }
    ensureLoaded();
    window.GPAwayAdminLegalLoad?.();
  }
  new MutationObserver(onVisibility).observe(dashboard, { attributes: true, attributeFilter: ['hidden'] });
  onVisibility();
})();


function gpDisplayDevice(label){return /^(?:Windows 电脑|Linux 设备|Mac 电脑|Macintosh|macOS 电脑|Windows PC|Mac)(?:[ ·-]+(?:Chrome|Edge|Firefox|Safari))?$/i.test(label)?'动态验证器':label}
