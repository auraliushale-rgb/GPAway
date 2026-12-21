(() => {
  const authSection = document.getElementById('admin-auth-section');
  const dashSection = document.getElementById('admin-dashboard-section');
  if (!authSection || !dashSection) return;

  const cardHead = authSection.querySelector('.auth-card-head');
  const cardTitle = document.getElementById('admin-card-title');
  const cardSubtitle = document.getElementById('admin-card-subtitle');
  const authFeedback = document.getElementById('admin-auth-feedback');
  const legacyLoginForm = document.getElementById('admin-totp-login-form');
  const legacyInitForm = document.getElementById('admin-totp-init-form');
  const legacyConfirmForm = document.getElementById('admin-totp-confirm-form');
  const legacyBindBtn = document.getElementById('btn-show-bind-totp');

  const passkeyView = document.getElementById('admin-passkey-view');
  const passkeyBtn = document.getElementById('btn-admin-passkey-login');
  const legacyFallbackWrap = document.getElementById('passkey-legacy-fallback-wrap');
  const legacyFallbackBtn = document.getElementById('btn-passkey-legacy-fallback');

  const passkeyTotpForm = document.getElementById('admin-passkey-totp-form');
  const passkeyTotpInput = document.getElementById('passkey-totp-code');

  const recoveryView = document.getElementById('admin-recovery-view');
  const recoveryCodeForm = document.getElementById('recovery-code-form');
  const recoveryCodeInput = document.getElementById('recovery-code-input');
  const recoveryCodeBtn = document.getElementById('btn-recovery-verify-code');
  const recoveryPasskeyStep = document.getElementById('recovery-passkey-step');
  const recoveryPasskeyBtn = document.getElementById('btn-recovery-bind-passkey');
  const recoveryTotpStep = document.getElementById('recovery-totp-step');
  const recoveryQrBox = document.getElementById('recovery-qr-box');
  const recoverySecretText = document.getElementById('recovery-secret-text');
  const recoveryCopySecretBtn = document.getElementById('btn-recovery-copy-secret');
  const recoveryTotpForm = document.getElementById('recovery-totp-form');
  const recoveryTotpInput = document.getElementById('recovery-totp-code');
  const recoveryTotpBtn = document.getElementById('btn-recovery-complete');
  const recoveryCodesStep = document.getElementById('recovery-codes-step');
  const recoveryCodesList = document.getElementById('recovery-codes-list');
  const recoveryCopyAllBtn = document.getElementById('btn-recovery-copy-all');
  const recoveryDownloadBtn = document.getElementById('btn-recovery-download');
  const recoveryEnterBtn = document.getElementById('btn-recovery-enter-dash');

  const enrollBar = document.getElementById('security-enroll-bar');
  const enrollOpenBtn = document.getElementById('btn-open-security-enroll');
  const enrollDialog = document.getElementById('security-enroll-dialog');
  const enrollCloseBtn = document.getElementById('btn-enroll-close');
  const enrollPasskeySection = document.getElementById('enroll-passkey-section');
  const enrollAddPasskeyBtn = document.getElementById('btn-enroll-add-passkey');
  const enrollTotpSection = document.getElementById('enroll-totp-section');
  const enrollInitTotpBtn = document.getElementById('btn-enroll-init-totp');
  const enrollTotpConfirmWrap = document.getElementById('enroll-totp-confirm-wrap');
  const enrollQrBox = document.getElementById('enroll-qr-box');
  const enrollSecretText = document.getElementById('enroll-secret-text');
  const enrollCopySecretBtn = document.getElementById('btn-enroll-copy-secret');
  const enrollTotpForm = document.getElementById('enroll-totp-form');
  const enrollTotpInput = document.getElementById('enroll-totp-code');
  const enrollTotpConfirmBtn = document.getElementById('btn-enroll-confirm-totp');
  const enrollCodesSection = document.getElementById('enroll-codes-section');
  const enrollCodesList = document.getElementById('enroll-codes-list');
  const enrollCopyAllBtn = document.getElementById('btn-enroll-copy-all');
  const enrollDownloadBtn = document.getElementById('btn-enroll-download');
  const enrollError = document.getElementById('enroll-modal-error');

  let authState = { authMode: 'locked', hasPasskey: true, totpEnabled: true, hasStage: false };
  let secStatus = null;
  let lastRecoveryCodes = [];
  let lastEnrollSecret = '';
  let lastRecoverySecret = '';
  let submittingTotp = false;

  function b64uToBytes(str) {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64u(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function prepareCreationOptions(pub) {
    return {
      ...pub,
      challenge: b64uToBytes(pub.challenge),
      user: { ...pub.user, id: b64uToBytes(pub.user.id) },
      excludeCredentials: (pub.excludeCredentials || []).map(c => ({ ...c, id: b64uToBytes(c.id) }))
    };
  }

  function prepareRequestOptions(pub) {
    return {
      ...pub,
      challenge: b64uToBytes(pub.challenge),
      allowCredentials: (pub.allowCredentials || []).map(c => ({ ...c, id: b64uToBytes(c.id) }))
    };
  }

  function serializeAttestation(cred) {
    const r = cred.response;
    return {
      id: cred.id,
      rawId: bytesToB64u(cred.rawId),
      type: cred.type,
      response: {
        clientDataJSON: bytesToB64u(r.clientDataJSON),
        attestationObject: bytesToB64u(r.attestationObject),
        transports: typeof r.getTransports === 'function' ? r.getTransports() : []
      }
    };
  }

  function serializeAssertion(cred) {
    const r = cred.response;
    return {
      id: cred.id,
      rawId: bytesToB64u(cred.rawId),
      type: cred.type,
      response: {
        clientDataJSON: bytesToB64u(r.clientDataJSON),
        authenticatorData: bytesToB64u(r.authenticatorData),
        signature: bytesToB64u(r.signature),
        userHandle: r.userHandle ? bytesToB64u(r.userHandle) : null
      }
    };
  }

  function showErr(msg, isOk = false) {
    if (!authFeedback) return;
    authFeedback.textContent = msg || '';
    authFeedback.style.color = isOk ? '#4CC38A' : '#F87171';
    authFeedback.classList.toggle('is-visible', Boolean(msg));
  }

  function setBusy(btn, busy, label) {
    if (!btn) return;
    btn.disabled = busy;
    if (busy) btn.innerHTML = '<span class="gp-spinner" aria-hidden="true"></span>';
    else btn.textContent = label;
  }

  function renderRecoveryCodes(targetEl, codes) {
    if (!targetEl) return;
    targetEl.replaceChildren();
    codes.forEach(code => {
      const li = document.createElement('code');
      li.className = 'ad-recovery-code-item';
      li.textContent = code;
      targetEl.appendChild(li);
    });
  }

  function downloadCodesFile(codes) {
    const content = 'GPAway Admin Recovery Codes\n\n' + codes.join('\n') + '\n';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gpaway-admin-recovery-codes.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function hideAllAuthViews() {
    if (legacyLoginForm) legacyLoginForm.hidden = true;
    if (legacyInitForm) legacyInitForm.hidden = true;
    if (legacyConfirmForm) legacyConfirmForm.hidden = true;
    if (passkeyView) passkeyView.hidden = true;
    if (passkeyTotpForm) passkeyTotpForm.hidden = true;
    if (recoveryView) recoveryView.hidden = true;
    if (legacyBindBtn) legacyBindBtn.hidden = true;
  }

  function setMinimalMode(minimal) {
    authSection.classList.toggle('is-minimal-auth', Boolean(minimal));
    if (cardHead) cardHead.hidden = Boolean(minimal);
    if (cardTitle) cardTitle.hidden = Boolean(minimal);
    if (cardSubtitle) cardSubtitle.hidden = Boolean(minimal);
  }

  function showPasskeyStep1() {
    hideAllAuthViews();
    showErr('');
    setMinimalMode(true);
    if (passkeyView) passkeyView.hidden = false;
    if (legacyFallbackWrap) {
      legacyFallbackWrap.hidden = authState.authMode === 'locked' || !authState.totpEnabled;
    }
  }

  function showPasskeyStep2() {
    hideAllAuthViews();
    showErr('');
    setMinimalMode(true);
    submittingTotp = false;
    if (passkeyTotpForm) passkeyTotpForm.hidden = false;
    if (passkeyTotpInput) {
      passkeyTotpInput.value = '';
      passkeyTotpInput.disabled = false;
      setTimeout(() => passkeyTotpInput.focus(), 40);
    }
  }

  function showLegacyLoginFallback() {
    if (authState.authMode === 'locked') {
      showPasskeyStep1();
      return;
    }
    hideAllAuthViews();
    showErr('');
    setMinimalMode(false);
    if (cardTitle) cardTitle.textContent = '动态验证登录';
    if (cardSubtitle) cardSubtitle.textContent = '';
    if (legacyLoginForm) legacyLoginForm.hidden = false;
    if (legacyBindBtn) legacyBindBtn.hidden = true;
    const inp = document.getElementById('totp-login-code');
    if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 40); }
  }

  function showRecoveryStep(step) {
    hideAllAuthViews();
    showErr('');
    setMinimalMode(false);
    if (cardTitle) cardTitle.textContent = '重置验证';
    if (cardSubtitle) cardSubtitle.textContent = '';
    if (recoveryView) recoveryView.hidden = false;
    if (recoveryCodeForm) recoveryCodeForm.hidden = step !== 'code';
    if (recoveryPasskeyStep) recoveryPasskeyStep.hidden = step !== 'passkey';
    if (recoveryTotpStep) recoveryTotpStep.hidden = step !== 'totp';
    if (recoveryCodesStep) recoveryCodesStep.hidden = step !== 'codes';
    if (step === 'code' && recoveryCodeInput) {
      recoveryCodeInput.value = '';
      setTimeout(() => recoveryCodeInput.focus(), 40);
    }
  }

  async function initAuthView() {
    const isRecovery = location.pathname === '/recovery' || location.hash === '#recovery';
    if (isRecovery) {
      showRecoveryStep('code');
      return true;
    }

    try {
      const res = await fetch('/api/admin?action=auth-status', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        authState = {
          authMode: data.authMode === 'locked' ? 'locked' : 'enrolling',
          hasPasskey: Boolean(data.hasPasskey),
          totpEnabled: Boolean(data.totpEnabled),
          hasStage: Boolean(data.hasStage)
        };
      }
    } catch {}

    if (authState.hasStage) {
      showPasskeyStep2();
      return true;
    }
    if (authState.authMode === 'locked' || authState.hasPasskey) {
      showPasskeyStep1();
      return true;
    }
    // Phase 1 bootstrap before first passkey is added: allow legacy TOTP login
    showLegacyLoginFallback();
    return true;
  }

  async function submitPasskeyLogin() {
    if (!window.PublicKeyCredential) {
      showErr('当前浏览器不支持通行密钥');
      return;
    }
    showErr('');
    setBusy(passkeyBtn, true, '使用通行密钥登录');
    try {
      const optRes = await fetch('/api/admin?action=passkey-auth-options', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData.publicKey) throw new Error(optData.error || '无法发起通行密钥验证');

      const cred = await navigator.credentials.get({
        publicKey: prepareRequestOptions(optData.publicKey)
      });
      if (!cred) throw new Error('已取消通行密钥验证');

      const verRes = await fetch('/api/admin?action=passkey-auth-verify', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge: optData.publicKey.challenge,
          credential: serializeAssertion(cred)
        })
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok) throw new Error(verData.error || '通行密钥验证失败');

      showPasskeyStep2();
    } catch (err) {
      if (err?.name === 'NotAllowedError') showErr('已取消或验证超时');
      else showErr(err?.message || '通行密钥验证失败');
    } finally {
      setBusy(passkeyBtn, false, '使用通行密钥登录');
    }
  }

  async function submitPasskeyTotpStep2() {
    if (submittingTotp || !passkeyTotpInput) return;
    const code = passkeyTotpInput.value.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) return;
    submittingTotp = true;
    passkeyTotpInput.disabled = true;
    showErr('');
    try {
      const res = await fetch('/api/admin?action=login-totp-step2', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.restart) {
          showPasskeyStep1();
          showErr(data.error || '请重新验证通行密钥');
          return;
        }
        passkeyTotpInput.value = '';
        passkeyTotpInput.disabled = false;
        passkeyTotpInput.focus();
        showErr(data.error || '验证码不正确');
        return;
      }
      if (typeof window.GPAwayAdminLoadDashboard === 'function') {
        await window.GPAwayAdminLoadDashboard(true);
      } else {
        location.replace('/overview');
      }
    } catch {
      passkeyTotpInput.value = '';
      passkeyTotpInput.disabled = false;
      passkeyTotpInput.focus();
      showErr('网络异常，请重试');
    } finally {
      submittingTotp = false;
    }
  }

  // Bind login events
  passkeyBtn?.addEventListener('click', submitPasskeyLogin);
  legacyFallbackBtn?.addEventListener('click', showLegacyLoginFallback);

  passkeyTotpInput?.addEventListener('input', () => {
    const clean = passkeyTotpInput.value.replace(/\D/g, '').slice(0, 6);
    passkeyTotpInput.value = clean;
    if (clean.length === 6) submitPasskeyTotpStep2();
  });
  passkeyTotpForm?.addEventListener('submit', e => {
    e.preventDefault();
    submitPasskeyTotpStep2();
  });

  // Recovery events
  recoveryCodeForm?.addEventListener('submit', async e => {
    e.preventDefault();
    showErr('');
    setBusy(recoveryCodeBtn, true, '验证恢复码');
    try {
      const res = await fetch('/api/admin?action=recovery-verify-code', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: recoveryCodeInput.value.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '恢复码无效');
      showRecoveryStep('passkey');
    } catch (err) {
      showErr(err.message || '恢复码无效');
    } finally {
      setBusy(recoveryCodeBtn, false, '验证恢复码');
    }
  });

  recoveryPasskeyBtn?.addEventListener('click', async () => {
    showErr('');
    setBusy(recoveryPasskeyBtn, true, '绑定新通行密钥');
    try {
      const optRes = await fetch('/api/admin?action=recovery-passkey-options', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData.publicKey) throw new Error(optData.error || '无法发起通行密钥注册');

      const cred = await navigator.credentials.create({
        publicKey: prepareCreationOptions(optData.publicKey)
      });
      if (!cred) throw new Error('已取消绑定');

      const verRes = await fetch('/api/admin?action=recovery-passkey-verify', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge: optData.publicKey.challenge,
          credential: serializeAttestation(cred)
        })
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok) throw new Error(verData.error || '绑定失败');

      const initRes = await fetch('/api/admin?action=recovery-totp-init', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const initData = await initRes.json().catch(() => ({}));
      if (!initRes.ok || !initData.qrSvg) throw new Error(initData.error || '无法生成二维码');
      lastRecoverySecret = initData.secret || '';
      if (recoveryQrBox) recoveryQrBox.innerHTML = initData.qrSvg;
      if (recoverySecretText) recoverySecretText.textContent = lastRecoverySecret.replace(/(.{4})/g, '$1 ').trim();
      showRecoveryStep('totp');
    } catch (err) {
      if (err?.name === 'NotAllowedError') showErr('已取消或验证超时');
      else showErr(err.message || '绑定失败');
    } finally {
      setBusy(recoveryPasskeyBtn, false, '绑定新通行密钥');
    }
  });

  recoveryCopySecretBtn?.addEventListener('click', () => {
    if (!lastRecoverySecret) return;
    navigator.clipboard?.writeText(lastRecoverySecret).catch(() => {});
  });

  recoveryTotpInput?.addEventListener('input', () => {
    recoveryTotpInput.value = recoveryTotpInput.value.replace(/\D/g, '').slice(0, 6);
  });

  recoveryTotpForm?.addEventListener('submit', async e => {
    e.preventDefault();
    showErr('');
    setBusy(recoveryTotpBtn, true, '完成重置');
    try {
      const res = await fetch('/api/admin?action=recovery-complete', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: recoveryTotpInput.value.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '重置失败');
      lastRecoveryCodes = Array.isArray(data.recoveryCodes) ? data.recoveryCodes : [];
      renderRecoveryCodes(recoveryCodesList, lastRecoveryCodes);
      showRecoveryStep('codes');
    } catch (err) {
      showErr(err.message || '重置失败');
    } finally {
      setBusy(recoveryTotpBtn, false, '完成重置');
    }
  });

  recoveryCopyAllBtn?.addEventListener('click', () => {
    navigator.clipboard?.writeText(lastRecoveryCodes.join('\n')).catch(() => {});
  });
  recoveryDownloadBtn?.addEventListener('click', () => downloadCodesFile(lastRecoveryCodes));
  recoveryEnterBtn?.addEventListener('click', async () => {
    if (typeof window.GPAwayAdminLoadDashboard === 'function') {
      await window.GPAwayAdminLoadDashboard(true);
    } else {
      location.replace('/overview');
    }
  });

  // Phase 1 Dashboard Enrollment Bar & Modal (auto-hides completely once enrolled/locked)
  function syncEnrollUi() {
    if (!secStatus || !enrollBar) return;
    const needsSetup = secStatus.authMode !== 'locked' && (secStatus.passkeySetupAllowed || secStatus.recoveryCodeCount === 0);
    enrollBar.hidden = !needsSetup;
    if (enrollPasskeySection) enrollPasskeySection.hidden = !secStatus.passkeySetupAllowed;
    if (enrollTotpSection) enrollTotpSection.hidden = secStatus.authMode === 'locked' || secStatus.passkeyCount === 0;
  }

  async function loadSecurityStatus() {
    if (dashSection.hidden) return;
    try {
      const res = await fetch('/api/admin?action=security-status', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data?.ok) return;
      secStatus = data;
      syncEnrollUi();
    } catch {}
  }

  enrollOpenBtn?.addEventListener('click', () => {
    if (!enrollDialog) return;
    if (enrollError) enrollError.textContent = '';
    if (enrollTotpConfirmWrap) enrollTotpConfirmWrap.hidden = true;
    if (enrollCodesSection) enrollCodesSection.hidden = true;
    syncEnrollUi();
    enrollDialog.showModal();
  });
  enrollCloseBtn?.addEventListener('click', () => enrollDialog?.close());
  enrollDialog?.addEventListener('click', e => { if (e.target === enrollDialog) enrollDialog.close(); });

  enrollAddPasskeyBtn?.addEventListener('click', async () => {
    if (enrollError) enrollError.textContent = '';
    setBusy(enrollAddPasskeyBtn, true, '添加通行密钥');
    try {
      const optRes = await fetch('/api/admin?action=passkey-register-options', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const optData = await optRes.json().catch(() => ({}));
      if (!optRes.ok || !optData.publicKey) throw new Error(optData.error || '无法发起通行密钥注册');

      const cred = await navigator.credentials.create({
        publicKey: prepareCreationOptions(optData.publicKey)
      });
      if (!cred) throw new Error('已取消添加');

      const verRes = await fetch('/api/admin?action=passkey-register-verify', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge: optData.publicKey.challenge,
          credential: serializeAttestation(cred)
        })
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok) throw new Error(verData.error || '通行密钥注册失败');

      secStatus = { ...(secStatus || {}), passkeySetupAllowed: false, passkeyCount: verData.passkeyCount || 1 };
      syncEnrollUi();
      if (enrollError) enrollError.textContent = '';
    } catch (err) {
      if (enrollError) enrollError.textContent = err?.name === 'NotAllowedError' ? '已取消或验证超时' : (err?.message || '注册失败');
    } finally {
      setBusy(enrollAddPasskeyBtn, false, '添加通行密钥');
    }
  });

  enrollInitTotpBtn?.addEventListener('click', async () => {
    if (enrollError) enrollError.textContent = '';
    setBusy(enrollInitTotpBtn, true, '重置动态验证器并生成恢复码');
    try {
      const res = await fetch('/api/admin?action=reset-totp-init', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.qrSvg) throw new Error(data.error || '无法生成二维码');
      lastEnrollSecret = data.secret || '';
      if (enrollQrBox) enrollQrBox.innerHTML = data.qrSvg;
      if (enrollSecretText) enrollSecretText.textContent = lastEnrollSecret.replace(/(.{4})/g, '$1 ').trim();
      if (enrollTotpConfirmWrap) enrollTotpConfirmWrap.hidden = false;
      if (enrollTotpInput) { enrollTotpInput.value = ''; enrollTotpInput.focus(); }
    } catch (err) {
      if (enrollError) enrollError.textContent = err?.message || '生成失败';
    } finally {
      setBusy(enrollInitTotpBtn, false, '重置动态验证器并生成恢复码');
    }
  });

  enrollCopySecretBtn?.addEventListener('click', () => {
    if (!lastEnrollSecret) return;
    navigator.clipboard?.writeText(lastEnrollSecret).catch(() => {});
  });

  enrollTotpInput?.addEventListener('input', () => {
    enrollTotpInput.value = enrollTotpInput.value.replace(/\D/g, '').slice(0, 6);
  });

  enrollTotpForm?.addEventListener('submit', async e => {
    e.preventDefault();
    if (enrollError) enrollError.textContent = '';
    setBusy(enrollTotpConfirmBtn, true, '确认重置');
    try {
      const res = await fetch('/api/admin?action=reset-totp-confirm', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: enrollTotpInput.value.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '验证失败');
      lastRecoveryCodes = Array.isArray(data.recoveryCodes) ? data.recoveryCodes : [];
      renderRecoveryCodes(enrollCodesList, lastRecoveryCodes);
      if (enrollTotpConfirmWrap) enrollTotpConfirmWrap.hidden = true;
      if (enrollTotpSection) enrollTotpSection.hidden = true;
      if (enrollCodesSection) enrollCodesSection.hidden = false;
      secStatus = { ...(secStatus || {}), recoveryCodeCount: lastRecoveryCodes.length, totpCount: 1 };
      syncEnrollUi();
    } catch (err) {
      if (enrollError) enrollError.textContent = err?.message || '重置失败';
    } finally {
      setBusy(enrollTotpConfirmBtn, false, '确认重置');
    }
  });

  enrollCopyAllBtn?.addEventListener('click', () => {
    navigator.clipboard?.writeText(lastRecoveryCodes.join('\n')).catch(() => {});
  });
  enrollDownloadBtn?.addEventListener('click', () => downloadCodesFile(lastRecoveryCodes));

  window.GPAwayAdminSecurityAuth = initAuthView;
  window.GPAwayAdminSecurityCheck = loadSecurityStatus;

  new MutationObserver(() => {
    if (!dashSection.hidden) loadSecurityStatus();
  }).observe(dashSection, { attributes: true, attributeFilter: ['hidden'] });
  if (!dashSection.hidden) loadSecurityStatus();
})();
