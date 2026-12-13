/* GPAway 账号与隐私门户统一登录组件（直连 Google OAuth + 原版 Liquid Glass 双栏手绘动画 + 仅登录） */
(function () {
  let cachedConfig = null;
  let stopSketch = null;
  const GOOGLE_REQ_KEY = 'gpaway.google-login';
  const GOOGLE_STATE_PREFIX = 'gpaway-google-';

  /** 判断当前页面是否运行在 gpaway.cn 主域或子域下。 */
  function isGpawayHost() {
    return location.hostname === 'gpaway.cn' || location.hostname.endsWith('.gpaway.cn');
  }

  /** 使用 Web Crypto API 生成密码学安全随机十六进制字符串（用于 OAuth PKCE/State）。 */
  function randomHex() {
    return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  }

  /** 计算字符串的 SHA-256 哈希字节数组（用于 PKCE code_challenge）。 */
  async function sha256Bytes(value) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  }

  /** 从 /api/cloud-config 拉取并缓存 Supabase 与 Google 登录公开配置。 */
  async function getCloudConfig() {
    if (cachedConfig) return cachedConfig;
    const res = await fetch('/api/cloud-config', { credentials: 'include' });
    if (!res.ok) throw new Error('无法读取登录服务配置');
    const data = await res.json();
    if (!data?.url || !data?.key) throw new Error('登录服务暂未配置完成');
    cachedConfig = data;
    return data;
  }

  /** 将 Supabase 访问令牌写入会话级跨子域共享 Cookie（不设 Max-Age，关闭浏览器自动失效）。 */
  function setSessionCookie(accessToken) {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    const domain = isGpawayHost() ? '; Domain=.gpaway.cn' : '';
    document.cookie = `gpaway_at=${encodeURIComponent(accessToken)}; Path=/${domain}${secure}; SameSite=Lax`;
    try { sessionStorage.setItem('gpaway_tab_alive', '1'); } catch {}
  }

  /** 清除跨子域登录 Cookie 与标签页存活标记。 */
  function clearSessionCookies() {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    const domain = isGpawayHost() ? '; Domain=.gpaway.cn' : '';
    document.cookie = `gpaway_at=; Path=/${domain}${secure}; SameSite=Lax; Max-Age=0`;
    document.cookie = `gpaway_google_at=; Path=/${domain}${secure}; SameSite=Lax; Max-Age=0`;
    try { sessionStorage.removeItem('gpaway_tab_alive'); } catch {}
  }

  /** 确保关闭标签页后重新打开自动退出登录（同标签页刷新、站内跳转、Google 回调均保持登录）。 */
  function ensureTabSession() {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('_from_auth') === '1') {
        params.delete('_from_auth');
        const clean = location.pathname + (params.toString() ? '?' + params.toString() : '') + location.hash;
        history.replaceState(null, '', clean);
        sessionStorage.setItem('gpaway_tab_alive', '1');
        return;
      }
      const alive = sessionStorage.getItem('gpaway_tab_alive');
      if (alive === '1') return;
      const ref = document.referrer || '';
      let fromInternal = false;
      if (ref) {
        try {
          const refHost = new URL(ref).hostname;
          fromInternal = refHost === location.hostname || refHost === 'gpaway.cn' || refHost.endsWith('.gpaway.cn') || refHost === 'accounts.google.com';
        } catch {}
      }
      if (!fromInternal) {
        clearSessionCookies();
      }
      sessionStorage.setItem('gpaway_tab_alive', '1');
    } catch {}
  }

  /** 退出当前子页面登录状态并跳转至指定目标地址。 */
  function logout(redirectUrl) {
    clearSessionCookies();
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && /^sb-.*-auth-token$/.test(k)) sessionStorage.removeItem(k);
      }
    } catch {}
    if (redirectUrl) location.replace(redirectUrl);
    else location.reload();
  }

  /** 在子页面指定容器中挂载与主站视觉一致的邮箱/Google 登录面板。 */
  function mount(containerId, {
    title,
    subtitle = '温州肯恩大学个人学业系统',
    sketchTheme = 'default',
    returnTo = '',
    logoHref = 'https://gpaway.cn/',
    onSuccess
  }) {
    const host = document.getElementById(containerId);
    if (!host) return;
    if (stopSketch) { stopSketch(); stopSketch = null; }

    const headingText = title || subtitle;
    const subText = title ? subtitle : '温州肯恩大学个人学业系统';
    const previewHtml = sketchTheme === 'privacy' ? '' : (window.GPAwayAuthSketch?.PREVIEW_SCENE_HTML || '');

    host.hidden = false;
    host.innerHTML = `
      <section class="auth-page" aria-labelledby="sub-auth-heading">
        <header class="auth-topbar">
          <div class="auth-topbar-brand">
            <a href="${logoHref}" aria-label="返回 GPAway">
              <img src="/assets/gpaway-logo.svg" alt="GPAway" class="auth-topbar-logo">
            </a>
          </div>
        </header>

        <div class="auth-stage">
          <div class="auth-editorial">
            <div class="auth-intro">
              <h1 id="sub-auth-heading">${headingText}</h1>
              <p class="auth-subheadline">${subText}</p>
            </div>
            <div class="auth-scenes" aria-hidden="true">
              <figure class="auth-scene auth-scene-sketch is-active" id="auth-scene-sketch">
                <div class="sketch-canvas-wrap">
                  <canvas id="auth-sketch-canvas" class="sketch-canvas" width="936" height="420"></canvas>
                </div>
              </figure>
              ${previewHtml}
            </div>
          </div>

          <form id="sub-login-form" class="auth-card" novalidate autocomplete="off">
            <div class="auth-card-head">
              <img class="mobile-auth-logo" src="/assets/gpaway-logo.svg" alt="GPAway">
              <h2 id="sub-auth-title">账号登录</h2>
              <p id="sub-auth-subtitle">请输入电子邮件地址以继续。</p>
            </div>

            <div class="auth-fields">
              <div class="auth-reveal" style="margin-top:0">
                <div class="auth-reveal-inner">
                  <label class="auth-field">
                    <span>电子邮件地址</span>
                    <div class="auth-input-wrap">
                      <input id="sub-login-email" type="email" inputmode="email" autocapitalize="none" autocorrect="off" placeholder="请输入电子邮件地址" autocomplete="username" required>
                      <button type="button" id="sub-step-next" class="auth-step-next" aria-label="继续" title="继续">→</button>
                    </div>
                  </label>
                </div>
              </div>

              <div id="sub-pass-reveal" class="auth-reveal is-collapsed" inert>
                <div class="auth-reveal-inner">
                  <label class="auth-field">
                    <span>密码</span>
                    <div class="auth-pass-wrap">
                      <input id="sub-login-password" type="password" lang="en" inputmode="latin" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="请输入密码" autocomplete="current-password" maxlength="64">
                      <button type="button" id="sub-toggle-pass" class="auth-eye" aria-label="显示或隐藏密码">显示</button>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            <p id="sub-login-error" class="auth-error" role="alert" aria-live="polite"></p>
            <button type="submit" id="sub-login-submit" class="button primary auth-submit">继续</button>

            <section class="auth-provider-section" aria-labelledby="sub-provider-heading">
              <p id="sub-provider-heading" class="auth-provider-heading">其他登录方式</p>
              <div class="auth-provider-options">
                <button class="auth-provider-button" type="button" id="sub-google-login">
                  <img src="/assets/google-sign-in.png" width="20" height="20" alt="">
                  <span class="auth-provider-label"><span>使用</span> <span lang="en">Google</span> <span>继续</span></span>
                </button>
                <button class="auth-provider-button" type="button" id="sub-ms-login">
                  <span class="auth-microsoft-mark" aria-hidden="true"></span>
                  <span class="auth-provider-label"><span>使用</span> <span lang="en">Microsoft</span> <span>继续</span></span>
                </button>
                <button class="auth-provider-button" type="button" id="sub-apple-login">
                  <img src="/assets/apple-sign-in.png" width="20" height="20" alt="">
                  <span class="auth-provider-label"><span>使用</span> <span lang="en">Apple</span> <span>继续</span></span>
                </button>
              </div>
            </section>

            <div class="auth-footnote-reveal">
              <p class="auth-footnote">继续即表示您同意 GPAway 的<a class="auth-terms-link" href="https://gpaway.cn/legal/terms" target="_blank" rel="noopener noreferrer">《服务条款》</a>和<a class="auth-terms-link" href="https://gpaway.cn/legal/privacy" target="_blank" rel="noopener noreferrer">《隐私权政策》</a>。</p>
            </div>
          </form>
        </div>

        <p class="auth-bottom-disclaimer">GPAway 是面向温州肯恩大学学生的独立学业规划平台，非学校官方系统。</p>
      </section>
    `;

    const authPageEl = host.querySelector('.auth-page');
    if (window.GPAwayAuthSketch) {
      stopSketch = window.GPAwayAuthSketch.start(authPageEl, { theme: sketchTheme });
    }

    const form = host.querySelector('#sub-login-form');
    const emailInput = host.querySelector('#sub-login-email');
    const stepNextBtn = host.querySelector('#sub-step-next');
    const passReveal = host.querySelector('#sub-pass-reveal');
    const passInput = host.querySelector('#sub-login-password');
    const togglePassBtn = host.querySelector('#sub-toggle-pass');
    const submitBtn = host.querySelector('#sub-login-submit');
    const googleBtn = host.querySelector('#sub-google-login');
    const errEl = host.querySelector('#sub-login-error');
    const subtitleEl = host.querySelector('#sub-auth-subtitle');
    const googleDefaultHtml = googleBtn.innerHTML;
    let passwordStepOpen = false;
    let googleInFlight = false;

    /** 在登录表单区域展示或清空错误提示信息。 */
    function showErr(msg) {
      errEl.textContent = msg || '';
      errEl.classList.toggle('is-visible', Boolean(msg));
    }

    /** 切换登录/发送验证码按钮的加载转圈动画与禁用状态。 */
    function setBtnSpinner(btn, loading, restoreHtml) {
      btn.disabled = loading;
      btn.innerHTML = loading
        ? '<span class="gp-spinner" aria-hidden="true"></span>'
        : restoreHtml;
    }

    const urlParams = new URLSearchParams(location.search);
    if (urlParams.get('auth_error')) {
      urlParams.delete('auth_error');
      const cleanUrl = location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '');
      history.replaceState(null, '', cleanUrl);
      showErr('登录失败');
    }

    window.addEventListener('pageshow', () => {
      if (googleInFlight) {
        googleInFlight = false;
        setBtnSpinner(googleBtn, false, googleDefaultHtml);
        showErr('登录失败');
      }
    });

    /** 展开邮箱登录的第二步密码输入区域。 */
    function revealPasswordStep() {
      const email = emailInput.value.trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showErr('请输入有效的电子邮件地址。');
        emailInput.focus();
        return false;
      }
      showErr('');
      if (!passwordStepOpen) {
        passwordStepOpen = true;
        passReveal.classList.remove('is-collapsed');
        passReveal.removeAttribute('inert');
        subtitleEl.textContent = '请输入账号密码以完成登录。';
        submitBtn.textContent = '登录';
        stepNextBtn.hidden = true;
        setTimeout(() => passInput.focus(), 140);
      }
      return true;
    }

    stepNextBtn.addEventListener('click', revealPasswordStep);

    togglePassBtn.addEventListener('click', () => {
      const showing = passInput.type === 'text';
      passInput.type = showing ? 'password' : 'text';
      togglePassBtn.textContent = showing ? '显示' : '隐藏';
    });

    host.querySelector('#sub-ms-login').addEventListener('click', () => {
      showErr('Microsoft 登录暂不可用，请使用邮箱密码或 Google 账号登录。');
    });

    host.querySelector('#sub-apple-login').addEventListener('click', () => {
      showErr('Apple 登录暂不可用，请使用邮箱密码或 Google 账号登录。');
    });

    googleBtn.addEventListener('click', async () => {
      showErr('');
      googleInFlight = true;
      setBtnSpinner(googleBtn, true, googleDefaultHtml);
      try {
        const cfg = await getCloudConfig();
        if (!cfg.googleClientId || !cfg.googleRedirectUri || !window.crypto?.subtle) {
          throw new Error('Google sign-in unavailable');
        }
        const verifier = randomHex();
        const nonce = randomHex();
        const state = GOOGLE_STATE_PREFIX + randomHex();
        const challenge = btoa(String.fromCharCode(...await sha256Bytes(verifier)))
          .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
        const googleNonce = Array.from(await sha256Bytes(nonce), b => b.toString(16).padStart(2, '0')).join('');
        const targetReturn = returnTo || (location.origin === 'https://gpaway.cn' ? location.pathname : location.href);
        const payload = JSON.stringify({
          verifier,
          nonce,
          state,
          returnTo: targetReturn,
          startedAt: Date.now()
        });
        sessionStorage.setItem(GOOGLE_REQ_KEY, payload);
        if (isGpawayHost()) {
          const secure = location.protocol === 'https:' ? '; Secure' : '';
          document.cookie = `gpaway_oauth_req=${encodeURIComponent(payload)}; Path=/; Domain=.gpaway.cn${secure}; SameSite=Lax; Max-Age=600`;
        }
        sessionStorage.setItem('gpaway_tab_alive', '1');

        const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        authUrl.search = new URLSearchParams({
          client_id: cfg.googleClientId,
          redirect_uri: cfg.googleRedirectUri,
          response_type: 'code',
          scope: 'openid email',
          state,
          nonce: googleNonce,
          prompt: 'select_account',
          code_challenge: challenge,
          code_challenge_method: 'S256'
        });
        location.href = authUrl.href;
      } catch {
        googleInFlight = false;
        setBtnSpinner(googleBtn, false, googleDefaultHtml);
        showErr('登录失败');
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!passwordStepOpen) {
        revealPasswordStep();
        return;
      }
      const email = emailInput.value.trim();
      const password = passInput.value;
      if (!email || !password) {
        showErr('请输入邮箱和密码。');
        return;
      }
      showErr('');
      setBtnSpinner(submitBtn, true, '登录');
      try {
        const cfg = await getCloudConfig();
        const res = await fetch(`${cfg.url.replace(/\/$/, '')}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: cfg.key,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.access_token) {
          throw new Error('登录失败');
        }
        setSessionCookie(data.access_token);
        if (stopSketch) { stopSketch(); stopSketch = null; }
        host.hidden = true;
        host.innerHTML = '';
        if (typeof onSuccess === 'function') onSuccess();
      } catch {
        showErr('登录失败');
        setBtnSpinner(submitBtn, false, '登录');
      }
    });
  }

  window.GPAwaySubpageLogin = { mount, ensureTabSession, logout, clearSessionCookies };
})();
