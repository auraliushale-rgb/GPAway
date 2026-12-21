const fs = require('node:fs');

function patchOnce(src, from, to, label) {
  if (src.includes(to)) return src;
  const parts = src.split(from);
  if (parts.length !== 2) {
    throw new Error(`inject-user-security: expected 1 match for ${label}, got ${parts.length - 1}`);
  }
  return parts[0] + to + parts[1];
}

const PASSKEY_BUTTON_HTML = `            <button class="auth-provider-button" type="button" data-auth-provider="passkey">
              <svg class="auth-passkey-sketch" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="9" cy="7.5" r="3.4"/>
                <path d="M3.2 19.2c.6-3.3 2.9-5.2 5.8-5.2 1.2 0 2.3.3 3.2.9"/>
                <circle cx="17.2" cy="14.2" r="2.5"/>
                <path d="M17.2 16.7v4.5m0-2.1h2.2"/>
              </svg>
              <span class="auth-provider-label"><span>使用通行密钥登录</span></span>
            </button>`;

// 1. index.html: add Passkey button with minimalist sketch SVG after Microsoft in both mobile CTA and desktop auth card
{
  let html = fs.readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n');
  if (!html.includes('data-auth-provider="passkey"')) {
    const msBlock = `            <button class="auth-provider-button" type="button" data-auth-provider="microsoft">
              <span class="auth-microsoft-mark" aria-hidden="true"></span><span class="auth-provider-label"><span>使用</span> <span lang="en">Microsoft</span> <span>继续</span></span>
            </button>`;
    const count = html.split(msBlock).length - 1;
    if (count !== 2) {
      throw new Error(`inject-user-security: expected 2 microsoft buttons in index.html, got ${count}`);
    }
    html = html.split(msBlock).join(msBlock + '\n' + PASSKEY_BUTTON_HTML);
    fs.writeFileSync('index.html', html);
  }
}

// 2. assets/styles.css: eliminate full-page filter:blur lag behind modals and add .auth-passkey-sketch
{
  let css = fs.readFileSync('assets/styles.css', 'utf8').replace(/\r\n/g, '\n');
  css = patchOnce(
    css,
    '  --glass-dialog-material: rgb(250 251 253 / 61%);',
    '  --glass-dialog-material: rgb(252 253 255 / 95%);',
    'styles.css glass-dialog-material'
  );
  css = patchOnce(
    css,
`dialog:modal:where(:not(.lg-dialog))::backdrop {
  background: rgb(225 228 234 / 24%);
  opacity: 1;
  transition: opacity var(--dialog-enter-duration) var(--ease-out);
}
/* Apply the frost to the page so it also renders when WebKit skips backdrop filters on the top layer. */
body:has(#auth-page:not([hidden])) dialog:modal:where(:not(.lg-dialog))::backdrop {
  -webkit-backdrop-filter: var(--glass-dialog-page-filter);
  backdrop-filter: var(--glass-dialog-page-filter);
}

#app-shell:has(dialog:modal:not(.lg-dialog)) > :is(.masthead, main, .mobile-dock) {
  filter: var(--glass-dialog-page-filter);
}`,
`dialog:modal:where(:not(.lg-dialog))::backdrop {
  background: rgba(24, 28, 36, 0.28);
  opacity: 1;
  transition: opacity var(--dialog-enter-duration) var(--ease-out);
}`,
    'styles.css dialog backdrop lag fix'
  );
  css = patchOnce(
    css,
    'dialog[open]:where(:not(.lg-dialog)), dialog form { display: flex; flex-direction: column; }',
    'dialog[open]:where(:not(.lg-dialog)), dialog form { display: flex; flex-direction: column; }\ndialog[open]:where(:not(.lg-dialog)) { contain: layout paint style; }',
    'styles.css dialog containment'
  );
  if (!css.includes('.auth-passkey-sketch')) {
    css = patchOnce(
      css,
      '    linear-gradient(#ffb900 0 0) bottom right / 8px 8px no-repeat;\n}',
      '    linear-gradient(#ffb900 0 0) bottom right / 8px 8px no-repeat;\n}\n.auth-passkey-sketch {\n  width: 20px;\n  height: 20px;\n  flex: 0 0 20px;\n  display: block;\n}',
      'styles.css auth-passkey-sketch'
    );
  }
  fs.writeFileSync('assets/styles.css', css);
}

// 3. assets/compliance-overrides.css: remove agreement page blur + totp backdrop blur + resting will-change; add security card & recovery grid styles
{
  let css = fs.readFileSync('assets/compliance-overrides.css', 'utf8').replace(/\r\n/g, '\n');
  const agreeBlurBlock = `body:has(#agreement-dialog:modal) #app-shell > :is(.masthead, main, .mobile-dock) {\n  filter: var(--glass-dialog-page-filter);\n}`;
  if (css.includes(agreeBlurBlock)) {
    css = css.replace(agreeBlurBlock, '/* Modal page blur removed to prevent GPU jank on inner pages */');
  }
  css = patchOnce(
    css,
`@keyframes gp-totp-dialog-in {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes gp-totp-dialog-out {
  from {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  to {
    opacity: 0;
    transform: translateY(10px) scale(0.95);
  }
}`,
`@keyframes gp-totp-dialog-in {
  from {
    opacity: 0;
    transform: translate3d(0, 10px, 0) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}
@keyframes gp-totp-dialog-out {
  from {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    opacity: 0;
    transform: translate3d(0, 8px, 0) scale(0.97);
  }
}`,
    'compliance-overrides.css gp-totp-dialog keyframes'
  );
  css = patchOnce(
    css,
`.gp-totp-dialog {
  max-width: min(440px, calc(100vw - 28px));
  width: 100%;
  border-radius: 24px;
  padding: 0;
  will-change: transform, opacity;
}
.gp-totp-dialog[open] {
  animation: gp-totp-dialog-in 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.gp-totp-dialog[open]::backdrop {
  background: rgba(24, 28, 36, 0.26);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  animation: gp-totp-backdrop-in 0.26s ease forwards;
}
.gp-totp-dialog.is-closing {
  animation: gp-totp-dialog-out 0.2s cubic-bezier(0.4, 0, 1, 1) forwards !important;
}`,
`.gp-totp-dialog {
  max-width: min(440px, calc(100vw - 28px));
  width: 100%;
  border-radius: 24px;
  padding: 0;
  contain: layout paint style;
}
.gp-totp-dialog[open] {
  animation: gp-totp-dialog-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.gp-totp-dialog[open]::backdrop {
  background: rgba(24, 28, 36, 0.28);
  animation: gp-totp-backdrop-in 0.18s ease forwards;
}
.gp-totp-dialog.is-closing {
  animation: gp-totp-dialog-out 0.16s cubic-bezier(0.4, 0, 1, 1) forwards !important;
}`,
    'compliance-overrides.css gp-totp-dialog perf'
  );
  if (!css.includes('.gp-recovery-grid')) {
    css += `
/* ==================== 通行密钥、验证器说明小字与恢复码展示样式 ==================== */
.gp-totp-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.gp-totp-desc {
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--ink-secondary, rgba(46, 48, 54, 0.62));
}
.button.is-added,
.gp-totp-added-btn {
  opacity: 0.72;
  cursor: default;
  color: #1f5c35 !important;
  background: rgba(31, 92, 53, 0.09) !important;
  border-color: rgba(31, 92, 53, 0.2) !important;
}
.gp-recovery-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 16px;
}
.gp-recovery-code-item {
  display: block;
  padding: 9px 10px;
  border-radius: 10px;
  background: rgba(46, 48, 54, 0.06);
  border: 1px solid rgba(46, 48, 54, 0.1);
  color: var(--ink-strong, #22242A);
  font-size: 0.86rem;
  letter-spacing: 0.04em;
  text-align: center;
  user-select: all;
}
.gp-recovery-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
}
.gp-recovery-actions .button {
  flex: 1 1 auto;
}
.gp-reset-choice-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 14px;
}
.gp-reset-choice-tabs .button.is-active {
  background: #17191d !important;
  color: #fff !important;
  border-color: #17191d !important;
}
.gp-support-note {
  margin: 12px 0 0;
  font-size: 0.8rem;
  line-height: 1.55;
  text-align: center;
  color: var(--ink-secondary, rgba(46, 48, 54, 0.66));
  overflow-wrap: anywhere;
}
.gp-passkey-recovery-hint {
  display: block;
  width: 100%;
  margin: 8px 0 0;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--ink-secondary, rgba(46, 48, 54, 0.78));
  font-size: 0.84rem;
  text-align: center;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
`;
  }
  fs.writeFileSync('assets/compliance-overrides.css', css);
}

// 4. assets/liquid-glass-auth.js: stop glow tracking inside dialogs + handle passkey login cleanly
{
  let js = fs.readFileSync('assets/liquid-glass-auth.js', 'utf8').replace(/\r\n/g, '\n');
  js = patchOnce(
    js,
    "const targets = '.masthead, .auth-card, .card, .overview-card, .start-card, dialog[open]:not(.lg-dialog), .mobile-dock:not([data-glisse-enhanced]), .mobile-courses-nav:not(:has([data-glisse-enhanced])), .term-picker-menu';",
    "const targets = '.masthead, .auth-card, .card, .overview-card, .start-card, .mobile-dock:not([data-glisse-enhanced]), .mobile-courses-nav:not(:has([data-glisse-enhanced])), .term-picker-menu';",
    'liquid-glass-auth.js glow targets'
  );
  if (!js.includes("if (provider === 'passkey')")) {
    js = patchOnce(
      js,
`    async function loginWithProvider(button, provider) {
      if (providerButton) return;
      providerButton = button;
      button.disabled = true;
      showError('');
      showButtonSpinner(button, provider === 'microsoft' ? '正在前往 Microsoft' : '正在登录');`,
`    function showPasskeyRecoveryHint() {
      let btn = form.querySelector('.gp-passkey-recovery-hint');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gp-passkey-recovery-hint';
        btn.textContent = '无法使用通行密钥？使用恢复码验证';
        btn.addEventListener('click', () => {
          window.__gpawayOpenRecoveryLoginDialog?.(userInput.value.trim());
        });
        errorEl.after(btn);
      }
      btn.hidden = false;
    }

    async function loginWithProvider(button, provider) {
      if (providerButton) return;
      if (provider === 'passkey') {
        providerButton = button;
        button.disabled = true;
        showError('');
        showButtonSpinner(button, '正在验证通行密钥');
        try {
          await window.__gpawayCloud.passkeyLogin();
        } catch (error) {
          const message = error?.name === 'NotAllowedError' || error?.name === 'AbortError'
            ? '已取消通行密钥验证，请重试或使用恢复码验证。'
            : (error?.message || '通行密钥验证失败，请使用恢复码验证或发送邮件至 support@gpaway.cn 说明情况。');
          showError(message);
          showPasskeyRecoveryHint();
          window.__gpawayAnnounce?.(message);
        } finally {
          resetProviderButton(button);
        }
        return;
      }
      providerButton = button;
      button.disabled = true;
      showError('');
      showButtonSpinner(button, provider === 'microsoft' ? '正在前往 Microsoft' : '正在登录');`,
      'liquid-glass-auth.js passkey login'
    );
  }
  fs.writeFileSync('assets/liquid-glass-auth.js', js);
}

// 5. assets/cloud-account-entry.js: add passkeyLogin & finishRecoveryResetLogin
{
  let js = fs.readFileSync('assets/cloud-account-entry.js', 'utf8').replace(/\r\n/g, '\n');
  if (!js.includes('async passkeyLogin()')) {
    js = patchOnce(
      js,
      '    save: queueSave,',
`    async passkeyLogin() {
      const b64uToBytes = (str) => {
        const pad = '='.repeat((4 - (str.length % 4)) % 4);
        const raw = atob((String(str || '').replace(/-/g, '+').replace(/_/g, '/')) + pad);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return out;
      };
      const bytesToB64u = (buf) => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/g, '');
      };
      if (!window.PublicKeyCredential || !navigator.credentials?.get) {
        throw Object.assign(new Error('当前浏览器不支持通行密钥。'), { code: 'unsupported' });
      }
      const optRes = await fetch('/api/user-totp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'passkey-login-options' })
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData?.ok || !optData?.options) {
        throw new Error(optData.error || '无法启动通行密钥验证。');
      }
      const cred = await navigator.credentials.get({
        publicKey: {
          challenge: b64uToBytes(optData.options.challenge),
          rpId: optData.options.rpId,
          timeout: optData.options.timeout || 60000,
          userVerification: optData.options.userVerification || 'required'
        }
      });
      if (!cred) throw Object.assign(new Error('已取消通行密钥验证。'), { name: 'NotAllowedError' });
      const verRes = await fetch('/api/user-totp', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'passkey-login-verify',
          challengeId: optData.challengeId,
          credential: {
            id: cred.id,
            rawId: bytesToB64u(cred.rawId),
            type: cred.type,
            response: {
              clientDataJSON: bytesToB64u(cred.response.clientDataJSON),
              authenticatorData: bytesToB64u(cred.response.authenticatorData),
              signature: bytesToB64u(cred.response.signature),
              userHandle: cred.response.userHandle ? bytesToB64u(cred.response.userHandle) : null
            }
          }
        })
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok || !verData?.ok || !verData?.tokenHash || !verData?.proofToken) {
        throw new Error(verData.error || '通行密钥验证失败。');
      }
      return this.finishRecoveryResetLogin(verData.tokenHash, verData.proofToken);
    },
    async finishRecoveryResetLogin(tokenHash, proofToken) {
      sessionStorage.setItem(pending2faKey, '1');
      try {
        const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
        if (error || !data?.user || !data?.session?.access_token) {
          throw error || new Error('登录会话创建失败。');
        }
        const pr = await fetch('/api/user-totp', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + data.session.access_token
          },
          body: JSON.stringify({ action: 'prove-auth-session', proofToken })
        });
        if (!pr.ok) throw new Error('安全会话确认失败。');
        await attach(data.user, data.session);
      } catch (err) {
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
        clearSharedCookie('gpaway_at');
        throw err;
      } finally {
        sessionStorage.removeItem(pending2faKey);
      }
    },
    save: queueSave,`,
      'cloud-account-entry.js passkeyLogin'
    );
  }
  fs.writeFileSync('assets/cloud-account-entry.js', js);
}

// 6. assets/site-i18n.js: drop expensive subtree querySelector on attribute mutations + translate Passkey label
{
  let js = fs.readFileSync('assets/site-i18n.js', 'utf8').replace(/\r\n/g, '\n');
  js = patchOnce(
    js,
`          if (t?.nodeType === 1 && (
            t === document.body ||
            t.id === 'auth-page' ||
            t.matches?.('.auth-page, header.auth-topbar, header.terms-topbar') ||
            (t.closest?.('.auth-page') === null && t.querySelector?.('header.auth-topbar, header.terms-topbar'))
          )) {`,
`          if (t?.nodeType === 1 && (
            t === document.body ||
            t.id === 'auth-page' ||
            t.id === 'app-shell' ||
            t.matches?.('.auth-page, header.auth-topbar, header.terms-topbar')
          )) {`,
    'site-i18n.js layout observer perf'
  );
  if (!js.includes('Sign in with Passkey')) {
    js = patchOnce(
      js,
`        } else if (/^使用\\s*Microsoft\\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text) || /^Continue with Microsoft\\s+Continue$/i.test(text)) {
          el.textContent = 'Continue with Microsoft';
        }`,
`        } else if (/^使用\\s*Microsoft\\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text) || /^Continue with Microsoft\\s+Continue$/i.test(text)) {
          el.textContent = 'Continue with Microsoft';
        } else if (/^使用通行密[钥鑰](?:登录|登入)$/i.test(text)) {
          el.textContent = 'Sign in with Passkey';
        }`,
      'site-i18n.js passkey label en'
    );
    js = patchOnce(
      js,
`        } else if (/^使用\\s*Microsoft\\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text)) {
          el.textContent = '使用 Microsoft 繼續';
        }`,
`        } else if (/^使用\\s*Microsoft\\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text)) {
          el.textContent = '使用 Microsoft 繼續';
        } else if (/^使用通行密[钥鑰](?:登录|登入)$/i.test(text)) {
          el.textContent = '使用通行密鑰登入';
        }`,
      'site-i18n.js passkey label zh-Hant'
    );
  }
  fs.writeFileSync('assets/site-i18n.js', js);
}

// 7. assets/i18n-dict-en.js: append exact English translations (zero em/en dashes)
{
  let js = fs.readFileSync('assets/i18n-dict-en.js', 'utf8').replace(/\r\n/g, '\n');
  if (!js.includes("'通行密钥'")) {
    const entries = `
  Object.assign(EXACT, {
    '使用通行密钥登录': 'Sign in with Passkey',
    '通行密钥': 'Passkey',
    '设置通行密钥': 'Set Up Passkey',
    '通行密钥是一种更强的保护措施': 'Passkeys provide stronger account protection.',
    '登录时额外输入动态验证码': 'Require a verification code when signing in.',
    '已添加': 'Added',
    '保存备用恢复码': 'Save Recovery Codes',
    '保存新的恢复码': 'Save New Recovery Codes',
    '复制全部恢复码': 'Copy All Recovery Codes',
    '我已妥善保存': 'I Have Saved Them',
    '我已妥善保存并进入系统': 'I Have Saved Them and Continue',
    '无法使用动态验证器？使用恢复码验证': 'Cannot use your authenticator? Use a recovery code',
    '无法使用通行密钥？使用恢复码验证': 'Cannot use your passkey? Use a recovery code',
    '使用恢复码验证': 'Verify With Recovery Code',
    '恢复码': 'Recovery Code',
    '请输入恢复码': 'Enter recovery code',
    '验证恢复码并继续': 'Verify Recovery Code and Continue',
    '若恢复码也无法使用，请发送邮件至 support@gpaway.cn 说明情况。': 'If you cannot use a recovery code either, email support@gpaway.cn and explain your situation.',
    '重置验证方式': 'Reset Verification Method',
    '使用恢复码后必须重置动态验证器或通行密钥。': 'After using a recovery code, you must reset your authenticator or passkey.',
    '使用恢复码后必须重置通行密钥或动态验证器。': 'After using a recovery code, you must reset your passkey or authenticator.',
    '重置通行密钥': 'Reset Passkey',
    '重置动态验证器': 'Reset Authenticator',
    '创建新通行密钥': 'Create New Passkey',
    '完成重置并继续': 'Complete Reset and Continue',
    '点击下方按钮创建新的通行密钥，完成后原有通行密钥将全部失效。': 'Click below to create a new passkey. Any previous passkeys will be invalidated.',
    '请立即复制并妥善离线保存以下恢复码，关闭后将无法再次查看。': 'Copy and store these recovery codes offline now. You will not be able to view them again after closing.',
    '无法使用通行密钥或动态验证器时，可使用以下恢复码登录并重置验证方式。请立即复制并离线保存，关闭后将无法再次查看。': 'Use these recovery codes to sign in and reset your verification method if your passkey or authenticator is unavailable. Save them offline now; you will not see them again after closing.'
  });
`;
    js = patchOnce(
      js,
      '  const DICT_EN = { EXACT, PATTERNS, FRAGMENTS };',
      entries + '\n  const DICT_EN = { EXACT, PATTERNS, FRAGMENTS };',
      'i18n-dict-en.js security strings'
    );
    fs.writeFileSync('assets/i18n-dict-en.js', js);
  }
}

// 8. assets/i18n-zh-hant.js: add unambiguous security phrases
{
  let js = fs.readFileSync('assets/i18n-zh-hant.js', 'utf8').replace(/\r\n/g, '\n');
  if (!js.includes('["使用通行密钥登录"')) {
    const phrases = `    ["使用通行密钥登录", "使用通行密鑰登入"],
    ["通行密钥是一种更强的保护措施", "通行密鑰是一種更強的保護措施"],
    ["登录时额外输入动态验证码", "登入時額外輸入動態驗證碼"],
    ["设置通行密钥", "設定通行密鑰"],
    ["重置通行密钥", "重設通行密鑰"],
    ["重置动态验证器", "重設動態驗證器"],
    ["创建新通行密钥", "建立新通行密鑰"],
    ["通行密钥", "通行密鑰"],
    ["恢复码", "復原碼"],
    ["已添加", "已新增"],
    ["无法验证", "無法驗證"],
`;
    js = patchOnce(
      js,
      '  const PHRASES = [\n',
      '  const PHRASES = [\n' + phrases,
      'i18n-zh-hant.js security phrases'
    );
    fs.writeFileSync('assets/i18n-zh-hant.js', js);
  }
}
