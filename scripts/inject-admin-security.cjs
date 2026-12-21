const fs = require('node:fs');

function replaceOnce(src, target, replacement, label) {
  const parts = src.split(target);
  if (parts.length !== 2) {
    throw new Error(`inject-admin-security: expected 1 match for "${label}", got ${parts.length - 1}`);
  }
  return parts[0] + replacement + parts[1];
}

const SECURITY_STYLE = `
  <style id="gp-admin-security-style">
    #admin-auth-section.is-minimal-auth .auth-card {
      padding: 36px 28px !important;
      gap: 0 !important;
    }
    #admin-auth-section.is-minimal-auth .auth-card-head {
      display: none !important;
    }
    #admin-auth-section.is-minimal-auth #admin-auth-feedback:empty {
      display: none !important;
      margin: 0 !important;
    }
    #admin-auth-section.is-minimal-auth #admin-auth-feedback.is-visible {
      margin: 0 0 14px !important;
      text-align: center;
    }
    #admin-auth-section #admin-passkey-view[hidden],
    #admin-auth-section #admin-passkey-totp-form[hidden],
    #admin-auth-section #admin-recovery-view[hidden],
    #admin-auth-section #recovery-code-form[hidden],
    #admin-auth-section #recovery-passkey-step[hidden],
    #admin-auth-section #recovery-totp-step[hidden],
    #admin-auth-section #recovery-codes-step[hidden] {
      display: none !important;
    }
    #admin-auth-section #btn-admin-passkey-login {
      margin-top: 0 !important;
      width: 100%;
    }
    #admin-auth-section #admin-passkey-totp-form {
      margin: 0 !important;
    }
    #admin-auth-section #passkey-totp-code {
      width: 100%;
      margin: 0 !important;
      box-sizing: border-box;
      text-align: center;
      letter-spacing: 0.32em;
      font-variant-numeric: tabular-nums;
    }
    #admin-auth-section .ad-recovery-codes-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin: 10px 0 14px;
    }
    .ad-recovery-code-item {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px 10px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #141415;
      color: #EDEDED;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
      letter-spacing: 0.04em;
      user-select: all;
    }
    @media (max-width: 540px) {
      #admin-auth-section .ad-recovery-codes-grid {
        grid-template-columns: 1fr;
      }
    }
  </style>`;

const AUTH_VIEWS_MARKUP = `
        <div id="admin-passkey-view" class="auth-fields" hidden>
          <button type="button" id="btn-admin-passkey-login" class="button primary auth-submit">使用通行密钥登录</button>
        </div>

        <form id="admin-passkey-totp-form" class="auth-fields" hidden novalidate autocomplete="off">
          <input id="passkey-totp-code" class="ad-totp-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="6 位动态验证码" required>
        </form>

        <div id="admin-recovery-view" class="auth-fields" hidden>
          <form id="recovery-code-form" class="auth-fields" novalidate autocomplete="off">
            <label class="auth-field">
              <span>离线恢复码</span>
              <input id="recovery-code-input" type="text" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" required>
            </label>
            <button type="submit" id="btn-recovery-verify-code" class="button primary auth-submit" style="margin-top:16px;">验证恢复码</button>
          </form>
          <div id="recovery-passkey-step" class="auth-fields" hidden>
            <button type="button" id="btn-recovery-bind-passkey" class="button primary auth-submit">绑定新通行密钥</button>
          </div>
          <div id="recovery-totp-step" class="auth-fields" hidden>
            <div class="ad-qr-wrap">
              <div id="recovery-qr-box" class="ad-qr-box" aria-label="验证器绑定二维码"></div>
              <div class="ad-secret-row">
                <span id="recovery-secret-text" class="ad-secret-code"></span>
                <button type="button" id="btn-recovery-copy-secret" class="ad-copy-btn">复制密钥</button>
              </div>
            </div>
            <form id="recovery-totp-form" class="auth-fields" novalidate autocomplete="off">
              <input id="recovery-totp-code" class="ad-totp-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位数字" required>
              <button type="submit" id="btn-recovery-complete" class="button primary auth-submit" style="margin-top:16px;">完成重置</button>
            </form>
          </div>
          <div id="recovery-codes-step" class="auth-fields" hidden>
            <div id="recovery-codes-list" class="ad-recovery-codes-grid"></div>
            <div class="ai-preset-row">
              <button type="button" id="btn-recovery-copy-all" class="ad-btn ad-btn-sm">复制全部</button>
              <button type="button" id="btn-recovery-download" class="ad-btn ad-btn-sm">下载 (.txt)</button>
            </div>
            <button type="button" id="btn-recovery-enter-dash" class="button primary auth-submit" style="margin-top:16px;">进入后台</button>
          </div>
        </div>`;

function injectAdminSecurity() {
  const file = 'admin.html';
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (html.includes('id="admin-passkey-view"')) {
    return;
  }

  html = replaceOnce(
    html,
    '<script defer src="/assets/admin-members.js"></script>',
    '<script defer src="/assets/admin-members.js"></script>\n  <script defer src="/assets/admin-security.js"></script>' + SECURITY_STYLE,
    'admin-security script and style'
  );

  // Default to minimal auth card with zero flash of legacy headings/hints
  html = replaceOnce(
    html,
    'class="auth-page admin-auth-page" aria-labelledby="admin-hero-heading" hidden>',
    'class="auth-page admin-auth-page is-minimal-auth" aria-labelledby="admin-hero-heading" hidden>',
    'default minimal auth section'
  );

  html = replaceOnce(
    html,
    `          <div class="admin-auth-aux" id="confirm-back-wrap" hidden>
            <button type="button" id="btn-confirm-back-login" class="admin-auth-link">返回登录</button>
          </div>
        </form>
      </div>`,
    `          <div class="admin-auth-aux" id="confirm-back-wrap" hidden>
            <button type="button" id="btn-confirm-back-login" class="admin-auth-link">返回登录</button>
          </div>
        </form>${AUTH_VIEWS_MARKUP}
      </div>`,
    'passkey totp and recovery views'
  );

  html = replaceOnce(
    html,
    `      async function showAuthView(push = true) {
        detailVersion++;
        detailRequests.clear();
        dashSection.hidden = true;
        authSection.hidden = false;
        syncPath('/login', push);
        if (window.GPAwayAuthSketch) {
          if (stopSketch) stopSketch();
          stopSketch = window.GPAwayAuthSketch.start(authSection);
        }
        try {
          const stRes = await fetch('/api/admin?action=auth-status', { credentials: 'include' });
          const st = await stRes.json().catch(() => ({}));
          totpIsEnabled = Boolean(st.totpEnabled);
          setTotpView(totpIsEnabled ? 'login' : 'init');
        } catch {
          totpIsEnabled = true;
          setTotpView('login');
        }
      }`,
    `      window.GPAwayAdminLoadDashboard = loadDashboard;
      async function showAuthView(push = true) {
        detailVersion++;
        detailRequests.clear();
        dashSection.hidden = true;
        authSection.hidden = false;
        if (location.pathname !== '/recovery' && location.hash !== '#recovery') {
          syncPath('/login', push);
        }
        if (window.GPAwayAuthSketch) {
          if (stopSketch) stopSketch();
          stopSketch = window.GPAwayAuthSketch.start(authSection);
        }
        if (typeof window.GPAwayAdminSecurityAuth === 'function') {
          await window.GPAwayAdminSecurityAuth();
        }
      }`,
    'showAuthView security delegation'
  );

  fs.writeFileSync(file, html);
}

injectAdminSecurity();
