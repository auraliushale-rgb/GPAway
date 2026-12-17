/**
 * GPAway 用户端动态验证器（TOTP 2FA）前端交互模块
 * 1. 主站「设置」页：极简卡片（首帧直接从会话缓存/登录预拉取数据同步渲染，零延迟无跳变；添加验证器仅需邮箱验证并自动显示添加客户端机型，默认自动开启登录动态验证；关闭优先动态验证码，不可用再改用邮箱验证码且不重置）。
 * 2. 主站「登录」页：邮箱密码与 Google 登录通过后若已开启 2FA，均在白底独立对话框中输入动态验证码；验证器不可用时通过邮箱验证码核验并重新设置动态验证器二维码后再直接进入平台。
 */
(function () {
  const CACHE_KEY = 'gpaway.totp-cache.v1';

  /** 发起带身份令牌的 /api/user-totp 请求。 */
  async function totpApi(method, payload, explicitToken) {
    const token = explicitToken ?? (await window.__gpawayGetAccessToken?.());
    if (!token && explicitToken !== '') throw new Error('登录状态已失效，请重新登录。');
    const url = method === 'GET' ? '/api/user-totp?action=status' : '/api/user-totp';
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {})
      },
      ...(method === 'POST' ? { body: JSON.stringify(payload || {}) } : {})
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '操作失败，请稍后重试。');
    return data;
  }

  /** 将按钮切换为纯圆形转圈加载态或恢复原文。 */
  function setBtnBusy(btn, busy, label) {
    if (!btn) return;
    btn.disabled = busy;
    if (busy) {
      btn.innerHTML = '<span class="gp-totp-spinner" aria-hidden="true"></span>';
    } else if (label !== undefined) {
      btn.textContent = label;
    }
  }

  /** 启动 60 秒发送验证码按钮倒计时。 */
  function startCooldown(btn, defaultText) {
    let sec = 60;
    btn.disabled = true;
    btn.textContent = `${sec} 秒后重发`;
    const timer = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        clearInterval(timer);
        btn.disabled = false;
        btn.textContent = defaultText;
      } else {
        btn.textContent = `${sec} 秒后重发`;
      }
    }, 1000);
    return () => clearInterval(timer);
  }

  /** 对文本执行 HTML 转义，防止 XSS。 */
  function esc(str) {
    return String(str ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }

  /** 带退场弹簧动画关闭原生 dialog。 */
  function closeDialogAnimated(dlg) {
    if (!dlg || !dlg.open || dlg.classList.contains('is-closing')) return;
    dlg.classList.add('is-closing');
    setTimeout(() => {
      dlg.classList.remove('is-closing');
      if (dlg.open) dlg.close();
    }, 200);
  }

  /** 读取当前会话缓存的动态验证器状态（用于首帧零延迟渲染）。 */
  function readCachedTotpState() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.uid && parsed.uid===window.__gpawayActiveAccount?.keyId && typeof parsed.enabled === 'boolean' && Array.isArray(parsed.authenticators)) {
        return {
          enabled: parsed.enabled,
          count: Number(parsed.count || parsed.authenticators.length),
          authenticators: parsed.authenticators
        };
      }
    } catch {}
    return null;
  }

  /** 写入当前会话缓存的动态验证器状态。 */
  function writeCachedTotpState(state) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({
        uid:window.__gpawayActiveAccount?.keyId,
        enabled: Boolean(state.enabled),
        count: Number(state.count || 0),
        authenticators: Array.isArray(state.authenticators) ? state.authenticators : []
      }));
    } catch {}
  }

  /* ============================================================================
     一、主站登录：独立动态验证码验证框 + 邮箱核验重绑二维码流程
     ============================================================================ */

  let pendingCleanupFn = null;

  /** 清理独立动态验证面板和发送验证码倒计时。 */
  window.__gpawayFinishTotpPanel = function finishTotpPanel() {
    if (typeof pendingCleanupFn === 'function') {
      const fn = pendingCleanupFn;
      pendingCleanupFn = null;
      fn();
    }
  };

  /**
   * 在白底独立对话框中展示动态验证码核验界面（密码登录或 Google 登录通过后调用）。
   * @param {string} email 当前登录邮箱
   * @param {string} accessToken 临时会话访问令牌
   * @returns {Promise<boolean>} 验证通过返回 true
   */
  window.__gpawayPromptTotpChallenge = function promptTotpChallenge(email, accessToken) {
    return new Promise((resolve) => {
      const panel = document.createElement('dialog');
      panel.id = 'gp-login-totp-panel';
      panel.className = 'gp-login-totp-panel auth-card lg-dialog';
      panel.setAttribute('aria-labelledby', 'gp-login-totp-title');
      panel.setAttribute('aria-describedby', 'gp-login-totp-subtitle');
      panel.innerHTML = `
        <header class="auth-card-head">
          <h2 id="gp-login-totp-title">动态验证</h2>
          <p id="gp-login-totp-subtitle">请输入验证器中的 6 位动态验证码。</p>
        </header>
        <!-- 模式 1：输入动态验证码 -->
        <div id="gp-login-totp-mode" class="gp-totp-step">
          <label class="auth-field gp-totp-field">
            <span>动态验证码</span>
            <input id="gp-login-totp-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="请输入 6 位数字">
          </label>
          <p id="gp-login-totp-err" class="auth-error" role="alert" aria-live="polite"></p>
          <button type="button" id="gp-login-totp-submit" class="button primary auth-submit">验证并登录</button>
          <div class="gp-login-totp-links">
            <button type="button" id="gp-login-use-email" class="auth-forgot-link">验证器无法使用？改用邮箱验证码登录</button>
          </div>
        </div>

        <!-- 模式 2：备用邮箱验证码核验（不自动发信，需点击发送验证码） -->
        <div id="gp-login-email-mode" class="gp-totp-step" hidden>
          <label class="auth-field gp-totp-field">
            <span>邮箱验证码</span>
            <div class="gp-totp-code-row">
              <input id="gp-login-email-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位邮箱验证码">
              <button type="button" id="gp-login-send-email" class="button secondary gp-totp-send-btn">发送验证码</button>
            </div>
          </label>
          <p id="gp-login-email-err" class="auth-error" role="alert" aria-live="polite"></p>
          <button type="button" id="gp-login-email-submit" class="button primary auth-submit">验证邮箱并继续</button>
          <div class="gp-login-totp-links">
            <button type="button" id="gp-login-back-totp" class="auth-forgot-link">返回动态验证码验证</button>
          </div>
        </div>

        <!-- 模式 3：邮箱核验通过后，重新设置动态验证器二维码再登录（重置完毕后发邮件） -->
        <div id="gp-login-rebind-mode" class="gp-totp-step" hidden>
          <p class="gp-totp-hint">请使用 Okta Verify、Google Authenticator 或 Microsoft Authenticator 扫描下方二维码，重新绑定后即可登录。</p>
          <div id="gp-login-rebind-qr" class="gp-totp-qr"></div>
          <div class="gp-totp-secret-box">
            <small>手动密钥</small>
            <code id="gp-login-rebind-secret"></code>
          </div>
          <label class="auth-field gp-device-name"><span>验证器名称</span><input type="text" id="gp-login-rebind-device-name" maxlength="32" autocomplete="off" placeholder="请输入验证器名称"></label>
<label class="auth-field gp-totp-field">
            <span>新动态验证码</span>
            <input id="gp-login-rebind-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="请输入 6 位数字">
          </label>
          <p id="gp-login-rebind-err" class="auth-error" role="alert" aria-live="polite"></p>
          <button type="button" id="gp-login-rebind-submit" class="button primary auth-submit">完成绑定并登录</button>
        </div>
      `;

      const titleEl = panel.querySelector('#gp-login-totp-title');
      const subtitleEl = panel.querySelector('#gp-login-totp-subtitle');
      const totpMode = panel.querySelector('#gp-login-totp-mode');
      const emailMode = panel.querySelector('#gp-login-email-mode');
      const rebindMode = panel.querySelector('#gp-login-rebind-mode');
      const totpInput = panel.querySelector('#gp-login-totp-input');
      const totpErr = panel.querySelector('#gp-login-totp-err');
      const totpBtn = panel.querySelector('#gp-login-totp-submit');
      const useEmailBtn = panel.querySelector('#gp-login-use-email');
      const emailInput = panel.querySelector('#gp-login-email-input');
      const sendEmailBtn = panel.querySelector('#gp-login-send-email');
      const emailErr = panel.querySelector('#gp-login-email-err');
      const emailBtn = panel.querySelector('#gp-login-email-submit');
      const backTotpBtn = panel.querySelector('#gp-login-back-totp');
      const rebindQr = panel.querySelector('#gp-login-rebind-qr');
      const rebindSecret = panel.querySelector('#gp-login-rebind-secret');
      const rebindInput = panel.querySelector('#gp-login-rebind-input');
      const rebindErr = panel.querySelector('#gp-login-rebind-err');
      const rebindBtn = panel.querySelector('#gp-login-rebind-submit');

      let stopTimer = null;

      pendingCleanupFn = () => {
        if (stopTimer) { stopTimer(); stopTimer = null; }
        panel.close();
        panel.remove();
      };

      function showModeError(el, msg) {
        el.textContent = msg || '';
        el.classList.toggle('is-visible', Boolean(msg));
      }

      async function submitTotp() {
        const code = totpInput.value.replace(/\s+/g, '');
        if (!/^\d{6}$/.test(code)) {
          showModeError(totpErr, '请输入 6 位数字动态验证码。');
          totpInput.focus();
          return;
        }
        showModeError(totpErr, '');
        setBtnBusy(totpBtn, true);
        try {
          await totpApi('POST', { action: 'verify-login', code }, accessToken);
          resolve(true);
        } catch (err) {
          setBtnBusy(totpBtn, false, '验证并登录');
          showModeError(totpErr, err.message || '动态验证码不正确。');
          totpInput.select();
        }
      }

      async function sendFallbackEmail() {
        showModeError(emailErr, '');
        setBtnBusy(sendEmailBtn, true);
        try {
          await totpApi('POST', { action: 'send-code', purpose: 'login_fallback' }, accessToken);
          stopTimer = startCooldown(sendEmailBtn, '重新发送');
          emailInput.focus();
        } catch (err) {
          setBtnBusy(sendEmailBtn, false, '发送验证码');
          showModeError(emailErr, err.message || '发送失败，请稍后重试。');
        }
      }

      async function submitEmailFallback() {
        const emailCode = emailInput.value.replace(/\s+/g, '');
        if (!/^\d{6}$/.test(emailCode)) {
          showModeError(emailErr, '请输入 6 位数字邮箱验证码。');
          emailInput.focus();
          return;
        }
        showModeError(emailErr, '');
        setBtnBusy(emailBtn, true);
        try {
          const data = await totpApi('POST', { action: 'verify-login-email', emailCode }, accessToken);
          if (data?.rebindRequired && data?.qrSvg) {
            rebindQr.innerHTML = data.qrSvg;
            rebindSecret.textContent = data.secret || '';
            emailMode.hidden = true;
            rebindMode.hidden = false;
            if (titleEl) titleEl.textContent = '重新设置动态验证器';
            if (subtitleEl) subtitleEl.textContent = '请扫码绑定新的动态验证器后再登录。';
            setBtnBusy(emailBtn, false, '验证邮箱并继续');
            setTimeout(() => rebindInput.focus(), 60);
            return;
          }
          resolve(true);
        } catch (err) {
          setBtnBusy(emailBtn, false, '验证邮箱并继续');
          showModeError(emailErr, err.message || '邮箱验证码不正确。');
          emailInput.select();
        }
      }

      async function submitRebindLogin() {
        const totpCode = rebindInput.value.replace(/\s+/g, '');
        if (!/^\d{6}$/.test(totpCode)) {
          showModeError(rebindErr, '请输入 6 位数字动态验证码。');
          rebindInput.focus();
          return;
        }
        showModeError(rebindErr, '');
        setBtnBusy(rebindBtn, true);
        try {
          const data = await totpApi('POST', { action: 'confirm-rebind-login', totpCode, deviceName: panel.querySelector('#gp-login-rebind-device-name').value.trim() }, accessToken);
          if (data?.authenticators) {
            window.__gpawayHydrateUserTotp?.(data);
          }
          resolve(true);
        } catch (err) {
          setBtnBusy(rebindBtn, false, '完成绑定并登录');
          showModeError(rebindErr, err.message || '动态验证码不正确。');
          rebindInput.select();
        }
      }

      totpBtn.addEventListener('click', submitTotp);
      totpInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); submitTotp(); }
      });

      useEmailBtn.addEventListener('click', () => {
        totpMode.hidden = true;
        emailMode.hidden = false;
        if (titleEl) titleEl.textContent = '邮箱验证码登录';
        if (subtitleEl) subtitleEl.textContent = email ? `请先向 ${email} 发送验证码并完成验证。` : '请发送邮箱验证码并完成验证。';
        emailInput.focus();
      });

      backTotpBtn.addEventListener('click', () => {
        emailMode.hidden = true;
        totpMode.hidden = false;
        if (titleEl) titleEl.textContent = '动态验证';
        if (subtitleEl) subtitleEl.textContent = '请输入验证器中的 6 位动态验证码。';
        totpInput.focus();
      });

      sendEmailBtn.addEventListener('click', sendFallbackEmail);
      emailBtn.addEventListener('click', submitEmailFallback);
      emailInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); submitEmailFallback(); }
      });

      rebindBtn.addEventListener('click', submitRebindLogin);
      rebindInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); submitRebindLogin(); }
      });

      panel.addEventListener('cancel', event => event.preventDefault());
      document.body.appendChild(panel);
      panel.showModal();
      window.__gpawaySetAuthBootLoading?.(false);
      totpInput.focus({ preventScroll: true });
    });
  };

  /* ============================================================================
     二、主站「设置」页：极简动态验证器卡片与带弹簧动画的弹窗
     ============================================================================ */

  let totpState = readCachedTotpState() || { enabled: false, count: 0, authenticators: [] };

  /** 应用新的动态验证器状态并写入缓存，支持静默无动画首帧渲染。 */
  function applyTotpState(data, silent = false) {
    totpState = {
      enabled: Boolean(data?.enabled),
      count: Number(data?.count ?? (Array.isArray(data?.authenticators) ? data.authenticators.length : 0)),
      authenticators: Array.isArray(data?.authenticators) ? data.authenticators : []
    };
    writeCachedTotpState(totpState);
    renderTotpCard(silent);
  }

  /** 供登录流程直接注入已拉取的动态验证器状态，彻底消除进入设置页时的渲染延迟。 */
  window.__gpawayHydrateUserTotp = function hydrateUserTotp(data) {
    ensureSettingsTotpUi();
    applyTotpState(data, true);
  };

  /** 退出登录时仅清理会话缓存，不在设置页仍可见（如退出弹窗背后）时把开关视觉置为关闭。 */
  window.__gpawayClearUserTotpCache = function clearUserTotpCache() {
    try { sessionStorage.removeItem(CACHE_KEY); } catch {}
    totpState = { enabled: false, count: 0, authenticators: [] };
  };

  /** 确保设置页中的「动态验证器」管理卡片与弹窗 DOM 已挂载，并同步按缓存首帧渲染。 */
  function ensureSettingsTotpUi() {
    const rootView = document.getElementById('settings-root-view');
    const logoutBtn = document.getElementById('lock-system');
    if (!rootView || document.getElementById('settings-totp-card')) return;

    const card = document.createElement('section');
    card.id = 'settings-totp-card';
    card.className = 'card settings-totp-card gp-totp-no-anim';
    card.setAttribute('aria-label', '动态验证器');
    card.innerHTML = `
      <div class="gp-totp-head">
        <strong class="gp-totp-title">动态验证器</strong>
        <div class="gp-totp-head-actions">
          <button type="button" id="gp-totp-add-btn" class="button secondary">添加动态验证器</button>
          <label class="gp-totp-switch" title="开启或关闭登录动态验证">
            <input type="checkbox" id="gp-totp-toggle">
            <span class="gp-totp-slider" aria-hidden="true"></span>
          </label>
        </div>
      </div>
      <div id="gp-totp-list" class="gp-totp-list" hidden></div>
    `;

    if (logoutBtn && logoutBtn.parentNode === rootView) {
      rootView.insertBefore(card, logoutBtn);
    } else {
      rootView.appendChild(card);
    }

    if (!document.getElementById('gp-totp-dialog')) {
      const dlg = document.createElement('dialog');
      dlg.id = 'gp-totp-dialog';
      dlg.className = 'gp-totp-dialog';
      dlg.innerHTML = `
        <div class="gp-totp-dlg-inner">
          <header class="dialog-head">
            <h2 id="gp-totp-dlg-title">添加动态验证器</h2>
            <button type="button" id="gp-totp-dlg-close" class="button secondary">关闭</button>
          </header>

          <!-- 模式 A：添加动态验证器（不允许自定义名称，直接邮箱验证 -> 扫码确认，自动记录客户端机型） -->
          <div id="gp-totp-bind-view">
            <div id="gp-totp-bind-step1" class="gp-totp-step">
              <p class="gp-totp-hint">支持 Okta Verify、Google Authenticator、Microsoft Authenticator 等动态验证器。</p>
              <label class="auth-field gp-totp-field">
                <span>邮箱验证码</span>
                <div class="gp-totp-code-row">
                  <input id="gp-bind-email-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位邮箱验证码">
                  <button type="button" id="gp-bind-send-code" class="button secondary gp-totp-send-btn">发送验证码</button>
                </div>
              </label>
              <p id="gp-bind-err1" class="auth-error" role="alert"></p>
              <button type="button" id="gp-bind-next" class="button primary auth-submit">验证邮箱并生成二维码</button>
            </div>

            <div id="gp-totp-bind-step2" class="gp-totp-step" hidden>
              <p class="gp-totp-hint">使用 Okta Verify、Google Authenticator 或 Microsoft Authenticator 扫描下方二维码，并输入 6 位动态验证码。</p>
              <div id="gp-bind-qr" class="gp-totp-qr"></div>
              <div class="gp-totp-secret-box">
                <small>手动密钥</small>
                <code id="gp-bind-secret"></code>
              </div>
              <label class="auth-field gp-device-name"><span>验证器名称</span><input type="text" id="gp-bind-device-name" maxlength="32" autocomplete="off" placeholder="请输入验证器名称"></label>
<label class="auth-field gp-totp-field">
                <span>动态验证码</span>
                <input id="gp-bind-totp-code" type="text" inputmode="numeric" maxlength="6" placeholder="请输入 6 位动态验证码">
              </label>
              <p id="gp-bind-err2" class="auth-error" role="alert"></p>
              <button type="button" id="gp-bind-confirm" class="button primary auth-submit">确认并完成绑定</button>
            </div>
          </div>

          <!-- 模式 B：关闭登录动态验证（优先动态验证码，不可用时再改用邮箱验证码且不重置） -->
          <div id="gp-totp-disable-view" hidden>
            <div id="gp-disable-totp-mode" class="gp-totp-step">
              <label class="auth-field gp-totp-field">
                <span>动态验证码</span>
                <input id="gp-disable-totp-code" type="text" inputmode="numeric" maxlength="6" placeholder="请输入 6 位动态验证码">
              </label>
              <p id="gp-disable-totp-err" class="auth-error" role="alert"></p>
              <button type="button" id="gp-disable-totp-confirm" class="button danger-soft auth-submit">验证并关闭动态验证</button>
              <div class="gp-login-totp-links">
                <button type="button" id="gp-disable-use-email" class="auth-forgot-link">验证器无法使用？改用邮箱验证码</button>
              </div>
            </div>

            <div id="gp-disable-email-mode" class="gp-totp-step" hidden>
              <label class="auth-field gp-totp-field">
                <span>邮箱验证码</span>
                <div class="gp-totp-code-row">
                  <input id="gp-disable-email-code" type="text" inputmode="numeric" maxlength="6" placeholder="6 位邮箱验证码">
                  <button type="button" id="gp-disable-send-code" class="button secondary gp-totp-send-btn">发送验证码</button>
                </div>
              </label>
              <p id="gp-disable-email-err" class="auth-error" role="alert"></p>
              <button type="button" id="gp-disable-email-confirm" class="button danger-soft auth-submit">验证并关闭动态验证</button>
              <div class="gp-login-totp-links">
                <button type="button" id="gp-disable-back-totp" class="auth-forgot-link">返回动态验证码验证</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(dlg);
      wireDialogEvents(dlg);
    }

    wireSettingsCardEvents();
    renderTotpCard(true);
    requestAnimationFrame(() => card.classList.remove('gp-totp-no-anim'));
  }

  /** 根据服务端状态刷新设置页「动态验证器」卡片展示（无验证器时隐藏下方列表）。 */
  function renderTotpCard(silent = false) {
    const card = document.getElementById('settings-totp-card');
    const toggle = document.getElementById('gp-totp-toggle');
    const listEl = document.getElementById('gp-totp-list');
    if (!toggle || !listEl) return;

    if (silent && card) card.classList.add('gp-totp-no-anim');

    toggle.checked = Boolean(totpState.enabled);

    if (!totpState.authenticators.length) {
      listEl.hidden = true;
      listEl.innerHTML = '';
    } else {
      listEl.hidden = false;
      listEl.innerHTML = totpState.authenticators.map(item => `
        <div class="gp-totp-item">
          <div>
            <strong>${esc(gpDisplayDevice(item.label))}</strong>
            <span>${esc(item.createdAtFormatted || '')}</span>
          </div>
          <button type="button" class="button secondary" data-totp-remove="${esc(item.id)}">移除</button>
        </div>
      `).join('');
    }

    if (silent && card) {
      void card.offsetWidth;
      card.classList.remove('gp-totp-no-anim');
    }
  }

  /** 从后端拉取当前用户的动态验证器配置并刷新卡片（静默同步，不引起闪烁）。 */
  async function refreshTotpStatus() {
    try {
      const data = await totpApi('GET');
      applyTotpState(data, true);
    } catch {}
  }

  /** 绑定设置页卡片上的开关、添加与移除按钮事件。 */
  function wireSettingsCardEvents() {
    const toggle = document.getElementById('gp-totp-toggle');
    const addBtn = document.getElementById('gp-totp-add-btn');
    const listEl = document.getElementById('gp-totp-list');

    addBtn.addEventListener('click', () => openTotpDialog('bind'));

    toggle.addEventListener('change', async () => {
      const wantEnable = toggle.checked;
      if (wantEnable) {
        if (!totpState.count) {
          toggle.checked = false;
          window.__gpawayAnnounce?.('请先添加动态验证器。');
          openTotpDialog('bind');
          return;
        }
        toggle.disabled = true;
        try {
          const data = await totpApi('POST', { action: 'enable' });
          applyTotpState(data, false);
          window.__gpawayAnnounce?.('已开启登录动态验证。');
        } catch (err) {
          toggle.checked = false;
          window.__gpawayAnnounce?.(err.message || '开启失败，请稍后重试。');
        } finally {
          toggle.disabled = false;
        }
      } else {
        toggle.checked = true;
        openTotpDialog('disable');
      }
    });

    listEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-totp-remove]');
      if (!btn) return;
      const id = btn.getAttribute('data-totp-remove');
      if (totpState.count === 1 && totpState.enabled) {
        window.__gpawayAnnounce?.('请先验证并关闭动态验证后再移除最后一个验证器。');
        openTotpDialog('disable');
        return;
      }
      setBtnBusy(btn, true);
      try {
        const data = await totpApi('POST', { action: 'remove', id });
        applyTotpState(data, false);
        window.__gpawayAnnounce?.('已移除该动态验证器。');
      } catch (err) {
        setBtnBusy(btn, false, '移除');
        window.__gpawayAnnounce?.(err.message || '移除失败。');
      }
    });
  }

  let activeStopTimer = null;

  /** 打开「添加动态验证器」或「关闭登录动态验证」弹窗（带弹簧入场动画）。 */
  function openTotpDialog(mode) {
    const dlg = document.getElementById('gp-totp-dialog');
    if (!dlg) return;
    if (activeStopTimer) { activeStopTimer(); activeStopTimer = null; }

    const titleEl = dlg.querySelector('#gp-totp-dlg-title');
    const bindView = dlg.querySelector('#gp-totp-bind-view');
    const disableView = dlg.querySelector('#gp-totp-disable-view');

    if (mode === 'bind') {
      titleEl.textContent = '添加动态验证器';
      bindView.hidden = false;
      disableView.hidden = true;
      dlg.querySelector('#gp-totp-bind-step1').hidden = false;
      dlg.querySelector('#gp-totp-bind-step2').hidden = true;
      dlg.querySelector('#gp-bind-email-code').value = '';
      dlg.querySelector('#gp-bind-totp-code').value = '';
      dlg.querySelector('#gp-bind-err1').textContent = '';
      dlg.querySelector('#gp-bind-err1').classList.remove('is-visible');
      dlg.querySelector('#gp-bind-err2').textContent = '';
      dlg.querySelector('#gp-bind-err2').classList.remove('is-visible');
      const sendBtn = dlg.querySelector('#gp-bind-send-code');
      sendBtn.disabled = false;
      sendBtn.textContent = '发送验证码';
    } else {
      titleEl.textContent = '关闭登录动态验证';
      bindView.hidden = true;
      disableView.hidden = false;
      dlg.querySelector('#gp-disable-totp-mode').hidden = false;
      dlg.querySelector('#gp-disable-email-mode').hidden = true;
      dlg.querySelector('#gp-disable-totp-code').value = '';
      dlg.querySelector('#gp-disable-email-code').value = '';
      dlg.querySelector('#gp-disable-totp-err').textContent = '';
      dlg.querySelector('#gp-disable-totp-err').classList.remove('is-visible');
      dlg.querySelector('#gp-disable-email-err').textContent = '';
      dlg.querySelector('#gp-disable-email-err').classList.remove('is-visible');
      const sendBtn = dlg.querySelector('#gp-disable-send-code');
      sendBtn.disabled = false;
      sendBtn.textContent = '发送验证码';
    }

    dlg.classList.remove('is-closing');
    if (!dlg.open) dlg.showModal();
    if (mode === 'disable') {
      setTimeout(() => dlg.querySelector('#gp-disable-totp-code')?.focus(), 60);
    }
  }

  /** 绑定弹窗内的关闭、邮箱验证码发送、扫码确认与关闭校验（动态密码优先 + 邮箱兜底）事件。 */
  function wireDialogEvents(dlg) {
    dlg.querySelector('#gp-totp-dlg-close').addEventListener('click', () => closeDialogAnimated(dlg));
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialogAnimated(dlg);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) closeDialogAnimated(dlg);
    });

    const bindSendBtn = dlg.querySelector('#gp-bind-send-code');
    const bindNextBtn = dlg.querySelector('#gp-bind-next');
    const bindConfirmBtn = dlg.querySelector('#gp-bind-confirm');
    const bindErr1 = dlg.querySelector('#gp-bind-err1');
    const bindErr2 = dlg.querySelector('#gp-bind-err2');

    bindSendBtn.addEventListener('click', async () => {
      bindErr1.textContent = '';
      bindErr1.classList.remove('is-visible');
      setBtnBusy(bindSendBtn, true);
      try {
        await totpApi('POST', { action: 'send-code', purpose: 'bind' });
        activeStopTimer = startCooldown(bindSendBtn, '重新发送');
        window.__gpawayAnnounce?.('验证码已发送至您的注册邮箱。');
      } catch (err) {
        setBtnBusy(bindSendBtn, false, '发送验证码');
        bindErr1.textContent = err.message || '发送失败。';
        bindErr1.classList.add('is-visible');
      }
    });

    bindNextBtn.addEventListener('click', async () => {
      const emailCode = dlg.querySelector('#gp-bind-email-code').value.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(emailCode)) {
        bindErr1.textContent = '请输入 6 位数字邮箱验证码。';
        bindErr1.classList.add('is-visible');
        return;
      }
      bindErr1.textContent = '';
      bindErr1.classList.remove('is-visible');
      setBtnBusy(bindNextBtn, true);
      try {
        const data = await totpApi('POST', { action: 'init-bind', emailCode });
        dlg.querySelector('#gp-bind-device-name').value = '';
        dlg.querySelector('#gp-bind-qr').innerHTML = data.qrSvg;
        dlg.querySelector('#gp-bind-secret').textContent = data.secret;
        dlg.querySelector('#gp-totp-bind-step1').hidden = true;
        dlg.querySelector('#gp-totp-bind-step2').hidden = false;
        dlg.querySelector('#gp-bind-totp-code').focus();
      } catch (err) {
        bindErr1.textContent = err.message || '邮箱验证失败。';
        bindErr1.classList.add('is-visible');
      } finally {
        setBtnBusy(bindNextBtn, false, '验证邮箱并生成二维码');
      }
    });

    bindConfirmBtn.addEventListener('click', async () => {
      const totpCode = dlg.querySelector('#gp-bind-totp-code').value.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(totpCode)) {
        bindErr2.textContent = '请输入验证器显示的 6 位动态验证码。';
        bindErr2.classList.add('is-visible');
        return;
      }
      bindErr2.textContent = '';
      bindErr2.classList.remove('is-visible');
      setBtnBusy(bindConfirmBtn, true);
      try {
        const data = await totpApi('POST', { action: 'confirm-bind', totpCode, deviceName: dlg.querySelector('#gp-bind-device-name').value.trim() });
        applyTotpState(data, false);
        closeDialogAnimated(dlg);
        window.__gpawayAnnounce?.('已添加动态验证器并自动开启登录动态验证。');
      } catch (err) {
        bindErr2.textContent = err.message || '动态验证码不正确。';
        bindErr2.classList.add('is-visible');
      } finally {
        setBtnBusy(bindConfirmBtn, false, '确认并完成绑定');
      }
    });

    const disableTotpMode = dlg.querySelector('#gp-disable-totp-mode');
    const disableEmailMode = dlg.querySelector('#gp-disable-email-mode');
    const disableTotpInput = dlg.querySelector('#gp-disable-totp-code');
    const disableTotpErr = dlg.querySelector('#gp-disable-totp-err');
    const disableTotpConfirm = dlg.querySelector('#gp-disable-totp-confirm');
    const disableUseEmail = dlg.querySelector('#gp-disable-use-email');
    const disableBackTotp = dlg.querySelector('#gp-disable-back-totp');
    const disableSendBtn = dlg.querySelector('#gp-disable-send-code');
    const disableEmailConfirm = dlg.querySelector('#gp-disable-email-confirm');
    const disableEmailErr = dlg.querySelector('#gp-disable-email-err');

    disableUseEmail.addEventListener('click', () => {
      disableTotpMode.hidden = true;
      disableEmailMode.hidden = false;
      dlg.querySelector('#gp-disable-email-code')?.focus();
    });

    disableBackTotp.addEventListener('click', () => {
      disableEmailMode.hidden = true;
      disableTotpMode.hidden = false;
      disableTotpInput?.focus();
    });

    disableTotpConfirm.addEventListener('click', async () => {
      const totpCode = disableTotpInput.value.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(totpCode)) {
        disableTotpErr.textContent = '请输入 6 位数字动态验证码。';
        disableTotpErr.classList.add('is-visible');
        return;
      }
      disableTotpErr.textContent = '';
      disableTotpErr.classList.remove('is-visible');
      setBtnBusy(disableTotpConfirm, true);
      try {
        const data = await totpApi('POST', { action: 'disable', totpCode });
        applyTotpState(data, false);
        closeDialogAnimated(dlg);
        window.__gpawayAnnounce?.('已关闭登录动态验证。');
      } catch (err) {
        disableTotpErr.textContent = err.message || '动态验证码不正确。';
        disableTotpErr.classList.add('is-visible');
      } finally {
        setBtnBusy(disableTotpConfirm, false, '验证并关闭动态验证');
      }
    });

    disableSendBtn.addEventListener('click', async () => {
      disableEmailErr.textContent = '';
      disableEmailErr.classList.remove('is-visible');
      setBtnBusy(disableSendBtn, true);
      try {
        await totpApi('POST', { action: 'send-code', purpose: 'disable' });
        activeStopTimer = startCooldown(disableSendBtn, '重新发送');
        window.__gpawayAnnounce?.('关闭验证码已发送至您的注册邮箱。');
      } catch (err) {
        setBtnBusy(disableSendBtn, false, '发送验证码');
        disableEmailErr.textContent = err.message || '发送失败。';
        disableEmailErr.classList.add('is-visible');
      }
    });

    disableEmailConfirm.addEventListener('click', async () => {
      const emailCode = dlg.querySelector('#gp-disable-email-code').value.replace(/\s+/g, '');
      if (!/^\d{6}$/.test(emailCode)) {
        disableEmailErr.textContent = '请输入 6 位数字邮箱验证码。';
        disableEmailErr.classList.add('is-visible');
        return;
      }
      disableEmailErr.textContent = '';
      disableEmailErr.classList.remove('is-visible');
      setBtnBusy(disableEmailConfirm, true);
      try {
        const data = await totpApi('POST', { action: 'disable', emailCode });
        applyTotpState(data, false);
        closeDialogAnimated(dlg);
        window.__gpawayAnnounce?.('已关闭登录动态验证。');
      } catch (err) {
        disableEmailErr.textContent = err.message || '邮箱验证码不正确。';
        disableEmailErr.classList.add('is-visible');
      } finally {
        setBtnBusy(disableEmailConfirm, false, '验证并关闭动态验证');
      }
    });
  }

  /** 监听主站进入设置页面或退出隐藏主界面时的状态同步。 */
  function initSettingsObserver() {
    ensureSettingsTotpUi();
    const settingsPage = document.getElementById('settings-page');
    if (settingsPage) {
      new MutationObserver(() => {
        if (!settingsPage.hidden) {
          ensureSettingsTotpUi();
          renderTotpCard(true);
          void refreshTotpStatus();
        }
      }).observe(settingsPage, { attributes: true, attributeFilter: ['hidden'] });
    }
    // 仅当整个主界面真正隐藏（已完全退出到登录页）后才静默重置设置卡片 DOM
    const appShell = document.getElementById('app-shell');
    if (appShell) {
      new MutationObserver(() => {
        if (appShell.hidden) {
          renderTotpCard(true);
        }
      }).observe(appShell, { attributes: true, attributeFilter: ['hidden'] });
    }
    window.__gpawayRefreshUserTotp = refreshTotpStatus;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSettingsObserver);
  } else {
    initSettingsObserver();
  }
})();

function gpDisplayDevice(label){return /^(?:Windows 电脑|Linux 设备|Mac 电脑|Macintosh|macOS 电脑|Windows PC|Mac)(?:[ ·-]+(?:Chrome|Edge|Firefox|Safari))?$/i.test(label)?'动态验证器':label}
