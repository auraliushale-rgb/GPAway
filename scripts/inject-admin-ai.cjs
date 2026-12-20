const fs = require('node:fs');

function replaceOnce(src, target, replacement, label) {
  if (typeof target === 'string') {
    const parts = src.split(target);
    if (parts.length !== 2) {
      throw new Error(`inject-admin-ai: expected 1 match for "${label}", got ${parts.length - 1}`);
    }
    return parts[0] + replacement + parts[1];
  }
  const flags = target.flags.includes('g') ? target.flags : target.flags + 'g';
  const matches = [...src.matchAll(new RegExp(target.source, flags))];
  if (matches.length !== 1) {
    throw new Error(`inject-admin-ai: expected 1 match for "${label}", got ${matches.length}`);
  }
  return src.replace(target, replacement);
}

const SCOPED_STYLE = `
  <style>
    #admin-dashboard-section #panel-ai .ai-status-line {
      font-size: 13px; color: #9A9AA0; margin: 0 0 12px; min-height: 18px;
    }
    #admin-dashboard-section #panel-ai .ai-kpi-grid {
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px;
    }
    #admin-dashboard-section #panel-ai .ai-kpi-card {
      display: flex; flex-direction: column; gap: 10px;
      padding: 20px 24px; border-radius: 12px !important;
      border: 1px solid var(--ad-line, #232325); background: var(--ad-card, #19191B);
    }
    #admin-dashboard-section #panel-ai .ai-kpi-card .ad-kpi-value {
      font-size: 32px; line-height: 1.05;
    }
    #admin-dashboard-section #panel-ai .ai-kpi-sub {
      font-size: 12px; color: #9A9AA0; line-height: 1.4;
    }
    #admin-dashboard-section #panel-ai .ai-toolbar-right {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    #admin-dashboard-section #panel-ai #ai-detail-badges {
      display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;
    }
    #admin-dashboard-section #panel-ai .ai-quota-card {
      padding: 20px 24px; display: grid; gap: 16px; margin-bottom: 24px;
    }
    #admin-dashboard-section #panel-ai .ai-field-group,
    #ai-quota-dialog .ai-field-group {
      display: grid; gap: 8px;
    }
    #admin-dashboard-section #panel-ai .ai-field-label,
    #ai-quota-dialog .ai-field-label {
      font-size: 13px; color: #EAEAEB; font-weight: 500;
    }
    #admin-dashboard-section #panel-ai .ai-input,
    #ai-quota-dialog .ai-input {
      width: 100%; height: 38px; padding: 0 12px; box-sizing: border-box;
      background: #141415; border: 1px solid #2D2D30; border-radius: 8px;
      color: #EAEAEB; font-size: 14px; outline: none;
      font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section #panel-ai .ai-input:focus,
    #ai-quota-dialog .ai-input:focus {
      border-color: #6B6B73;
    }
    #admin-dashboard-section #panel-ai .ai-preset-row,
    #ai-quota-dialog .ai-preset-row {
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    #admin-dashboard-section #panel-ai .ai-preset-btn,
    #ai-quota-dialog .ai-preset-btn {
      appearance: none; height: 28px; padding: 0 10px;
      background: #232325; border: 1px solid #2D2D30; border-radius: 6px;
      color: #EAEAEB; font-size: 12px; cursor: pointer;
    }
    #admin-dashboard-section #panel-ai .ai-preset-btn:hover,
    #ai-quota-dialog .ai-preset-btn:hover {
      background: #2D2D30;
    }
    #admin-dashboard-section #panel-ai .ai-check-row,
    #ai-quota-dialog .ai-check-row {
      display: inline-flex; align-items: center; gap: 8px;
      font-size: 13px; color: #EAEAEB; cursor: pointer; user-select: none;
    }
    #admin-dashboard-section #panel-ai .ai-form-actions {
      display: flex; justify-content: flex-end; gap: 8px;
    }
    #ai-quota-dialog .ad-modal-body {
      display: grid; gap: 14px;
    }
    #ai-quota-dialog .ai-modal-sub {
      font-size: 13px; color: #9A9AA0; margin-top: 4px; line-height: 1.4;
    }
    #ai-quota-dialog .ai-form-error {
      font-size: 13px; color: #F87171;
    }
    #admin-dashboard-section #panel-ai .ad-seg,
    #ai-quota-dialog .ad-seg {
      flex-wrap: wrap; max-width: 100%;
    }
    @media (max-width: 900px) {
      #admin-dashboard-section #panel-ai .ai-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 540px) {
      #admin-dashboard-section #panel-ai .ai-kpi-grid {
        grid-template-columns: 1fr;
      }
      #admin-dashboard-section #panel-ai .ai-quota-card {
        padding: 16px;
      }
    }
  </style>`;

const NAV_BUTTON = `        <button type="button" class="ad-nav-btn" data-dash-tab="ai">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>
          <span>GPAway AI 管理</span>
        </button>`;

const PANEL_MARKUP = `      <!-- 面板：GPAway AI 管理 -->
      <section id="panel-ai" data-dash-panel="ai" hidden>
        <div id="ai-list-view">
          <header class="ad-page-head">
            <h1>GPAway AI 管理</h1>
          </header>
          <p id="ai-status" class="ai-status-line" aria-live="polite"></p>
          <div class="ai-kpi-grid">
            <div class="ai-kpi-card">
              <span class="ad-kpi-label"><span class="ad-dot ad-dot-green"></span>总调用次数</span>
              <span class="ad-kpi-value" id="ai-kpi-calls">0</span>
              <span class="ai-kpi-sub" id="ai-kpi-calls-sub">今日 0 次</span>
            </div>
            <div class="ai-kpi-card">
              <span class="ad-kpi-label">累计消耗 Token</span>
              <span class="ad-kpi-value" id="ai-kpi-tokens">0</span>
              <span class="ai-kpi-sub" id="ai-kpi-tokens-sub">输入 0 · 输出 0</span>
            </div>
            <div class="ai-kpi-card">
              <span class="ad-kpi-label">账号使用概况</span>
              <span class="ad-kpi-value" id="ai-kpi-accounts">0</span>
              <span class="ai-kpi-sub" id="ai-kpi-accounts-sub">共 0 个账号</span>
            </div>
            <div class="ai-kpi-card">
              <span class="ad-kpi-label"><span class="ad-dot ad-dot-amber"></span>特殊额度配置</span>
              <span class="ad-kpi-value" id="ai-kpi-special">0</span>
              <span class="ai-kpi-sub" id="ai-kpi-special-sub">无限 0 · 自定义 0</span>
            </div>
          </div>
          <div class="ad-toolbar">
            <div class="ad-seg">
              <button type="button" class="ad-filter-btn is-active" data-filter-ai="all">全部账号</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="used">有调用记录</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="special">特殊额度</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="recent">最近调用流水</button>
            </div>
            <div class="ai-toolbar-right">
              <input type="search" id="ai-search-input" class="ad-search" placeholder="搜索邮箱或备注">
              <button type="button" id="ai-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
            </div>
          </div>
          <div id="ai-accounts-list" class="ad-card"></div>
          <div id="ai-recent-logs-wrap" class="ad-card" hidden></div>
        </div>

        <div id="ai-detail-view" hidden>
          <div class="ad-detail-head">
            <div class="ad-detail-head-left">
              <button type="button" id="btn-back-ai" class="ad-back-btn">
                <span>返回</span>
              </button>
              <div class="ad-detail-title-row">
                <h1 class="ad-detail-title" id="ai-detail-email-heading">AI 调用详情</h1>
                <span id="ai-detail-badges"></span>
              </div>
            </div>
            <div>
              <button type="button" id="ai-detail-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
            </div>
          </div>

          <div id="ai-detail-info-wrap"></div>

          <h2 class="ad-section-title">调用额度设置</h2>
          <form id="ai-quota-form" class="ad-card ai-quota-card">
            <div class="ai-field-group">
              <span class="ai-field-label">每日额度模式</span>
              <div class="ad-seg">
                <button type="button" class="ad-filter-btn is-active" data-ai-inline-mode="default">默认 5 次/日</button>
                <button type="button" class="ad-filter-btn" data-ai-inline-mode="custom">自定义次数</button>
                <button type="button" class="ad-filter-btn" data-ai-inline-mode="unlimited">无限使用</button>
              </div>
            </div>
            <div class="ai-field-group" id="ai-inline-limit-wrap" hidden>
              <label class="ai-field-label" for="ai-inline-limit-input">每日调用次数上限（0 表示禁用）</label>
              <input type="number" id="ai-inline-limit-input" class="ai-input" min="0" max="100000" step="1" placeholder="输入每日调用次数（0 表示禁用）">
              <div class="ai-preset-row">
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="0">0 次（禁用）</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="10">10 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="20">20 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="50">50 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="100">100 次</button>
              </div>
            </div>
            <label class="ai-check-row" for="ai-inline-reset-today">
              <input type="checkbox" id="ai-inline-reset-today">
              <span>同时清零今日已用次数</span>
            </label>
            <div class="ai-field-group">
              <label class="ai-field-label" for="ai-inline-note">管理员备注（可选）</label>
              <input type="text" id="ai-inline-note" class="ai-input" maxlength="200" placeholder="管理员备注（可选）">
            </div>
            <div class="ai-form-actions">
              <button type="submit" id="ai-inline-save-btn" class="ad-btn ad-btn-primary">保存额度设置</button>
            </div>
          </form>

          <h2 class="ad-section-title">模型调用记录</h2>
          <div id="ai-detail-logs" class="ad-card"></div>
        </div>
      </section>

`;

const MODAL_MARKUP = `  <!-- AI 调用额度弹窗 -->
  <dialog id="ai-quota-dialog" class="ad-modal" aria-labelledby="ai-quota-dialog-title">
    <div class="ad-modal-head">
      <h2 id="ai-quota-dialog-title">调整 AI 调用额度</h2>
      <div id="ai-quota-dialog-sub" class="ai-modal-sub"></div>
    </div>
    <form id="ai-quota-dialog-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <span class="ai-field-label">每日额度模式</span>
          <div class="ad-seg">
            <button type="button" class="ad-filter-btn is-active" data-ai-modal-mode="default">默认 5 次/日</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="custom">自定义次数</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="unlimited">无限使用</button>
          </div>
        </div>
        <div class="ai-field-group" id="ai-modal-limit-wrap" hidden>
          <label class="ai-field-label" for="ai-modal-limit-input">每日调用次数上限（0 表示禁用）</label>
          <input type="number" id="ai-modal-limit-input" class="ai-input" min="0" max="100000" step="1" placeholder="输入每日调用次数（0 表示禁用）">
          <div class="ai-preset-row">
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="0">0 次（禁用）</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="10">10 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="20">20 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="50">50 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="100">100 次</button>
          </div>
        </div>
        <label class="ai-check-row" for="ai-modal-reset-today">
          <input type="checkbox" id="ai-modal-reset-today">
          <span>同时清零今日已用次数</span>
        </label>
        <div class="ai-field-group">
          <label class="ai-field-label" for="ai-modal-note">管理员备注（可选）</label>
          <input type="text" id="ai-modal-note" class="ai-input" maxlength="200" placeholder="管理员备注（可选）">
        </div>
        <div id="ai-modal-error" class="ai-form-error" hidden></div>
      </div>
      <div class="ad-modal-foot">
        <button type="button" id="ai-modal-cancel" class="ad-modal-btn">取消</button>
        <button type="submit" id="ai-modal-save" class="ad-modal-btn ad-modal-btn-primary">保存额度</button>
      </div>
    </form>
  </dialog>

`;

function injectAdminAi() {
  const file = 'admin.html';
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (html.includes('id="panel-ai"')) {
    return;
  }

  // 1. Script tag + scoped dark Graphite styles
  html = replaceOnce(
    html,
    /<script defer src="\/assets\/admin-authenticators\.js(?:\?v=[\w.-]+)?"><\/script>/,
    match => `${match}\n  <script defer src="/assets/admin-ai.js"></script>${SCOPED_STYLE}`,
    'admin-authenticators script anchor'
  );

  // 2. Sidebar navigation item after 账号管理
  const usersNav = `        <button type="button" class="ad-nav-btn" data-dash-tab="users">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>账号管理</span>
        </button>`;
  html = replaceOnce(html, usersNav, `${usersNav}\n${NAV_BUTTON}`, 'users nav button');

  // 3. Panel markup before 邮件收件箱
  const inboxMarker = '      <!-- 面板 4：邮件收件箱 -->';
  html = replaceOnce(html, inboxMarker, `${PANEL_MARKUP}${inboxMarker}`, 'panel-inbox marker');

  // 4. Quick quota modal before 网站自有深色确认弹窗
  const dialogMarker = '  <!-- 网站自有深色确认弹窗 -->';
  html = replaceOnce(html, dialogMarker, `${MODAL_MARKUP}${dialogMarker}`, 'confirm dialog marker');

  // 5. switchDashTab hook & global export
  const switchAnchor = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; }
          syncPath(tab === 'overview' ? '/overview' : '/' + tab, push);
        }
        updatePager();
        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();
        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }`;
  const switchReplacement = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; }
          if (tab === 'ai') { const dv = document.getElementById('ai-detail-view'), lv = document.getElementById('ai-list-view'); if (dv) dv.hidden = true; if (lv) lv.hidden = false; }
          syncPath(tab === 'overview' ? '/overview' : '/' + tab, push);
        }
        updatePager();
        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();
        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();
        if (tab === 'ai') window.GPAwayAdminAiLoad?.();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      window.GPAwayAdminSwitchTab = switchDashTab;`;
  html = replaceOnce(html, switchAnchor, switchReplacement, 'switchDashTab hook');

  // 6. applyDashRouteFromPath routing for /ai and /ai/:userId
  const routeAnchor = `        if (path.startsWith('/inbox/')) {
          const eid = decodeURIComponent(path.slice('/inbox/'.length));
          if (eid) { await openInboxDetail(eid, false); return; }
        }
        if (path === '/appeals' || hash === 'appeals') switchDashTab('appeals', false, true);
        else if (path === '/exports' || hash === 'exports') switchDashTab('exports', false, true);
        else if (path === '/users' || hash === 'users') switchDashTab('users', false, true);
        else if (path === '/inbox' || hash === 'inbox') switchDashTab('inbox', false, true);
        else if (path === '/authenticators' || hash === 'authenticators') switchDashTab('authenticators', false, true);
        else if (path === '/legal' || hash === 'legal') switchDashTab('legal', false, true);`;
  const routeReplacement = `        if (path.startsWith('/inbox/')) {
          const eid = decodeURIComponent(path.slice('/inbox/'.length));
          if (eid) { await openInboxDetail(eid, false); return; }
        }
        if (path.startsWith('/ai/')) {
          const uid = decodeURIComponent(path.slice('/ai/'.length));
          if (uid) { await window.GPAwayAdminAiOpenUser?.(uid, false); return; }
        }
        if (path === '/appeals' || hash === 'appeals') switchDashTab('appeals', false, true);
        else if (path === '/exports' || hash === 'exports') switchDashTab('exports', false, true);
        else if (path === '/users' || hash === 'users') switchDashTab('users', false, true);
        else if (path === '/inbox' || hash === 'inbox') switchDashTab('inbox', false, true);
        else if (path === '/ai' || hash === 'ai') switchDashTab('ai', false, true);
        else if (path === '/authenticators' || hash === 'authenticators') switchDashTab('authenticators', false, true);
        else if (path === '/legal' || hash === 'legal') switchDashTab('legal', false, true);`;
  html = replaceOnce(html, routeAnchor, routeReplacement, 'applyDashRouteFromPath /ai routing');

  fs.writeFileSync(file, html);
}

injectAdminAi();
