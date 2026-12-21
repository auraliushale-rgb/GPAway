(() => {
  const panel = document.getElementById('panel-members');
  if (!panel) return;

  const statusEl = document.getElementById('members-status');
  const noticeEl = document.getElementById('members-migration-notice');
  const listEl = document.getElementById('members-list');
  const searchInput = document.getElementById('members-search-input');
  const reloadBtn = document.getElementById('members-reload-btn');

  const kpiPro = document.getElementById('members-kpi-pro');
  const kpiPlus = document.getElementById('members-kpi-plus');
  const kpiFree = document.getElementById('members-kpi-free');
  const kpiWaitlist = document.getElementById('members-kpi-waitlist');

  const detailDialog = document.getElementById('member-detail-dialog');
  const detailTitle = document.getElementById('member-detail-title');
  const detailSub = document.getElementById('member-detail-sub');
  const detailBody = document.getElementById('member-detail-body');
  const detailCloseBtn = document.getElementById('member-detail-close');
  const detailEditBtn = document.getElementById('member-detail-edit');

  const modal = document.getElementById('member-plan-dialog');
  const modalTitle = document.getElementById('member-plan-dialog-title');
  const modalSub = document.getElementById('member-plan-dialog-sub');
  const modalForm = document.getElementById('member-plan-dialog-form');
  const modalDurationWrap = document.getElementById('member-duration-wrap');
  const modalCustomWrap = document.getElementById('member-custom-date-wrap');
  const modalDateInput = document.getElementById('member-custom-date-input');
  const modalNoteInput = document.getElementById('member-note-input');
  const modalError = document.getElementById('member-modal-error');
  const modalCancelBtn = document.getElementById('member-modal-cancel');
  const modalSaveBtn = document.getElementById('member-modal-save');
  const tierBtns = [...modal.querySelectorAll('[data-member-tier]')];
  const durationBtns = [...modal.querySelectorAll('[data-member-duration]')];

  const toastEl = document.getElementById('ad-toast');
  let toastTimer = null;
  let searchTimer = null;
  let state = { totals: null, members: [], migrationPending: false };
  let activeFilter = 'all';
  let queryText = '';
  let loadedAt = 0;
  let pending = false;
  let listSeq = 0;
  let modalTarget = null;
  let detailTarget = null;
  let selectedTier = 'free';
  let selectedDuration = '30d';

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

  function tierBadgeHtml(tier) {
    if (tier === 'pro') return '<span class="ad-tag ad-tier-pro">Pro</span>';
    if (tier === 'plus') return '<span class="ad-tag ad-tier-plus">Plus</span>';
    return '<span class="ad-tag">Free</span>';
  }

  function renderKpis() {
    if (!kpiPro && !kpiPlus && !kpiFree && !kpiWaitlist) return;
    const t = state.totals || {};
    if (kpiPro) kpiPro.textContent = fmtInt(t.proCount);
    if (kpiPlus) kpiPlus.textContent = fmtInt(t.plusCount);
    if (kpiFree) kpiFree.textContent = fmtInt(t.freeCount);
    if (kpiWaitlist) kpiWaitlist.textContent = fmtInt(t.waitlistCount);
  }

  function openDetailDialog(m) {
    if (!detailDialog) {
      openPlanModal(m);
      return;
    }
    detailTarget = m;
    const uidLabel = fmtUid(m.userId);
    const tierName = m.tier === 'pro' ? 'Pro' : (m.tier === 'plus' ? 'Plus' : 'Free（免费计划）');
    const expiryText = m.tier === 'free'
      ? '长期有效（免费计划）'
      : (m.isPermanent ? '永久有效' : (m.expiresAtFormatted || '—'));
    const waitlistText = m.waitlistStatus === 'waiting'
      ? `正在等候 ${m.waitlistTier === 'pro' ? 'Pro' : 'Plus'}`
      : '无';
    const budgetText = m.monthlyBudgetCny
      ? `¥${Number(m.monthlySpentCny || 0).toFixed(2)} / ¥${m.monthlyBudgetCny}`
      : `¥${Number(m.monthlySpentCny || 0).toFixed(4)}（无固定预算）`;

    detailTitle.textContent = m.email || uidLabel;
    detailSub.textContent = tierName;
    detailBody.innerHTML = `
      <div class="cost-kv-list">
        <div class="cost-kv-row">
          <span>用户编号</span>
          <span><button type="button" class="ad-uid-badge" data-copy-member-uid="${esc(m.userId)}" title="点击复制编号">${esc(uidLabel)}</button></span>
        </div>
        <div class="cost-kv-row"><span>当前套餐</span><span>${tierBadgeHtml(m.tier)}</span></div>
        <div class="cost-kv-row"><span>有效期</span><span>${esc(expiryText)}</span></div>
        <div class="cost-kv-row"><span>本月 AI 消耗 / 预算</span><span>${esc(budgetText)}</span></div>
        <div class="cost-kv-row"><span>升级等候名单</span><span>${esc(waitlistText)}</span></div>
        <div class="cost-kv-row"><span>管理员备注</span><span>${esc(m.note || '无')}</span></div>
      </div>`;
    const copyBtn = detailBody.querySelector('[data-copy-member-uid]');
    if (copyBtn) copyBtn.addEventListener('click', () => copyUid(m.userId));
    detailDialog.showModal();
  }

  function renderList() {
    if (noticeEl) {
      noticeEl.hidden = !state.migrationPending;
    }

    const list = (state.members || []).filter(m => {
      if (activeFilter === 'paid' && !['plus', 'pro'].includes(m.tier)) return false;
      if (activeFilter === 'waitlist' && m.waitlistStatus !== 'waiting') return false;
      if (activeFilter === 'free' && m.tier !== 'free') return false;
      if (queryText) {
        const hay = `${m.email || ''} ${fmtUid(m.userId)} ${m.note || ''} ${m.userId || ''}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    });

    if (!list.length) {
      listEl.innerHTML = '<div class="ad-empty">暂无匹配的账号记录</div>';
      return;
    }

    listEl.innerHTML = '';
    list.forEach(m => {
      const item = document.createElement('div');
      item.className = 'ad-list-item';

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'ad-list-row';
      rowBtn.innerHTML = `
        <span class="ad-row-main">
          <span class="ad-row-title">${esc(m.email)}</span>
        </span>
        <span class="ad-row-right">${tierBadgeHtml(m.tier)}<span class="ad-chevron" aria-hidden="true">›</span></span>`;
      rowBtn.addEventListener('click', () => openDetailDialog(m));
      item.appendChild(rowBtn);

      const actionSlot = document.createElement('div');
      actionSlot.className = 'ad-list-del-slot';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'ad-btn ad-btn-sm';
      editBtn.textContent = '调整套餐';
      editBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        openPlanModal(m);
      });
      actionSlot.appendChild(editBtn);
      item.appendChild(actionSlot);

      listEl.appendChild(item);
    });
  }

  function syncModalControls() {
    tierBtns.forEach(btn => {
      const active = btn.dataset.memberTier === selectedTier;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const isPaid = selectedTier !== 'free';
    modalDurationWrap.hidden = !isPaid;
    durationBtns.forEach(btn => {
      const active = btn.dataset.memberDuration === selectedDuration;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    modalCustomWrap.hidden = !isPaid || selectedDuration !== 'custom_date';
    if (!modalCustomWrap.hidden && !modalDateInput.value) {
      const d = new Date(Date.now() + 90 * 86400_000);
      modalDateInput.value = d.toISOString().slice(0, 10);
    }
  }

  function openPlanModal(member) {
    modalTarget = member;
    modalTitle.textContent = '调整会员套餐';
    modalSub.textContent = `${member.email} · ${fmtUid(member.userId)}`;
    selectedTier = ['plus', 'pro'].includes(member.tier) ? member.tier : 'free';
    if (member.isPermanent) selectedDuration = 'permanent';
    else selectedDuration = '30d';
    modalDateInput.value = '';
    modalNoteInput.value = member.note || '';
    modalError.textContent = '';
    syncModalControls();
    modal.showModal();
  }

  async function loadOverview(force = false) {
    if (pending && !force) return;
    const seq = ++listSeq;
    pending = true;
    statusEl.textContent = state.members.length ? '' : '加载中…';
    try {
      const res = await fetch('/api/admin?action=members-overview', {
        credentials: 'include',
        signal: AbortSignal.timeout(15000)
      });
      if (res.status === 401) throw new Error('登录已失效，请重新登录。');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '无法读取会员数据。');
      if (seq !== listSeq) return;
      state = {
        totals: data.totals || {},
        members: Array.isArray(data.members) ? data.members : [],
        migrationPending: data.migrationPending === true
      };
      loadedAt = Date.now();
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

  panel.querySelectorAll('[data-filter-members]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filterMembers;
      panel.querySelectorAll('[data-filter-members]').forEach(b => b.classList.toggle('is-active', b === btn));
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

  reloadBtn.addEventListener('click', () => loadOverview(true));

  if (detailCloseBtn && detailDialog) {
    detailCloseBtn.addEventListener('click', () => detailDialog.close());
    detailDialog.addEventListener('click', ev => { if (ev.target === detailDialog) detailDialog.close(); });
  }
  if (detailEditBtn && detailDialog) {
    detailEditBtn.addEventListener('click', () => {
      const target = detailTarget;
      detailDialog.close();
      if (target) openPlanModal(target);
    });
  }

  tierBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedTier = btn.dataset.memberTier;
      modalError.textContent = '';
      syncModalControls();
    });
  });

  durationBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedDuration = btn.dataset.memberDuration;
      modalError.textContent = '';
      syncModalControls();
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
      const payload = {
        userId: modalTarget.userId,
        tier: selectedTier,
        durationMode: selectedTier === 'free' ? '30d' : selectedDuration,
        note: modalNoteInput.value.trim()
      };
      if (selectedTier !== 'free' && selectedDuration === 'custom_date') {
        if (!modalDateInput.value) throw new Error('请选择到期日期。');
        payload.expiresAt = modalDateInput.value;
      }
      const res = await fetch('/api/admin?action=members-set-plan', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '保存套餐失败。');
      modal.close();
      const tierName = selectedTier === 'pro' ? 'Pro' : (selectedTier === 'plus' ? 'Plus' : '免费计划');
      showToast(`已将 ${modalTarget.email} 调整为 ${tierName}`);
      window.GPAwayAdminAiInvalidate?.();
      await loadOverview(true);
    } catch (err) {
      modalError.textContent = err.message;
    } finally {
      modalSaveBtn.disabled = false;
      modalSaveBtn.textContent = prev;
    }
  });

  function ensureLoaded() {
    if (!pending && Date.now() - loadedAt > 60000) return loadOverview(false);
  }

  window.GPAwayAdminMembersLoad = ensureLoaded;

  const dashboard = document.getElementById('admin-dashboard-section');
  function onVisibility() {
    if (!dashboard || dashboard.hidden) {
      listSeq++;
      pending = false;
      loadedAt = 0;
      state = { totals: null, members: [], migrationPending: false };
      listEl.replaceChildren();
      return;
    }
    if (!panel.hidden) ensureLoaded();
  }
  if (dashboard) {
    new MutationObserver(onVisibility).observe(dashboard, { attributes: true, attributeFilter: ['hidden'] });
  }
})();
