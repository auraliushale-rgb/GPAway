import { createClient } from '@supabase/supabase-js';

const table = 'gpaway_account_state';
let client;
let active;
let pushTimer;
let saveInFlight;
let pendingUser;
let totpCheckedToken = '';
let profileWrites = Promise.resolve();
const pendingKey = 'gpaway.pending-email-verification';
const pending2faKey = 'gpaway.pending-2fa';
const agreementVersion = 'v2.0';
const privacyVersion = 'v2.0';
const googleRequestKey = 'gpaway.google-login';
const googleStatePrefix = 'gpaway-google-';
const cloudConfigCacheKey = 'gpaway.cloud-config.v1';

/** 判断当前域名是否属于 gpaway.cn（用于跨子域 Cookie Domain 设置）。 */
function isGpawayDomain() {
  return location.hostname === 'gpaway.cn' || location.hostname.endsWith('.gpaway.cn');
}

/** 按名称读取当前文档中的指定 Cookie 值。 */
function readCookie(name) {
  const prefix = name + '=';
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try { return decodeURIComponent(trimmed.slice(prefix.length)); } catch { return trimmed.slice(prefix.length); }
    }
  }
  return '';
}

/** 设置主域与子域共享的登录态 Cookie。 */
function setSharedCookie(name, value, maxAgeSeconds = 31536000) {
  const domainAttr = isGpawayDomain() ? '; Domain=.gpaway.cn' : '';
  const secureAttr = location.protocol === 'https:' ? '; Secure' : '';
  const maxAgeAttr = Number.isFinite(maxAgeSeconds) ? `; Max-Age=${maxAgeSeconds}` : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/${domainAttr}${secureAttr}; SameSite=Lax${maxAgeAttr}`;
}

/** 清除主域与子域共享的指定 Cookie。 */
function clearSharedCookie(name) {
  const domainAttr = isGpawayDomain() ? '; Domain=.gpaway.cn' : '';
  const secureAttr = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=; Path=/${domainAttr}${secureAttr}; SameSite=Lax; Max-Age=0`;
}

/** 根据 Supabase 会话状态同步更新或清除共享访问令牌 Cookie。 */
function syncSessionCookie(session) {
  if (session?.access_token) {
    setSharedCookie('gpaway_at', session.access_token);
  } else {
    clearSharedCookie('gpaway_at');
  }
}

/** 向 /api/account-status 上报登录或注册审计事件（同会话去重）。 */
function recordLoginEvent(user, explicitType) {
  try {
    const createdMs = Date.parse(user?.created_at || '');
    const eventType = explicitType || (Number.isFinite(createdMs) && Date.now() - createdMs < 120_000 ? 'register' : 'login');
    fetch('/api/account-status', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType })
    }).catch(() => {});
  } catch {}
}

/** 判断用户是否通过第三方 OAuth（Google/Apple/Azure）登录。 */
function isThirdPartyAuthUser(user) {
  if (!user) return false;
  const primaryProvider = user.app_metadata?.provider || '';
  if (primaryProvider && primaryProvider !== 'email') return true;
  const providers = Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : [];
  if (providers.some(p => p && p !== 'email') && !providers.includes('email')) return true;
  const identities = Array.isArray(user.identities) ? user.identities : [];
  return identities.length > 0 && !identities.some(i => i.provider === 'email');
}

/** 向主站全局 Toast/提示组件发送状态消息。 */
function notify(message) {
  window.__gpawayAnnounce?.(message);
}

/** 检测到账号被暂停时立即跳转至 /account/suspended 说明页。 */
function redirectToSuspended() {
  location.assign('/account/suspended');
}

/** 从云端 gpaway_account_state 表读取当前用户的课程与 GPA 规划数据。 */
async function readState() {
  const { data, error } = await client.from(table).select('state,revision').maybeSingle();
  if (error) throw error;
  return data;
}

/** 防抖调度云端数据保存任务，避免高频写入。 */
function queueSave() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void flushSave(), 400);
}

/** 立即将本地修改后的学业规划状态按乐观锁版本号提交至云端。 */
async function flushSave() {
  if (saveInFlight) return saveInFlight;
  const account = active;
  if (!account || account.conflict) return;
  const raw = localStorage.getItem(account.storageKey);
  if (!raw || raw === account.synced) return;
  saveInFlight = (async () => {
    try {
      const payload = { state: JSON.parse(raw) };
      const query = account.revision === null
        ? client.from(table).insert(payload)
        : client.from(table).update(payload).eq('revision', account.revision);
      const { data, error } = await query.select('revision').maybeSingle();
      if (error && error.code !== '23505') throw error;
      if (!data) {
        account.conflict = true;
        notify('云端已有更新，本机记录已保留。请先导出本机备份。');
        return;
      }
      account.revision = data.revision;
      account.synced = raw;
      localStorage.setItem(account.syncKey, raw);
    } catch {
      notify('云端同步失败，本机记录已保存。');
    }
  })();
  try { await saveInFlight; } finally { saveInFlight = undefined; }
}

/** 调用服务端 RPC 记录用户对当前版本服务条款与隐私政策的同意凭证。 */
async function recordServerConsent() {
  const { error: rpcError } = await client.rpc('gpaway_record_agreement_consent', {
    p_terms_version: agreementVersion,
    p_privacy_version: privacyVersion,
    p_user_agent: navigator.userAgent || ''
  });
  if (!rpcError) return;
  const { error } = await client.auth.updateUser({
    data: {
      gpaway_agreement: agreementVersion,
      gpaway_privacy_version: privacyVersion,
      gpaway_agreement_accepted_at: new Date().toISOString()
    }
  });
  if (error) throw error;
}

/** 检查已认证会话是否开启了动态验证器，若已开启则在独立界面完成二次核验。 */
async function enforceTotpIfEnabled(user, session) {
  const token = session?.access_token;
  if (!token) return true;
  let needTotp = false;
  try {
    const res = await fetch('/api/user-totp?action=status', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: 'Bearer ' + token }
    });
    if (res.ok) {
      const info = await res.json();
      if (info?.ok) { totpCheckedToken = token; window.__gpawayHydrateUserTotp?.(info); }
      needTotp = Boolean(info?.enabled);
    }
  } catch {}

  if (!needTotp || typeof window.__gpawayPromptTotpChallenge !== 'function') {
    sessionStorage.removeItem(pending2faKey);
    return true;
  }

  clearSharedCookie('gpaway_at');
  const verified = await window.__gpawayPromptTotpChallenge(user?.email || '', token);
  sessionStorage.removeItem(pending2faKey);
  if (!verified) {
    window.__gpawayFinishTotpPanel?.();
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    clearSharedCookie('gpaway_at');
    return false;
  }
  return true;
}

/** 完成登录后核验暂停状态与协议版本，并并行加载云端个人资料与学业数据（TOTP 状态后台静默预热，不阻塞首屏）。 */
async function attach(user, session) {
  if (!user || active?.id === user.id) return;
  let activeSession = session;
  if (activeSession) syncSessionCookie(activeSession);
  else {
    const { data } = await client.auth.getSession();
    activeSession = data?.session || null;
    if (activeSession) syncSessionCookie(activeSession);
  }

  recordLoginEvent(user);

  const meta = user.user_metadata || {};
  const needsAgreement = meta.gpaway_agreement !== agreementVersion || meta.gpaway_privacy_version !== privacyVersion;
  const statePromise = needsAgreement ? null : readState();
  const { data: suspended, error: suspensionError } = await client.rpc('gpaway_is_suspended');
  if (suspensionError) {
    statePromise?.catch(() => {});
    throw suspensionError;
  }
  if (suspended) {
    statePromise?.catch(() => {});
    redirectToSuspended();
    return;
  }

  if (needsAgreement) {
    window.__gpawaySetAuthBootLoading?.(false);
    if (!await window.__gpawayReadCloudAgreement()) {
      await client.auth.signOut({ scope: 'local' });
      clearSharedCookie('gpaway_at');
      window.__gpawayFinishTotpPanel?.();
      window.__gpawayRevealAuthPage?.();
      window.__gpawayShowAuthError?.('登录失败');
      return;
    }
    await recordServerConsent();
    const refreshed = await client.auth.getUser();
    if (refreshed.data?.user) user = refreshed.data.user;
  }

  const keyId = 'cloud-' + user.id;
  const profileKey = 'gpaway.profile.v1:' + keyId;
  const metadata = user.user_metadata || {};
  if ('gpaway_display_name' in metadata || 'gpaway_avatar' in metadata) {
    localStorage.setItem(profileKey, JSON.stringify({
      displayName: metadata.gpaway_display_name || '',
      avatar: metadata.gpaway_avatar || ''
    }));
  }
  const storageKey = 'gpaway.v1:' + keyId;
  const syncKey = 'gpaway.synced.v1:' + keyId;
  const local = localStorage.getItem(storageKey);
  const synced = localStorage.getItem(syncKey);
  const cloud = await (statePromise || readState());
  const remote = cloud ? JSON.stringify(cloud.state) : null;
  const dirty = local !== null && local !== synced;
  const equivalent = remote && synced && sameState(JSON.parse(remote), JSON.parse(synced));
  active = {
    id: user.id,
    isThirdParty: isThirdPartyAuthUser(user),
    storageKey,
    syncKey,
    synced,
    revision: cloud?.revision ?? null,
    conflict: Boolean(dirty && cloud && !equivalent)
  };
  if (!dirty && remote !== null) {
    localStorage.setItem(storageKey, remote);
    localStorage.setItem(syncKey, remote);
    active.synced = remote;
  }
  window.__gpawayEnterCloud({ keyId, username: user.email || '云端账号', cloud: true });
  window.__gpawayFinishTotpPanel?.();
  window.__gpawaySyncThirdPartyEmailUI?.(active.isThirdParty);
  window.__gpawaySetAuthBootLoading?.(false);
  if (activeSession?.access_token && totpCheckedToken !== activeSession.access_token) {
    fetch('/api/user-totp?action=status', {
      method: 'GET',
      credentials: 'include',
      headers: { Authorization: 'Bearer ' + activeSession.access_token }
    }).then(r => (r.ok ? r.json() : null)).then(info => {
      if (info?.ok) window.__gpawayHydrateUserTotp?.(info);
      else window.__gpawayRefreshUserTotp?.();
    }).catch(() => {});
  }
  if (!('gpaway_display_name' in metadata || 'gpaway_avatar' in metadata)) {
    const profile = JSON.parse(localStorage.getItem(profileKey) || '{}');
    if (profile.displayName || profile.avatar) window.__gpawayCloud.saveProfile(profile);
  }
  if (active.conflict) notify('云端与本机均有更新。已保留本机记录，请先导出备份。');
  else if (dirty) queueSave();
}

/** 深度比对两份学业规划状态对象是否一致，避免冗余保存。 */
function sameState(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && sameState(left[key], right[key]));
}

/** 生成用于 Google OAuth PKCE 流程的安全随机字符串。 */
function randomHex() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte =>
    byte.toString(16).padStart(2, '0')).join('');
}

/** 计算字符串的 SHA-256 摘要字节。 */
async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

/** 校验 OAuth 登录回跳地址是否属于 GPAway 合法域名，防止开放重定向漏洞。 */
function isAllowedReturnTarget(raw) {
  if (typeof raw !== 'string' || !raw) return false;
  if (/^\/account\/(appeal|suspended)$/.test(raw)) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && parsed.hostname === 'privacy.gpaway.cn';
  } catch {
    return false;
  }
}

/** 解析并校验 Google OAuth 回调 URL 中的授权码与 state 参数。 */
function readGoogleCallback() {
  const url = new URL(location.href);
  const state = url.searchParams.get('state');
  if (!state?.startsWith(googleStatePrefix)) return;
  const code = url.searchParams.get('code');
  const oauthError = url.searchParams.get('error');
  for (const key of ['state', 'code', 'scope', 'authuser', 'prompt', 'error', 'error_description', 'hd']) {
    url.searchParams.delete(key);
  }
  history.replaceState(history.state, '', url);
  const saved = sessionStorage.getItem(googleRequestKey) || readCookie('gpaway_oauth_req');
  sessionStorage.removeItem(googleRequestKey);
  clearSharedCookie('gpaway_oauth_req');
  let request = null;
  try { request = saved ? JSON.parse(saved) : null; } catch {}
  const rawReturn = request?.returnTo || '';
  const returnTo = isAllowedReturnTarget(rawReturn) ? rawReturn : '';
  if (oauthError || request?.state !== state || !code || Date.now() - request.startedAt > 600_000) {
    return { cancelled: true, returnTo };
  }
  return { code, verifier: request.verifier, nonce: request.nonce, returnTo };
}

/** 调用 /api/google-exchange 兑换 id_token、完成动态验证器二次核验（若已开启）并进入系统。 */
async function finishGoogleLogin(callback) {
  if (!callback.code) throw new Error('登录失败');
  sessionStorage.setItem(pending2faKey, '1');
  const response = await fetch('/api/google-exchange', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: callback.code, verifier: callback.verifier }),
    signal: AbortSignal.timeout(16000)
  });
  if (!response.ok) {
    sessionStorage.removeItem(pending2faKey);
    throw new Error('登录失败');
  }
  const { idToken } = await response.json();
  const { data, error } = await client.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
    nonce: callback.nonce
  });
  if (error || !data?.user || !data?.session) {
    sessionStorage.removeItem(pending2faKey);
    throw error || new Error('登录失败');
  }

  // Google 登录回来后同样校验是否已开启登录动态验证
  const passed = await enforceTotpIfEnabled(data.user, data.session);
  if (!passed) return;

  if (data.session) syncSessionCookie(data.session);
  recordLoginEvent(data.user);
  if (callback.returnTo) {
    const sep = callback.returnTo.includes('?') ? '&' : '?';
    location.replace(callback.returnTo + sep + '_from_auth=1');
    return;
  }
  await attach(data.user, data.session);
}

/** 初始化主站云端账号模块、恢复会话并绑定登录/注册/登出与数据同步钩子。 */
async function initialize() {
  if (!window.__gpawayEnterCloud) return;
  const googleCallback = readGoogleCallback();
  if (googleCallback) {
    window.__gpawaySetAuthBootLoading?.(true, '正在完成 Google 登录验证…');
  }

  let config = null;
  try {
    const cached = JSON.parse(localStorage.getItem(cloudConfigCacheKey) || 'null');
    if (cached?.url && cached?.key) config = cached;
  } catch {}
  const fetchFreshConfig = () => fetch('/api/cloud-config').then(async (res) => {
    if (!res.ok) return null;
    const fresh = await res.json();
    if (fresh?.url && fresh?.key) {
      try { localStorage.setItem(cloudConfigCacheKey, JSON.stringify({ ...fresh, _ts: Date.now() })); } catch {}
      return fresh;
    }
    return null;
  }).catch(() => null);
  if (config) {
    if (!config._ts || Date.now() - config._ts > 300_000) void fetchFreshConfig();
  } else {
    config = await fetchFreshConfig();
    if (!config) {
      window.__gpawaySetAuthBootLoading?.(false);
      window.__gpawayRevealAuthPage?.();
      return;
    }
  }
  const authOrigin = new URL(config.url).origin;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && /^sb-.*-auth-token$/.test(k)) {
        const v = sessionStorage.getItem(k);
        if (v && !localStorage.getItem(k)) localStorage.setItem(k, v);
        sessionStorage.removeItem(k);
      }
    }
  } catch {}
  client = createClient(config.url, config.key, {
    auth: {
      flowType: 'pkce',
      storage: window.localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    },
    global: {
      fetch(input, options) {
        const url = new URL(input instanceof Request ? input.url : input);
        if (url.origin !== authOrigin || !url.pathname.startsWith('/auth/v1/') || !AbortSignal.any) {
          return fetch(input, options);
        }
        const timeout = AbortSignal.timeout(15000);
        const signal = options?.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
        return fetch(input, { ...options, signal });
      }
    }
  });

  window.__gpawayGetAccessToken = async () => {
    const { data } = await client.auth.getSession();
    return data?.session?.access_token || '';
  };

  client.auth.onAuthStateChange((event, session) => {
    if (sessionStorage.getItem(pending2faKey) === '1') return;
    if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
      if (session?.access_token) syncSessionCookie(session);
    } else if (event === 'SIGNED_OUT') {
      clearSharedCookie('gpaway_at');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !active || sessionStorage.getItem(pending2faKey) === '1') return;
    client.auth.getSession().then(({ data }) => {
      if (data?.session?.access_token) syncSessionCookie(data.session);
    }).catch(() => {});
  });

  /** 调用 /api/major-change 发送换专业验证码或提交经验证的专业变更。 */
  async function requestMajorChange(payload, account) {
    const { data, error } = await client.auth.getSession();
    if (error || !account || active !== account || data.session?.user?.id !== account.id) {
      throw new Error('请重新登录云端账号。');
    }
    const response = await fetch('/api/major-change', {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || '更换专业服务暂不可用。'), { status: response.status });
    return result;
  }

  const redirect = location.origin + location.pathname;
  window.__gpawayCloud = {
    async sendEmailCode(email) {
      const { error } = await client.auth.signInWithOtp({
        email, options: { shouldCreateUser: false, emailRedirectTo: redirect }
      });
      if (error) throw error;
    },
    async resendRegistrationCode(email) {
      const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirect } });
      if (error) throw error;
    },
    async sendRegistrationCode(email, password) {
      const settings = await fetch(new URL('/auth/v1/settings', config.url), {
        headers: { apikey: config.key }, signal: AbortSignal.timeout(10000)
      });
      if (!settings.ok || (await settings.json()).mailer_autoconfirm !== false) {
        throw new Error('Email confirmation is unavailable');
      }
      const { error } = await client.auth.signUp({
        email, password, options: { emailRedirectTo: redirect }
      });
      if (error && !['user_already_exists', 'email_exists'].includes(error.code)) throw error;
    },
    async sendRecoveryCode(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: redirect });
      if (error) throw error;
    },
    async verifyEmailCode(email, token, type = 'email') {
      localStorage.setItem(pendingKey, 'true');
      const { data, error } = await client.auth.verifyOtp({ email, token, type });
      if (error || !data?.user || !data.session) {
        localStorage.removeItem(pendingKey);
        throw error || new Error('Missing verified user');
      }
      pendingUser = data.user;
      syncSessionCookie(data.session);
    },
    async finishEmailLogin() {
      const user = pendingUser;
      if (!user) throw new Error('Missing verified user');
      await attach(user);
      pendingUser = undefined;
      localStorage.removeItem(pendingKey);
    },
    async discardPending() {
      pendingUser = undefined;
      const { error } = await client.auth.signOut({ scope: 'local' });
      clearSharedCookie('gpaway_at');
      if (error) throw error;
      localStorage.removeItem(pendingKey);
    },
    async setVerifiedPassword(password) {
      if (!pendingUser) throw new Error('Missing verified user');
      const { data, error } = await client.auth.updateUser({ password });
      if (error) throw error;
      pendingUser = data.user;
    },
    async passwordLogin(email, password) {
      sessionStorage.setItem(pending2faKey, '1');
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data?.session?.access_token) {
        sessionStorage.removeItem(pending2faKey);
        throw error || new Error('登录失败');
      }
      const passed = await enforceTotpIfEnabled(data.user, data.session);
      if (!passed) return;
      try {
        await attach(data.user, data.session);
      } finally {
        window.__gpawayFinishTotpPanel?.();
      }
    },
    saveProfile(profile) {
      const account = active;
      profileWrites = profileWrites.then(async () => {
        if (!account || account !== active) return;
        const { error } = await client.auth.updateUser({
          data: {
            gpaway_display_name: profile.displayName || '',
            gpaway_avatar: profile.avatar || ''
          }
        });
        if (error) throw error;
      }).catch(() => notify('资料尚未同步到云端，请重试保存。'));
    },
    async changePassword(currentPassword, password) {
      const account = active;
      const email = await this.currentEmail();
      if (!account || !email) throw new Error('Missing active account');
      const { data, error } = await client.auth.signInWithPassword({ email, password: currentPassword });
      if (error || data.user?.id !== account.id) throw error || new Error('Account mismatch');
      const result = await client.auth.updateUser({ password });
      if (result.error) throw result.error;
    },
    async requestEmailChange(email) {
      if (active?.isThirdParty) {
        throw new Error('第三方登录账号不支持直接修改邮箱。');
      }
      const { data, error } = await client.auth.updateUser({ email }, { emailRedirectTo: redirect });
      if (error) throw error;
      return Date.parse(data.user?.email_change_sent_at) || Date.now();
    },
    async pendingEmailChange() {
      const { data, error } = await client.auth.getUser();
      if (error || !active || data.user?.id !== active.id) throw error || new Error('Missing active account');
      const user = data.user;
      const sentAt = Date.parse(user.email_change_sent_at);
      return user.new_email && Number.isFinite(sentAt)
        ? { original: user.email, requested: user.new_email, sentAt } : null;
    },
    async verifyEmailChange(email, token) {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email_change' });
      if (error) throw error;
    },
    async currentEmail() {
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      return data.user?.email;
    },
    async googleLoginUrl(returnTo = '') {
      if (!config.googleClientId || !config.googleRedirectUri || !window.crypto?.subtle) {
        throw new Error('Google sign-in unavailable');
      }
      const verifier = randomHex();
      const nonce = randomHex();
      const state = googleStatePrefix + randomHex();
      const challenge = btoa(String.fromCharCode(...await sha256(verifier)))
        .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
      const googleNonce = Array.from(await sha256(nonce), byte => byte.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem(googleRequestKey, JSON.stringify({ verifier, nonce, state, returnTo, startedAt: Date.now() }));
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: config.googleClientId,
        redirect_uri: config.googleRedirectUri,
        response_type: 'code',
        scope: 'openid email',
        state,
        nonce: googleNonce,
        prompt: 'select_account',
        code_challenge: challenge,
        code_challenge_method: 'S256'
      });
      return url.href;
    },
    async socialLoginUrl(provider) {
      const response = await fetch(new URL('/auth/v1/settings', config.url), {
        headers: { apikey: config.key }, signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('Cannot check social sign-in');
      const settings = await response.json();
      if (!settings.external?.[provider]) {
        throw Object.assign(new Error('This sign-in provider has not been enabled'), { code: 'provider_disabled' });
      }
      const { data, error } = await client.auth.signInWithOAuth({
        provider,
        options: { scopes: 'email', redirectTo: redirect, skipBrowserRedirect: true }
      });
      if (error || !data?.url) throw error || new Error('Social authorization unavailable');
      return data.url;
    },
    save: queueSave,
    async sendSensitiveEmail() {
      const { data, error } = await client.auth.getUser();
      if (error || !active || data.user?.id !== active.id || !data.user.email) {
        throw new Error('请重新登录云端账号。');
      }
      await this.sendEmailCode(data.user.email);
    },
    async verifySensitiveEmail(token) {
      const account = active;
      const { data: current, error: sessionError } = await client.auth.getUser();
      if (sessionError || !account || current.user?.id !== account.id || !current.user.email) {
        throw new Error('请重新登录云端账号。');
      }
      const { data, error } = await client.auth.verifyOtp({
        email: current.user.email, token, type: 'email'
      });
      if (error || !data.session || data.user?.id !== account.id || active !== account) {
        throw new Error('验证码不正确或已过期，请重试。');
      }
    },
    async sendMajorChangeCode(major) {
      await requestMajorChange({ step: 'code', major }, active);
    },
    async commitMajorChange(next, code) {
      const account = active;
      if (!account) throw new Error('请重新登录云端账号。');
      clearTimeout(pushTimer);
      await saveInFlight;
      await flushSave();
      const raw = localStorage.getItem(account.storageKey);
      if (account !== active || account.conflict || (raw && raw !== account.synced)) {
        throw new Error('云端记录尚未同步，请同步后再试。');
      }
      const data = await requestMajorChange({
        step: 'commit', major: next.major, next, revision: account.revision, code
      }, account);
      if (data?.status === 'invalid_code') throw new Error('验证码不正确、已过期，或与所选专业不匹配，请重新发送。');
      if (data?.status === 'suspended') {
        active = undefined;
        redirectToSuspended();
        return 'suspended';
      }
      if (data?.status !== 'saved') throw new Error('云端记录已变更，请重新登录后重试。');
      account.revision = data.revision;
      return 'saved';
    },
    async deleteAccount(token) {
      const account = active;
      await this.verifySensitiveEmail(token);
      clearTimeout(pushTimer);
      await saveInFlight;
      const { error } = await client.rpc('gpaway_delete_own_account');
      if (error) throw error;
      active = undefined;
      try {
        localStorage.removeItem(account.storageKey);
        localStorage.removeItem(account.syncKey);
        localStorage.removeItem('gpaway.profile.v1:cloud-' + account.id);
        sessionStorage.removeItem('gpaway.email-change.v1:cloud-' + account.id);
      } finally {
        window.__gpawayClearUserTotpCache?.();
        clearSharedCookie('gpaway_at');
        await client.auth.signOut({ scope: 'local' });
      }
    },
    async logout() {
      clearTimeout(pushTimer);
      await saveInFlight;
      await profileWrites;
      await flushSave();
      window.__gpawayClearUserTotpCache?.();
      clearSharedCookie('gpaway_at');
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      active = undefined;
    }
  };

  if (localStorage.getItem(pendingKey)) {
    await window.__gpawayCloud.discardPending().catch(() => {});
  }
  if (sessionStorage.getItem(pending2faKey) === '1') {
    sessionStorage.removeItem(pending2faKey);
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    clearSharedCookie('gpaway_at');
  }
  window.addEventListener('online', queueSave);

  try {
    if (googleCallback) {
      try {
        await finishGoogleLogin(googleCallback);
      } catch (error) {
        window.__gpawayFinishTotpPanel?.();
        if (googleCallback.returnTo) {
          const sep = googleCallback.returnTo.includes('?') ? '&' : '?';
          location.replace(googleCallback.returnTo + sep + 'auth_error=login_failed');
          return;
        }
        window.__gpawaySetAuthBootLoading?.(false);
        window.__gpawayRevealAuthPage?.();
        if (error?.code === 'user_banned') redirectToSuspended();
        else window.__gpawayShowAuthError?.('登录失败');
      }
      return;
    }

    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData?.session) clearSharedCookie('gpaway_at');
    if (sessionData?.session) {
      window.__gpawaySetAuthBootLoading?.(true, '正在恢复登录状态…');
      const expiresAtMs = Number(sessionData.session.expires_at || 0) * 1000;
      const isFresh = expiresAtMs > Date.now() + 30_000;
      if (isFresh && sessionData.session.user) {
        syncSessionCookie(sessionData.session);
        try {
          await attach(sessionData.session.user, sessionData.session);
          return;
        } catch {}
      }
      const { data: refreshed, error: refreshErr } = await client.auth.refreshSession();
      if (!refreshErr && refreshed?.session?.user) {
        syncSessionCookie(refreshed.session);
        await attach(refreshed.session.user, refreshed.session);
        return;
      }
      const authRevoked = (err) => {
        const st = Number(err?.status || 0);
        const code = String(err?.code || '').toLowerCase();
        return st === 401 || st === 403 || code.includes('refresh_token') || code.includes('invalid_grant') || code.includes('user_not_found');
      };
      if (sessionData.session.user && !authRevoked(refreshErr)) {
        syncSessionCookie(sessionData.session);
        await attach(sessionData.session.user, sessionData.session);
        return;
      }
      clearSharedCookie('gpaway_at');
    }

    window.__gpawaySetAuthBootLoading?.(false);
    window.__gpawayRevealAuthPage?.();
  } catch {
    window.__gpawaySetAuthBootLoading?.(false);
    window.__gpawayRevealAuthPage?.();
    notify('登录状态检查失败，请重新登录。');
  }
}

initialize().catch(() => {
  window.__gpawaySetAuthBootLoading?.(false);
  window.__gpawayRevealAuthPage?.();
  notify('云端账号暂不可用。请稍后重试。');
});
