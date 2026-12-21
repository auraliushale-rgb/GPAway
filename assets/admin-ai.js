(() => {
  const panel = document.getElementById('panel-ai');
  if (!panel) return;

  const listView = document.getElementById('ai-list-view');
  const detailView = document.getElementById('ai-detail-view');
  const statusEl = document.getElementById('ai-status');
  const listEl = document.getElementById('ai-accounts-list');
  const recentLogsWrap = document.getElementById('ai-recent-logs-wrap');
  const searchInput = document.getElementById('ai-search-input');
  const reloadBtn = document.getElementById('ai-reload-btn');
  const backBtn = document.getElementById('btn-back-ai');
  const detailReloadBtn = document.getElementById('ai-detail-reload-btn');

  const kpiCalls = document.getElementById('ai-kpi-calls');
  const kpiCallsSub = document.getElementById('ai-kpi-calls-sub');
  const kpiTokens = document.getElementById('ai-kpi-tokens');
  const kpiTokensSub = document.getElementById('ai-kpi-tokens-sub');
  const kpiAccounts = document.getElementById('ai-kpi-accounts');
  const kpiAccountsSub = document.getElementById('ai-kpi-accounts-sub');
  const kpiSpecial = document.getElementById('ai-kpi-special');
  const kpiSpecialSub = document.getElementById('ai-kpi-special-sub');

  const detailHeading = document.getElementById('ai-detail-email-heading');
  const detailBadges = document.getElementById('ai-detail-badges');
  const detailInfoWrap = document.getElementById('ai-detail-info-wrap');
  const detailLogsEl = document.getElementById('ai-detail-logs');

  const inlineForm = document.getElementById('ai-quota-form');
  const inlineLimitWrap = document.getElementById('ai-inline-limit-wrap');
  const inlineLimitInput = document.getElementById('ai-inline-limit-input');
  const inlineResetCheck = document.getElementById('ai-inline-reset-today');
  const inlineNoteInput = document.getElementById('ai-inline-note');
  const inlineSaveBtn = document.getElementById('ai-inline-save-btn');
  const inlineModeBtns = [...panel.querySelectorAll('[data-ai-inline-mode]')];
  const inlinePresetBtns = [...panel.querySelectorAll('[data-ai-inline-preset]')];

  const modal = document.getElementById('ai-quota-dialog');
  const modalTitle = document.getElementById('ai-quota-dialog-title');
  const modalSub = document.getElementById('ai-quota-dialog-sub');
  const modalForm = document.getElementById('ai-quota-dialog-form');
  const modalLimitWrap = document.getElementById('ai-modal-limit-wrap');
  const modalLimitInput = document.getElementById('ai-modal-limit-input');
  const modalResetCheck = document.getElementById('ai-modal-reset-today');
  const modalNoteInput = document.getElementById('ai-modal-note');
  const modalError = document.getElementById('ai-modal-error');
  const modalCancelBtn = document.getElementById('ai-modal-cancel');
  const modalSaveBtn = document.getElementById('ai-modal-save');
  const modalModeBtns = [...modal.querySelectorAll('[data-ai-modal-mode]')];
  const modalPresetBtns = [...modal.querySelectorAll('[data-ai-modal-preset]')];

  const toastEl = document.getElementById('ad-toast');
  let toastTimer = null;
  let searchTimer = null;
  let state = { totals: null, accounts: [], recentLogs: [] };
  let activeFilter = 'all';
  let queryText = '';
  let loadedAt = 0;
  let logsLoaded = false;
  let logsLoading = false;
  let dirtyOverview = false;
  let pending = false;
  let listSeq = 0;
  let detailSeq = 0;
  let currentUserId = null;
  let inlineMode = 'default';
  let modalMode = 'default';
  let modalTarget = null;

  function showToast(msg, isError = false) {
    if (!msg || !toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.toggle('is-error', Boolean(isError));
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2800);
  }

  function esc(str) {
    return String(str ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function fmtUid(id) {
    if (typeof window.GPAwayFormatUserId === 'function') return window.GPAwayFormatUserId(id);
    const hex = String(id || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
    if (hex.length < 8) return hex ? `UID-${hex}` : 'UID-—';
    return `UID-${hex.slice(0, 4)}-${hex.slice(-4)}`;
  }

  function copyUid(uid) {
    const label = fmtUid(uid);
    if (typeof window.GPAwayCopyText === 'function') {
      window.GPAwayCopyText(label, `已复制 ${label}`);
      return;
    }
    navigator.clipboard?.writeText(label).then(() => showToast(`已复制 ${label}`)).catch(() => {});
  }

  function fmtInt(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return '0';
    return Math.trunc(num).toLocaleString('zh-CN');
  }

  function fmtLatency(ms) {
    const num = Number(ms);
    if (!Number.isFinite(num) || ms === null || ms === undefined) return '—';
    if (num >= 1000) return (num / 1000).toFixed(2) + ' s';
    return Math.round(num) + ' ms';
  }

  function syncPath(path, push = true) {
    if (location.pathname === path && !location.hash) return;
    if (push) history.pushState(null, '', path);
    else history.replaceState(null, '', path);
  }

  function tierTagHtml(acc) {
    if (acc.subscriptionTier === 'pro') return '<span class="ad-tag ad-tier-pro">Pro</span>';
    if (acc.subscriptionTier === 'plus') return '<span class="ad-tag ad-tier-plus">Plus</span>';
    if (acc.hasPro) return '<span class="ad-tag ad-tier-pro">Pro</span>';
    return '';
  }

  function defaultLimitLabel(acc) {
    if (Number.isInteger(acc.tierDefaultLimit)) return acc.tierDefaultLimit;
    if (acc.subscriptionTier === 'pro') return 300;
    if (acc.subscriptionTier === 'plus') return 100;
    return 30;
  }

  function defaultProLimitLabel(acc) {
    if (Number.isInteger(acc.tierProLimit)) return acc.tierProLimit;
    if (acc.subscriptionTier === 'pro') return 50;
    if (acc.subscriptionTier === 'plus') return 15;
    if (acc.hasPro) return 50;
    return 3;
  }

  function syncDefaultButtonText(btns, acc) {
    const def = defaultLimitLabel(acc);
    btns.forEach(btn => {
      const val = btn.dataset.aiInlineMode || btn.dataset.aiModalMode;
      if (val === 'default') btn.textContent = `默认 ${fmtInt(def)} 次/日`;
    });
  }

  function quotaStatusHtml(acc) {
    if (acc.unlimited) {
      return '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>无限</span>';
    }
    if (acc.dailyLimit !== null) {
      const exhausted = acc.todayRemaining === 0;
      const cls = exhausted ? 'ad-status-red' : 'ad-status-amber';
      const dot = exhausted ? 'ad-dot-red' : 'ad-dot-amber';
      return `<span class="ad-status ${cls}"><span class="ad-dot ${dot}"></span>${fmtInt(acc.dailyLimit)} 次/日</span>`;
    }
    const def = defaultLimitLabel(acc);
    if (acc.todayRemaining === 0) {
      return `<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>${fmtInt(def)} 次/日 · 已用完</span>`;
    }
    return `<span class="ad-status"><span class="ad-dot"></span>默认 ${fmtInt(def)} 次/日</span>`;
  }

  function logStatusHtml(status, label) {
    if (status === 'ok') {
      return `<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>${esc(label || '成功')}</span>`;
    }
    if (status === 'filtered' || status === 'funds' || status === 'error') {
      return `<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>${esc(label || status)}</span>`;
    }
    return `<span class="ad-status ad-status-amber"><span class="ad-dot ad-dot-amber"></span>${esc(label || status)}</span>`;
  }

  function setModeButtons(mode, btns, wrapEl, inputEl) {
    btns.forEach(btn => {
      const val = btn.dataset.aiInlineMode || btn.dataset.aiModalMode;
      const active = val === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    wrapEl.hidden = mode !== 'custom';
    if (mode === 'custom' && inputEl && !inputEl.value.trim()) inputEl.value = '30';
  }

  function renderKpis() {
    const t = state.totals || {};
    kpiCalls.textContent = fmtInt(t.totalCalls);
    kpiCallsSub.textContent = `今日 ${fmtInt(t.todayCalls)} · 异常 ${fmtInt(t.errorCalls)}`;
    kpiTokens.textContent = fmtInt(t.totalTokens);
    kpiTokensSub.textContent = `入 ${fmtInt(t.promptTokens)} · 出 ${fmtInt(t.completionTokens)}`;
    kpiAccounts.textContent = fmtInt(t.activeAccounts);
    kpiAccountsSub.textContent = `共 ${fmtInt(t.totalAccounts)} 账号`;
    kpiSpecial.textContent = fmtInt((t.unlimitedAccounts || 0) + (t.customAccounts || 0));
    kpiSpecialSub.textContent = `无限 ${fmtInt(t.unlimitedAccounts)} · 自定义 ${fmtInt(t.customAccounts)}`;
  }

  function buildLogsTableHtml(logs, showEmail) {
    if (!logs || !logs.length) {
      return '<div class="ad-empty">暂无模型调用记录</div>';
    }
    return `
      <div class="ad-table-wrap">
        <table class="ad-table">
          <thead>
            <tr>
              <th>时间</th>
              ${showEmail ? '<th>账号</th>' : ''}
              <th>模型</th>
              <th>Token</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            ${logs.map(l => {
              const shortModel = l.model === 'deepseek-v4-pro' ? 'Pro' : 'Flash';
              const meta = [
                `思考${l.effortLabel || '关'}`,
                l.online ? '联网' : '',
                l.hasScan ? '截图' : ''
              ].filter(Boolean).join(' · ');
              return `
                <tr>
                  <td style="white-space:nowrap;">${esc(l.createdAtFormatted || '—')}</td>
                  ${showEmail ? `<td><div class="ad-cell-primary">${esc(l.email || '—')}</div></td>` : ''}
                  <td>
                    <div class="ad-cell-primary">${esc(shortModel)}</div>
                    <div class="ad-cell-sub">${esc(meta)}</div>
                  </td>
                  <td style="white-space:nowrap;">
                    <div class="ad-cell-primary">${fmtInt(l.totalTokens)}</div>
                    <div class="ad-cell-sub">${fmtInt(l.promptTokens)} / ${fmtInt(l.completionTokens)}</div>
                  </td>
                  <td style="white-space:nowrap;">
                    <div>${logStatusHtml(l.status, l.statusLabel)}</div>
                    <div class="ad-cell-sub">${esc(fmtLatency(l.latencyMs))}</div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  async function loadRecentLogs(force = false) {
    if (logsLoading) return;
    if (logsLoaded && !force) return;
    logsLoading = true;
    recentLogsWrap.innerHTML = '<div class="ad-empty" role="status">加载调用流水…</div>';
    try {
      const res = await fetch('/api/admin?action=ai-recent-logs&limit=50', {
        credentials: 'include',
        signal: AbortSignal.timeout(12000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '无法读取调用流水。');
      state.recentLogs = Array.isArray(data.recentLogs) ? data.recentLogs : [];
      logsLoaded = true;
      renderList();
    } catch (err) {
      recentLogsWrap.innerHTML = `<div class="ad-empty">${esc(err.message || '流水加载失败')}</div>`;
    } finally {
      logsLoading = false;
    }
  }

  function renderList() {
    const showRecent = activeFilter === 'recent';
    listEl.hidden = showRecent;
    recentLogsWrap.hidden = !showRecent;

    if (showRecent) {
      if (!logsLoaded && !logsLoading) {
        loadRecentLogs(false);
        return;
      }
      if (logsLoading) return;
      const logs = (state.recentLogs || []).filter(l => {
        if (!queryText) return true;
        const hay = `${l.email || ''} ${fmtUid(l.userId)} ${l.modelLabel || ''} ${l.statusLabel || ''}`.toLowerCase();
        return hay.includes(queryText);
      });
      recentLogsWrap.innerHTML = buildLogsTableHtml(logs, true);
      return;
    }

    const list = (state.accounts || []).filter(acc => {
      if (activeFilter === 'used' && acc.totalCalls <= 0 && acc.todayUsed <= 0 && (acc.todayProUsed || 0) <= 0) return false;
      if (activeFilter === 'special' && !acc.unlimited && acc.dailyLimit === null) return false;
      if (queryText) {
        const hay = `${acc.email || ''} ${fmtUid(acc.userId)} ${acc.quotaNote || ''} ${acc.userId || ''}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    });

    if (!list.length) {
      listEl.innerHTML = '<div class="ad-empty">暂无匹配的账号记录</div>';
      return;
    }

    listEl.innerHTML = '';
    list.forEach(acc => {
      const item = document.createElement('div');
      item.className = 'ad-list-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ad-list-row';
      const uidLabel = fmtUid(acc.userId);
      const todayTotal = (acc.todayUsed || 0) + (acc.todayProUsed || 0);
      let subHtml;
      if (acc.totalCalls <= 0 && todayTotal <= 0) {
        subHtml = `<span class="ad-uid-inline">${esc(uidLabel)}</span><span>暂无调用</span>`;
      } else {
        subHtml = [
          `<span class="ad-uid-inline">${esc(uidLabel)}</span>`,
          `<span class="ad-col-stat">累计 ${fmtInt(acc.totalCalls)} 次</span>`,
          `<span class="ad-col-stat">今日 ${fmtInt(todayTotal)} 次</span>`,
          `<span class="ad-col-meta">${fmtInt(acc.totalTokens)} tokens</span>`,
          `<span>${esc(acc.lastCallAtFormatted || '—')}</span>`
        ].join('');
      }
      btn.innerHTML = `
        <span class="ad-row-main">
          <span class="ad-row-title">${esc(acc.email)}</span>
          <span class="ad-row-sub">${subHtml}</span>
        </span>
        <span class="ad-row-right">${tierTagHtml(acc)}${quotaStatusHtml(acc)}<span class="ad-chevron" aria-hidden="true">›</span></span>`;
      btn.addEventListener('click', () => openUserDetail(acc.userId, true));
      item.appendChild(btn);

      const actionSlot = document.createElement('div');
      actionSlot.className = 'ad-list-del-slot';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'ad-btn ad-btn-sm';
      editBtn.textContent = '调整配额';
      editBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        openQuotaModal(acc);
      });
      actionSlot.appendChild(editBtn);
      item.appendChild(actionSlot);

      listEl.appendChild(item);
    });
  }

  function openQuotaModal(acc) {
    modalTarget = acc;
    const def = defaultLimitLabel(acc);
    const proDef = defaultProLimitLabel(acc);
    modalTitle.textContent = '调整 AI 调用配额';
    modalSub.textContent = acc.unlimited
      ? `${acc.email} · ${fmtUid(acc.userId)} · 今日 Flash ${fmtInt(acc.todayUsed)} / Pro ${fmtInt(acc.todayProUsed || 0)}（无限）`
      : `${acc.email} · ${fmtUid(acc.userId)} · 今日 Flash ${fmtInt(acc.todayUsed)}/${fmtInt(acc.effectiveLimit || def)} · Pro ${fmtInt(acc.todayProUsed || 0)}/${fmtInt(proDef)}`;
    modalMode = acc.quotaMode || 'default';
    modalLimitInput.value = acc.dailyLimit !== null ? String(acc.dailyLimit) : String(def);
    modalResetCheck.checked = false;
    modalNoteInput.value = acc.quotaNote || '';
    modalError.textContent = '';
    syncDefaultButtonText(modalModeBtns, acc);
    setModeButtons(modalMode, modalModeBtns, modalLimitWrap, modalLimitInput);
    modal.showModal();
  }

  function populateInlineQuota(acc) {
    const def = defaultLimitLabel(acc);
    inlineMode = acc.quotaMode || 'default';
    inlineLimitInput.value = acc.dailyLimit !== null ? String(acc.dailyLimit) : String(def);
    inlineResetCheck.checked = false;
    inlineNoteInput.value = acc.quotaNote || '';
    syncDefaultButtonText(inlineModeBtns, acc);
    setModeButtons(inlineMode, inlineModeBtns, inlineLimitWrap, inlineLimitInput);
  }

  function renderDetailSummary(acc) {
    detailHeading.textContent = acc.email;
    const tierBadge = tierTagHtml(acc);
    detailBadges.innerHTML = `${quotaStatusHtml(acc)} ${tierBadge}`;

    const uidLabel = fmtUid(acc.userId);
    const proDef = defaultProLimitLabel(acc);
    const todayMeta = acc.unlimited
      ? `今日已用 Flash ${fmtInt(acc.todayUsed)} 次 · Pro ${fmtInt(acc.todayProUsed || 0)} 次（无限）`
      : `今日 Flash ${fmtInt(acc.todayUsed)}/${fmtInt(acc.effectiveLimit)}（剩 ${fmtInt(acc.todayRemaining)}） · Pro ${fmtInt(acc.todayProUsed || 0)}/${fmtInt(proDef)}（剩 ${fmtInt(acc.todayProRemaining ?? proDef)}）`;
    const noteMeta = acc.quotaNote ? `<span>备注：<strong>${esc(acc.quotaNote)}</strong></span>` : '';
    const updatedMeta = acc.quotaUpdatedAtFormatted ? `<span>配额更新：<strong>${esc(acc.quotaUpdatedAtFormatted)}</strong></span>` : '';

    detailInfoWrap.innerHTML = `
      <div class="ad-stat-grid">
        <div class="ad-stat-card">
          <small>总调用次数</small>
          <strong>${fmtInt(acc.totalCalls)}</strong>
          <span class="ad-stat-sub">Flash ${fmtInt(acc.flashCalls)} · Pro ${fmtInt(acc.proCalls)}</span>
        </div>
        <div class="ad-stat-card">
          <small>累计 Token</small>
          <strong>${fmtInt(acc.totalTokens)}</strong>
          <span class="ad-stat-sub">入 ${fmtInt(acc.promptTokens)} · 出 ${fmtInt(acc.completionTokens)}</span>
        </div>
        <div class="ad-stat-card">
          <small>最近调用</small>
          <strong>${esc(acc.lastCallAtFormatted || '暂未调用')}</strong>
          <span class="ad-stat-sub">异常 ${fmtInt(acc.errorCalls)} 次</span>
        </div>
      </div>
      <div class="ad-meta-strip">
        <span>编号：<button type="button" class="ad-uid-badge" data-copy-uid="${esc(acc.userId)}" title="点击复制编号">${esc(uidLabel)}</button></span>
        <span>${esc(todayMeta)}</span>
        ${updatedMeta}
        ${noteMeta}
      </div>`;

    const copyBtn = detailInfoWrap.querySelector('[data-copy-uid]');
    if (copyBtn) copyBtn.addEventListener('click', () => copyUid(acc.userId));
    populateInlineQuota(acc);
  }

  function renderDetail(acc, logs) {
    renderDetailSummary(acc);
    detailLogsEl.innerHTML = buildLogsTableHtml(logs, false);
  }

  async function saveQuota({ userId, mode, dailyLimit, resetToday, note }) {
    const body = { userId, mode, resetToday: Boolean(resetToday), note: String(note || '').trim() };
    if (mode === 'custom') {
      const parsed = Number(String(dailyLimit).trim());
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
        throw new Error('请输入 0 至 100000 之间的整数次数。');
      }
      body.dailyLimit = parsed;
    }
    const res = await fetch('/api/admin?action=ai-set-quota', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '保存配额失败。');
    return data;
  }

  async function loadOverview(force = false) {
    if (pending && !force) return;
    const seq = ++listSeq;
    pending = true;
    statusEl.textContent = state.accounts.length ? '' : '加载中…';
    try {
      const res = await fetch('/api/admin?action=ai-overview', {
        credentials: 'include',
        signal: AbortSignal.timeout(15000)
      });
      if (res.status === 401) throw new Error('登录已失效，请重新登录。');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '无法读取 AI 管理数据。');
      if (seq !== listSeq) return;
      state.totals = data.totals || {};
      state.accounts = Array.isArray(data.accounts) ? data.accounts : [];
      if (data.logsLoaded && Array.isArray(data.recentLogs)) {
        state.recentLogs = data.recentLogs;
        logsLoaded = true;
      }
      loadedAt = Date.now();
      dirtyOverview = false;
      statusEl.textContent = '';
      renderKpis();
      renderList();
    } catch (err) {
      if (seq === listSeq) {
        statusEl.textContent = err.message || '读取失败，请重试。';
      }
    } finally {
      if (seq === listSeq) pending = false;
    }
  }

  async function openUserDetail(userId, push = true) {
    const seq = ++detailSeq;
    currentUserId = userId;
    if (typeof window.GPAwayAdminSwitchTab === 'function') {
      window.GPAwayAdminSwitchTab('ai', false, false);
    } else {
      document.querySelectorAll('[data-dash-tab]').forEach(b => {
        if (b.dataset.dashTab === 'ai') b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      document.querySelectorAll('[data-dash-panel]').forEach(p => { p.hidden = p.dataset.dashPanel !== 'ai'; });
    }
    listView.hidden = true;
    detailView.hidden = false;
    syncPath('/ai/' + encodeURIComponent(userId), push);

    const summary = state.accounts.find(a => a.userId === userId);
    if (summary) {
      renderDetailSummary(summary);
    } else {
      detailHeading.textContent = '正在读取账号…';
      detailBadges.replaceChildren();
      detailInfoWrap.replaceChildren();
    }
    detailLogsEl.innerHTML = '<div class="ad-empty" role="status">正在读取调用记录…</div>';

    try {
      const res = await fetch('/api/admin?action=ai-user-detail&userId=' + encodeURIComponent(userId), {
        credentials: 'include',
        signal: AbortSignal.timeout(15000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.account) throw new Error(data.error || '无法读取账号 AI 详情。');
      if (seq !== detailSeq || currentUserId !== userId) return;
      renderDetail(data.account, data.logs || []);
    } catch (err) {
      if (seq === detailSeq && currentUserId === userId) {
        detailLogsEl.innerHTML = '<div class="ad-empty">读取失败</div>';
        showToast(err.message, true);
      }
    }
  }

  panel.querySelectorAll('[data-filter-ai]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filterAi;
      panel.querySelectorAll('[data-filter-ai]').forEach(b => b.classList.toggle('is-active', b === btn));
      renderList();
    });
  });

  searchInput.addEventListener('input', () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      queryText = searchInput.value.trim().toLowerCase();
      renderList();
    }, 120);
  });

  reloadBtn.addEventListener('click', () => {
    if (activeFilter === 'recent') loadRecentLogs(true);
    loadOverview(true);
  });

  backBtn.addEventListener('click', () => {
    currentUserId = null;
    detailView.hidden = true;
    listView.hidden = false;
    syncPath('/ai', true);
    if (dirtyOverview) loadOverview(true);
  });

  detailReloadBtn.addEventListener('click', () => {
    if (currentUserId) openUserDetail(currentUserId, false);
  });

  inlineModeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      inlineMode = btn.dataset.aiInlineMode;
      setModeButtons(inlineMode, inlineModeBtns, inlineLimitWrap, inlineLimitInput);
    });
  });
  inlinePresetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      inlineMode = 'custom';
      inlineLimitInput.value = btn.dataset.aiInlinePreset;
      setModeButtons(inlineMode, inlineModeBtns, inlineLimitWrap, inlineLimitInput);
    });
  });

  inlineForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!currentUserId || inlineSaveBtn.disabled) return;
    inlineSaveBtn.disabled = true;
    const prev = inlineSaveBtn.textContent;
    inlineSaveBtn.textContent = '保存中…';
    try {
      await saveQuota({
        userId: currentUserId,
        mode: inlineMode,
        dailyLimit: inlineLimitInput.value,
        resetToday: inlineResetCheck.checked,
        note: inlineNoteInput.value
      });
      dirtyOverview = true;
      showToast('已保存配额设置');
      await openUserDetail(currentUserId, false);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      inlineSaveBtn.disabled = false;
      inlineSaveBtn.textContent = prev;
    }
  });

  modalModeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modalMode = btn.dataset.aiModalMode;
      modalError.textContent = '';
      setModeButtons(modalMode, modalModeBtns, modalLimitWrap, modalLimitInput);
    });
  });
  modalPresetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modalMode = 'custom';
      modalError.textContent = '';
      modalLimitInput.value = btn.dataset.aiModalPreset;
      setModeButtons(modalMode, modalModeBtns, modalLimitWrap, modalLimitInput);
    });
  });
  modalCancelBtn.addEventListener('click', () => modal.close());
  modal.addEventListener('click', ev => { if (ev.target === modal) modal.close(); });
  modalForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!modalTarget || modalSaveBtn.disabled) return;
    modalSaveBtn.disabled = true;
    modalError.textContent = '';
    const prev = modalSaveBtn.textContent;
    modalSaveBtn.textContent = '保存中…';
    try {
      await saveQuota({
        userId: modalTarget.userId,
        mode: modalMode,
        dailyLimit: modalLimitInput.value,
        resetToday: modalResetCheck.checked,
        note: modalNoteInput.value
      });
      modal.close();
      showToast(`已更新 ${modalTarget.email} 的 AI 配额`);
      await loadOverview(true);
    } catch (err) {
      modalError.textContent = err.message;
    } finally {
      modalSaveBtn.disabled = false;
      modalSaveBtn.textContent = prev;
    }
  });

  function ensureLoaded() {
    if (!pending && (dirtyOverview || Date.now() - loadedAt > 60000)) return loadOverview(false);
  }

  window.GPAwayAdminAiLoad = ensureLoaded;
  window.GPAwayAdminAiOpenUser = openUserDetail;
  window.GPAwayAdminAiInvalidate = () => {
    loadedAt = 0;
    dirtyOverview = true;
    logsLoaded = false;
  };

  const dashboard = document.getElementById('admin-dashboard-section');
  function onVisibility() {
    if (!dashboard || dashboard.hidden) {
      listSeq++;
      detailSeq++;
      pending = false;
      loadedAt = 0;
      logsLoaded = false;
      dirtyOverview = false;
      currentUserId = null;
      state = { totals: null, accounts: [], recentLogs: [] };
      listEl.replaceChildren();
      recentLogsWrap.replaceChildren();
      detailView.hidden = true;
      listView.hidden = false;
      return;
    }
    if (!panel.hidden) ensureLoaded();
  }
  if (dashboard) {
    new MutationObserver(onVisibility).observe(dashboard, { attributes: true, attributeFilter: ['hidden'] });
  }
})();
