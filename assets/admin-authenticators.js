(() => {
  const panel = document.getElementById('panel-authenticators');
  if (!panel) return;
  const list = panel.querySelector('#authenticator-list');
  const status = panel.querySelector('#authenticator-status');
  const previous = panel.querySelector('#authenticator-prev');
  const next = panel.querySelector('#authenticator-next');
  const reloadBtn = panel.querySelector('#authenticator-reload');
  if (previous) previous.hidden = true;
  if (next) next.hidden = true;
  const dialog = panel.querySelector('dialog');
  const dialogTitle = dialog.querySelector('h2');
  const dialogDesc = dialog.querySelector('#authenticator-dialog-desc') || dialog.querySelector('p');
  const form = dialog.querySelector('form');
  const alertBox = dialog.querySelector('[role=alert]');
  dialog.classList.add('ad-modal');

  const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' });
  let offset = 0;
  let requestId = 0;
  let choice;
  let pending = false;
  let loadedAt = 0;

  // 切换加载状态。
  function setLoading(flag) {
    window.GPAwayAdminSetPanelLoading?.(panel, Boolean(flag));
  }

  // 创建页面元素。
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null && text !== '') node.textContent = text;
    return node;
  }

  // 创建操作按钮。
  function button(label, row, operation, device = null) {
    const style = operation === 'remove' ? 'ad-btn ad-btn-danger ad-btn-sm' : 'ad-btn ad-btn-sm';
    const node = element('button', style, label);
    node.type = 'button';
    node.addEventListener('click', () => {
      choice = { row, operation, device };
      dialogTitle.textContent = operation === 'disable' ? '关闭登录动态验证' : '移除动态验证器';
      if (dialogDesc) {
        dialogDesc.textContent = operation === 'disable'
          ? '将关闭 ' + row.email + ' 的登录动态验证，已绑定的验证器仍保留。'
          : '将移除 ' + row.email + ' 的「' + (gpDisplayDevice(device.label) || '动态验证器') + '」。移除最后一个验证器也会关闭登录动态验证。';
      }
      form.reset();
      if (alertBox) alertBox.textContent = '';
      dialog.showModal();
    });
    return node;
  }

  // 渲染当前视图。
  function render(rows) {
    list.replaceChildren();
    if (!rows.length) {
      list.append(element('p', 'ad-empty', '暂无已绑定动态验证器的账号。'));
      return;
    }
    for (const row of rows) {
      const card = element('details', 'ad-list-item authenticator-record', '');
      const summary = element('summary', 'ad-list-row', '');
      const main = element('span', 'ad-row-main', '');
      main.append(element('span', 'ad-row-title', row.email || row.user_id));

      const right = element('span', 'ad-row-right', '');
      const statusBadge = element('span', 'ad-pill-box ' + (row.enabled ? 'ad-pill-green' : 'ad-pill-amber'), '');
      statusBadge.append(element('span', 'ad-dot ' + (row.enabled ? 'ad-dot-green' : 'ad-dot-amber'), ''));
      statusBadge.append(document.createTextNode(row.enabled ? '已开启' : '已关闭'));
      right.append(statusBadge);
      summary.append(main, right);
      card.append(summary);

      const detail = element('div', 'ad-card-pad', '');
      const devices = Array.isArray(row.authenticators) ? row.authenticators : [];
      const items = element('ul', 'auth-device-list', '');

      devices.forEach((device, idx) => {
        const item = element('li', 'auth-device-row', '');
        const bound = device.createdAt && Number.isFinite(Date.parse(device.createdAt))
          ? date.format(new Date(device.createdAt)) : '时间未记录';
        const metaText = [gpDisplayDevice(device.label) || '动态验证器', device.provider || '未知类型', bound].join(' · ');
        item.append(element('span', 'auth-device-meta', metaText));

        const actions = element('div', 'auth-device-actions', '');
        if (devices.length === 1 && row.enabled && idx === 0) {
          actions.append(button('关闭验证', row, 'disable'));
        }
        if (device.id) actions.append(button('移除', row, 'remove', device));
        if (actions.childElementCount) item.append(actions);
        items.append(item);
      });

      detail.append(items);
      if (devices.length > 1 && row.enabled) {
        const foot = element('div', 'auth-group-actions', '');
        foot.append(button('关闭登录动态验证', row, 'disable'));
        detail.append(foot);
      }
      card.append(detail);
      list.append(card);
    }
  }

  // 加载当前数据。
  async function load() {
    const stamp = ++requestId;
    pending = true;
    status.textContent = '';
    setLoading(true);
    if (reloadBtn) reloadBtn.disabled = true;
    if (previous) previous.disabled = true;
    if (next) next.disabled = true;
    try {
      const response = await fetch('/api/admin-authenticators?offset=' + offset, { signal: AbortSignal.timeout(10000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '无法读取列表。');
      if (stamp !== requestId) return;
      const rows = Array.isArray(result.rows) ? result.rows.slice() : [];
      let more = result.hasMore;
      let pageOffset = offset + 50;
      while (more) {
        const pageResponse = await fetch('/api/admin-authenticators?offset=' + pageOffset, { signal: AbortSignal.timeout(10000) });
        const pageData = await pageResponse.json();
        if (!pageResponse.ok) throw new Error(pageData.error || '无法读取列表。');
        rows.push(...(Array.isArray(pageData.rows) ? pageData.rows : []));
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
      status.textContent = '';
    } catch (error) {
      if (stamp === requestId) {
        status.textContent = error.message || '读取失败，请点击右上角刷新。';
      }
    } finally {
      if (stamp === requestId) {
        pending = false;
        setLoading(false);
        if (reloadBtn) reloadBtn.disabled = false;
      }
    }
  }

  if (previous) previous.addEventListener('click', () => { offset = Math.max(0, offset - 50); load(); });
  if (next) next.addEventListener('click', () => { offset += 50; load(); });
  if (reloadBtn) reloadBtn.addEventListener('click', load);
  panel.querySelector('#authenticator-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', ev => { if (ev.target === dialog) dialog.close(); });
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
    } catch (error) {
      if (alertBox) alertBox.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  }));
  dialog.addEventListener('close', () => { if (alertBox) alertBox.textContent = ''; });

  // 确保数据已加载。
  function ensureLoaded() {
    if (!pending && Date.now() - loadedAt > 30000) return load();
  }
  window.GPAwayAdminAuthenticatorsLoad = ensureLoaded;

  const dashboard = document.getElementById('admin-dashboard-section');
  // 响应页面可见性变化。
  function onVisibility() {
    if (!dashboard || dashboard.hidden) {
      requestId++;
      pending = false;
      loadedAt = 0;
      setLoading(false);
      list.replaceChildren();
      return;
    }
    if (!panel.hidden) ensureLoaded();
  }
  if (dashboard) {
    new MutationObserver(onVisibility).observe(dashboard, { attributes: true, attributeFilter: ['hidden'] });
  }
  onVisibility();
})();

// 格式化设备名称。
function gpDisplayDevice(label) {
  return /^(?:Windows 电脑|Linux 设备|Mac 电脑|Macintosh|macOS 电脑|Windows PC|Mac)(?:[ ·-]+(?:Chrome|Edge|Firefox|Safari))?$/i.test(label) ? '动态验证器' : label;
}
