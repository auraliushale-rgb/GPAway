const getAuthenticatedUser=(req,...args)=>new URL(req.url,'https://privacy.gpaway.cn').searchParams.get('action')==='privacy-status'||req.query?.action==='privacy-status'?require('./_lib/portal-user')(req,...args):baseAuth(req,...args);
/**
 * 用户端动态验证器（TOTP 2FA）管理与登录二次验证接口（GET / POST /api/user-totp）
 * 支持：
 * - 查询绑定状态与验证器列表（GET ?action=status）
 * - 发送邮箱验证码（POST action=send-code，支持 bind / disable / login_fallback）
 * - 初始化绑定生成二维码（POST action=init-bind，需先通过邮箱验证，不允许自定义名称）
 * - 确认绑定新验证器（POST action=confirm-bind，自动记录客户端机型并默认开启登录动态验证）
 * - 开启登录动态验证（POST action=enable，无需邮箱验证）
 * - 关闭登录动态验证（POST action=disable，优先动态验证码，不可用时支持邮箱验证码且不重置）
 * - 移除已绑定验证器（POST action=remove）
 * - 登录页动态验证码校验（POST action=verify-login）
 * - 登录页备用邮箱验证码校验并生成重绑二维码（POST action=verify-login-email，此步不发变更通知）
 * - 登录页确认重绑新动态验证器并放行登录（POST action=confirm-rebind-login，重置完毕后发通知邮件）
 */
const { createHmac, randomInt, randomUUID } = require('node:crypto');
const QRCode = require('qrcode');
const { setPrivacyProof, privacyVerificationRequired } = require('./_lib/privacy-verification');
const { applyCors, getAuthenticatedUser:baseAuth, supabaseRest, formatBeijingTime, getClientIp } = require('./_lib/supabase');
const { checkBruteForce, recordFailedLogin, clearFailedLogin } = require('./_lib/admin-auth');
const {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri
} = require('./_lib/totp');
const {
  renderUserTotpBindCodeEmail,
  renderUserTotpDisableCodeEmail,
  renderUserTotpLoginFallbackCodeEmail,
  renderUserTotpBoundNoticeEmail,
  renderUserTotpDisabledNoticeEmail,
  sendUserTotpEmail
} = require('./_lib/user-totp-email');

const ALLOWED_PURPOSES = new Set(['bind', 'disable', 'login_fallback']);
const MAX_AUTHENTICATORS = 10;

/**
 * 从请求头（Sec-CH-UA-Model / Sec-CH-UA-Platform / User-Agent）自动识别客户端机型与浏览器名称。
 * @param {object} request HTTP 请求对象
 * @returns {string} 客户端机型展示名称（如 iPhone · Safari / Mac · Chrome / Android 机型）
 */
function detectClientDeviceLabel(request) {
  const ua = String(request?.headers?.['user-agent'] || '');
  const chModel = String(request?.headers?.['sec-ch-ua-model'] || '').replace(/^"|"$/g, '').trim();

  let device = '未知设备';
  if (/iPhone/i.test(ua)) {
    device = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    device = 'iPad';
  } else if (/Android/i.test(ua)) {
    const modelMatch = ua.match(/Android[^;]*;\s*([^;)]+?)(?:\s+Build\/|\))/i);
    const model = chModel || (modelMatch ? modelMatch[1].trim() : '');
    if (model && model !== 'K' && model.length <= 32) {
      device = `Android (${model})`;
    } else {
      device = /Mobile/i.test(ua) ? 'Android 手机' : 'Android 平板';
    }
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    device = 'Mac';
  } else if (/Windows NT 10\.0/i.test(ua)) {
    device = 'Windows 电脑';
  } else if (/Windows/i.test(ua)) {
    device = 'Windows 电脑';
  } else if (/CrOS/i.test(ua)) {
    device = 'Chromebook';
  } else if (/Linux/i.test(ua)) {
    device = 'Linux 设备';
  }

  let browser = '';
  if (/MicroMessenger/i.test(ua)) browser = '微信';
  else if (/EdgA?|EdgiOS/i.test(ua)) browser = 'Edge';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Chrome/i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return browser ? `${device} · ${browser}` : device;
}

/**
 * 计算用户动态验证器 6 位邮箱验证码的 HMAC-SHA256 摘要，避免明文存库。
 * @param {string} userId 用户 UUID
 * @param {string} purpose 验证码用途（bind / disable / login_fallback）
 * @param {string} code 6 位数字验证码
 * @returns {string} 十六进制摘要
 */
function hashUserTotpEmailCode(userId, purpose, code) {
  const secret = process.env.GPAWAY_SUSPENDED_CODE_SECRET || process.env.GPAWAY_ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('Missing HMAC secret');
  return createHmac('sha256', secret)
    .update(JSON.stringify(['user-totp-email', userId, purpose, code]))
    .digest('hex');
}

/**
 * 读取指定用户的动态验证器配置记录。
 * @param {object} env Supabase 环境配置
 * @param {string} userId 用户 UUID
 * @returns {Promise<object|null>} 用户 TOTP 配置行或 null
 */
async function proveSession({bearer,env,user}) {
  // The bearer was authenticated by Auth /user and PostgREST before reading its claims.
  const claims = JSON.parse(Buffer.from(bearer.split('.')[1],'base64url').toString())
  if (claims.sub !== user.id || !claims.session_id) throw Error('Invalid session')
  const result = await supabaseRest(env,'/rest/v1/gpaway_session_proofs',{
    method:'POST',headers:{Prefer:'resolution=merge-duplicates'},
    body:{user_id:user.id,session_id:claims.session_id,verified_at:new Date().toISOString()}
  })
  if (!result.ok) throw Error('Cannot confirm session')
}

async function getUserTotpRow(env, userId) {
  const res = await supabaseRest(
    env,
    `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(userId)}&limit=1`
  );
  if (!res.ok) throw Error('Authenticator unavailable')
  const rows = await res.json();
  if (!Array.isArray(rows) || (rows.length && typeof rows[0]?.enabled !== 'boolean')) throw Error('Invalid authenticator state')
  return rows?.[0] || null;
}

/**
 * 规范化用户已绑定的动态验证器数组，确保字段完整。
 * @param {object|null} row 数据库行
 * @returns {Array<{id: string, label: string, provider: string, secret: string, last_step: number|null, created_at: string|null}>}
 */
function getNormalizedEntries(row) {
  const list = Array.isArray(row?.totp_secrets) ? row.totp_secrets : [];
  return list
    .filter(item => item && typeof item.secret === 'string' && item.secret)
    .map(item => ({
      id: item.id || randomUUID(),
      label: String(item.label || '动态验证器').slice(0, 48),
      provider: String(item.provider || 'other').slice(0, 32),
      secret: item.secret,
      last_step: item.last_step ?? null,
      created_at: item.created_at || null
    }));
}

/**
 * 构造可安全返回给前端的脱敏验证器列表（绝不包含密钥字段）。
 * @param {Array} entries 规范化验证器列表
 * @returns {Array<{id: string, label: string, provider: string, createdAt: string|null, createdAtFormatted: string}>}
 */
function toPublicAuthenticators(entries) {
  return entries.map(e => ({
    id: e.id,
    label: e.label,
    provider: e.provider,
    createdAt: e.created_at,
    createdAtFormatted: e.created_at ? formatBeijingTime(e.created_at) : '已绑定'
  }));
}

/**
 * 在用户所有已绑定的动态验证器中核验 6 位动态验证码（带防重放时间步长检查）。
 * @param {Array} entries 已绑定的验证器条目列表
 * @param {string} rawCode 用户输入的 6 位动态验证码
 * @returns {{matchedIndex: number, matchedStep: number|null}}
 */
function matchBoundTotpCode(entries, rawCode) {
  const cleanCode = String(rawCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return { matchedIndex: -1, matchedStep: null };
  for (let i = 0; i < entries.length; i++) {
    const plain = decryptTotpSecret(entries[i].secret);
    if (!plain) continue;
    const result = verifyTotpCode(plain, cleanCode, entries[i].last_step, 1);
    if (result.valid) {
      return { matchedIndex: i, matchedStep: result.step };
    }
  }
  return { matchedIndex: -1, matchedStep: null };
}

/**
 * 核验并一次性消费用户的 6 位邮箱验证码（5 分钟有效期、最多 5 次尝试）。
 * @param {object} env Supabase 环境配置
 * @param {string} userId 用户 UUID
 * @param {string} purpose 验证码用途
 * @param {string} rawCode 用户输入的 6 位验证码
 * @returns {Promise<{ok: boolean, error?: string, status?: number}>}
 */
async function verifyUserEmailCode(env, userId, purpose, rawCode) {
  const cleanCode = String(rawCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, status: 400, error: '请输入 6 位数字邮箱验证码。' };
  }
  const res = await supabaseRest(
    env,
    `/rest/v1/gpaway_user_totp_codes?user_id=eq.${encodeURIComponent(userId)}&purpose=eq.${encodeURIComponent(purpose)}&consumed=eq.false&order=issued_at.desc&limit=1`
  );
  const latest = res.ok ? (await res.json())?.[0] : null;
  if (!latest || latest.attempts >= 5 || Date.now() - new Date(latest.issued_at).getTime() > 5 * 60_000) {
    return { ok: false, status: 400, error: '邮箱验证码无效或已过期，请重新发送。' };
  }
  const digest = hashUserTotpEmailCode(userId, purpose, cleanCode);
  if (digest !== latest.digest) {
    const checked = await supabaseRest(env, `/rest/v1/gpaway_user_totp_codes?id=eq.${encodeURIComponent(latest.id)}&consumed=eq.false&attempts=eq.${latest.attempts}&issued_at=eq.${encodeURIComponent(latest.issued_at)}`, {
      method:"PATCH", headers:{Prefer:"return=representation"},body:{ attempts: latest.attempts+1 }
    })
    if(!checked.ok || !(await checked.json()).length) throw Error("Code already used or changed")
    return { ok: false, status: 400, error: '邮箱验证码不正确，请重新输入。' };
  }
  const checked = await supabaseRest(env, `/rest/v1/gpaway_user_totp_codes?id=eq.${encodeURIComponent(latest.id)}&consumed=eq.false&attempts=eq.${latest.attempts}&issued_at=eq.${encodeURIComponent(latest.issued_at)}`, {
      method:"PATCH", headers:{Prefer:"return=representation"},body:{ consumed: true }
    })
    if(!checked.ok || !(await checked.json()).length) throw Error("Code already used or changed")
  return { ok: true };
}

/**
 * 用户动态验证器（TOTP 2FA）API 主处理函数。
 * @param {object} request HTTP 请求对象
 * @param {object} response HTTP 响应对象
 */
module.exports = async function userTotpHandler(request, response) {
  applyCors(request, response, 'GET, POST, OPTIONS');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST, OPTIONS');
    return response.status(405).end();
  }

  const challenge = request.method === 'GET' ? (request.query?.action || 'status') === 'status' :
    ['verify-login','verify-login-email','confirm-rebind-login'].includes(request.body?.action) ||
    (request.body?.action === 'send-code' && request.body?.purpose === 'login_fallback')
  const authResult = await getAuthenticatedUser(request,{challenge,allowSuspended:challenge});
  if (authResult.error) return response.status(authResult.status).json({ error: authResult.error });
  const { user, env } = authResult;

  const action = request.method === 'GET' ? (request.query?.action || 'status') : request.body?.action;

  try {
    if (request.method === 'POST' && ['verify-login','confirm-bind','disable','confirm-rebind-login','init-bind','verify-login-email'].includes(action)) {
      for (const key of ['user-ip:'+getClientIp(request),'user-verify:'+user.id]) {
        if ((await checkBruteForce(env,key)).blocked) return response.status(429).json({error:'请稍后再试'})
      }
    }
    if (request.method === 'GET' && action === 'privacy-status') {
      return response.json({ required: await privacyVerificationRequired(request, authResult), email: user.email });
    }

    // 1. 查询当前用户的动态验证器状态与已绑定列表
    if (request.method === 'GET' && action === 'status') {
      const row = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(row);
      const enabled = Boolean(row?.enabled);
      if (enabled && !entries.length) throw Error('Missing authenticators')
      if (!authResult.verified) return response.json({ok:true,enabled,verified:false})
      return response.json({
        ok: true,
        enabled,
        verified:authResult.verified,
        count: entries.length,
        authenticators: toPublicAuthenticators(entries)
      });
    }

    if (request.method !== 'POST') {
      return response.status(400).json({ error: '无效的请求操作。' });
    }

    // 2. 发送邮箱验证码（支持：bind 添加验证器 / disable 关闭动态验证 / login_fallback 登录备用验证）
    if (action === 'send-code') {
      const purpose = String(request.body?.purpose || '');
      if (!ALLOWED_PURPOSES.has(purpose)) {
        return response.status(400).json({ error: '无效的验证码用途。' });
      }
      if (!require('./_lib/email').mailConfigured()) {
        return response.status(503).json({ error: '邮件服务暂不可用，请稍后重试。' });
      }

      const recentRes = await supabaseRest(
        env,
        `/rest/v1/gpaway_user_totp_codes?user_id=eq.${encodeURIComponent(user.id)}&purpose=eq.${encodeURIComponent(purpose)}&order=issued_at.desc&limit=5`
      );
      const recentList = recentRes.ok ? await recentRes.json() : [];
      const now = Date.now();
      if (recentList[0] && now - new Date(recentList[0].issued_at).getTime() < 60_000) {
        return response.status(429).json({ error: '验证码发送过于频繁，请 60 秒后再试。' });
      }
      const withinHour = recentList.filter(r => now - new Date(r.issued_at).getTime() < 3600_000);
      if (withinHour.length >= 5) {
        return response.status(429).json({ error: '1 小时内发送次数已达上限，请稍后再试。' });
      }

      const token = String(randomInt(1000000)).padStart(6, '0');
      const digest = hashUserTotpEmailCode(user.id, purpose, token);

      const insRes = await supabaseRest(env, '/rest/v1/gpaway_user_totp_codes', {
        method: 'POST',
        body: {
          user_id: user.id,
          purpose,
          digest,
          issued_at: new Date(now).toISOString(),
          attempts: 0,
          consumed: false
        }
      });
      if (!insRes.ok) throw new Error('Failed to store verification code');

      if (purpose === 'bind') {
        await sendUserTotpEmail({
          to: user.email,
          subject: '确认添加动态验证器',
          html: renderUserTotpBindCodeEmail(user.email, token)
        });
      } else if (purpose === 'disable') {
        await sendUserTotpEmail({
          to: user.email,
          subject: '确认关闭登录动态验证',
          html: renderUserTotpDisableCodeEmail(user.email, token)
        });
      } else {
        await sendUserTotpEmail({
          to: user.email,
          subject: '登录安全验证码',
          html: renderUserTotpLoginFallbackCodeEmail(user.email, token)
        });
      }

      return response.json({ ok: true });
    }

    // 3. 初始化绑定新验证器（必须先通过邮箱验证码核验，自动记录客户端机型，不允许自定义名称）
    if (action === 'init-bind') {
      const { emailCode } = request.body || {};
      const existingRow = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(existingRow);
      if (entries.length >= MAX_AUTHENTICATORS) {
        return response.status(400).json({ error: `最多支持同时绑定 ${MAX_AUTHENTICATORS} 个动态验证器。` });
      }

      const codeCheck = await verifyUserEmailCode(env, user.id, 'bind', emailCode);
      if (!codeCheck.ok) {
        return response.status(codeCheck.status).json({ error: codeCheck.error });
      }

      const deviceLabel = gpDeviceName(request);
      const plainSecret = generateTotpSecret();
      const encryptedSecret = encryptTotpSecret(plainSecret);
      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

      const upsertRes = await supabaseRest(env, '/rest/v1/gpaway_user_totp', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: {
          user_id: user.id,
          enabled: Boolean(existingRow?.enabled),
          totp_secrets: entries,
          pending_secret: encryptedSecret,
          pending_label: `device|${deviceLabel}`,
          pending_expires_at: expiresAt,
          updated_at: new Date().toISOString()
        }
      });
      if (!upsertRes.ok) throw new Error('Failed to store pending TOTP secret');

      const otpauthUri = buildOtpAuthUri({
        issuer: 'GPAway',
        account: user.email,
        secret: plainSecret
      });
      const qrSvg = await QRCode.toString(otpauthUri, {
        type: 'svg',
        margin: 1,
        width: 200,
        color: { dark: '#1a1c20', light: '#ffffff' }
      });

      return response.json({
        ok: true,
        secret: plainSecret,
        qrSvg,
        label: deviceLabel
      });
    }

    // 4. 确认绑定新验证器（以客户端机型命名，追加至共存列表并默认自动开启登录动态验证，完成后发通知邮件）
    if (action === 'confirm-bind') {
      const { totpCode } = request.body || {};
      const row = await getUserTotpRow(env, user.id);
      if (!row?.pending_secret || (row.pending_expires_at && new Date(row.pending_expires_at).getTime() <= Date.now())) {
        return response.status(400).json({ error: '绑定会话已过期，请重新发送邮箱验证码并扫码。' });
      }
      const plainSecret = decryptTotpSecret(row.pending_secret);
      if (!plainSecret) {
        return response.status(500).json({ error: '无法解析临时验证器密钥，请重新生成二维码。' });
      }
      const check = verifyTotpCode(plainSecret, totpCode, null, 1);
      if (!check.valid) {
        return response.status(400).json({ error: '6 位动态验证码不正确，请确认手机时间已同步后重试。' });
      }

      const finalLabel = gpDeviceName(request);
      const nowIso = new Date().toISOString();
      const entries = getNormalizedEntries(row);
      entries.push({
        id: randomUUID(),
        label: finalLabel,
        provider: 'device',
        secret: row.pending_secret,
        last_step: check.step,
        created_at: nowIso
      });

      const patchRes = await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: {
          enabled: true,
          totp_secrets: entries,
          pending_secret: null,
          pending_label: null,
          pending_expires_at: null,
          updated_at: nowIso
        }
      });
      if (!patchRes.ok) throw new Error('Failed to save bound TOTP');
      await proveSession(authResult)

      await sendUserTotpEmail({
        to: user.email,
        subject: '已绑定新的动态验证器',
        html: renderUserTotpBoundNoticeEmail(user.email, finalLabel, formatBeijingTime(nowIso))
      }).catch(() => {});

      return response.json({
        ok: true,
        enabled: true,
        count: entries.length,
        authenticators: toPublicAuthenticators(entries)
      });
    }

    // 5. 开启登录动态验证（无需邮箱验证，只需已至少绑定 1 个验证器）
    if (action === 'enable') {
      const row = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(row);
      if (!entries.length) {
        return response.status(400).json({ error: '请先添加至少一个动态验证器后再开启登录动态验证。' });
      }
      const patchRes = await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: { enabled: true, updated_at: new Date().toISOString() }
      });
      if (!patchRes.ok) throw new Error('Failed to enable TOTP');
      return response.json({ ok: true, enabled: true, count: entries.length, authenticators: toPublicAuthenticators(entries) });
    }

    // 6. 关闭登录动态验证（优先动态验证码验证，无法验证时改用邮箱验证码，不重置已绑定验证器）
    if (action === 'disable') {
      const { totpCode, emailCode } = request.body || {};
      const row = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(row);

      if (typeof totpCode === 'string' && totpCode.trim()) {
        const { matchedIndex, matchedStep } = matchBoundTotpCode(entries, totpCode);
        if (matchedIndex < 0) {
          return response.status(400).json({ error: '6 位动态验证码不正确或已失效，请重试或改用邮箱验证码。' });
        }
        entries[matchedIndex].last_step = matchedStep;
      } else if (typeof emailCode === 'string' && emailCode.trim()) {
        const codeCheck = await verifyUserEmailCode(env, user.id, 'disable', emailCode);
        if (!codeCheck.ok) {
          return response.status(codeCheck.status).json({ error: codeCheck.error });
        }
      } else {
        return response.status(400).json({ error: '请输入 6 位动态验证码或邮箱验证码。' });
      }

      const nowIso = new Date().toISOString();
      if (row) {
        await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
          method: 'PATCH',
          body: { enabled: false, totp_secrets: entries, updated_at: nowIso }
        });
      }
      await sendUserTotpEmail({
        to: user.email,
        subject: '登录动态验证已关闭',
        html: renderUserTotpDisabledNoticeEmail(user.email, formatBeijingTime(nowIso))
      }).catch(() => {});
      return response.json({ ok: true, enabled: false, count: entries.length, authenticators: toPublicAuthenticators(entries) });
    }

    // 7. 移除已绑定的某个动态验证器（若移除最后一个且当前处于开启状态，必须先关闭）
    if (action === 'remove') {
      const { id, emailCode } = request.body || {};
      const row = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(row);
      const nextEntries = entries.filter(e => e.id !== id);
      if (nextEntries.length === entries.length) {
        return response.status(404).json({ error: '未找到对应的动态验证器记录。' });
      }
      let nextEnabled = Boolean(row?.enabled);
      if (nextEntries.length === 0 && nextEnabled) {
        if (!emailCode) {
          return response.status(403).json({ error: '请先验证并关闭登录动态验证后再移除最后一个验证器。' });
        }
        const codeCheck = await verifyUserEmailCode(env, user.id, 'disable', emailCode);
        if (!codeCheck.ok) {
          return response.status(codeCheck.status).json({ error: codeCheck.error });
        }
        nextEnabled = false;
      }
      await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: { totp_secrets: nextEntries, enabled: nextEnabled, updated_at: new Date().toISOString() }
      });
      return response.json({
        ok: true,
        enabled: nextEnabled,
        count: nextEntries.length,
        authenticators: toPublicAuthenticators(nextEntries)
      });
    }

    // 8. 登录页动态验证码二次核验（带防重放与 5 次失败锁定保护）
    if (action === 'verify-login') {
      const bfKey = `user-totp:${user.id}`;
      const bf = await checkBruteForce(env, bfKey);
      if (bf.blocked) {
        return response.status(429).json({ error: `动态验证失败次数过多，请 ${bf.minutes} 分钟后再试，或改用邮箱验证码登录。` });
      }
      const row = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(row);
      if (row?.enabled && !entries.length) throw Error('Missing authenticators')
      if (!row?.enabled) {
        return response.json({ ok: true });
      }
      const { matchedIndex, matchedStep } = matchBoundTotpCode(entries, request.body?.code);
      if (matchedIndex < 0) {
        const fail = await recordFailedLogin(env, bfKey, bf.row);
        const remain = Math.max(0, 5 - fail.attempts);
        return response.status(401).json({
          error: remain > 0
            ? `动态验证码不正确或已失效，还可尝试 ${remain} 次。`
            : '验证失败次数过多，请 15 分钟后再试，或改用邮箱验证码登录。'
        });
      }
      entries[matchedIndex].last_step = matchedStep;
      await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: { totp_secrets: entries, updated_at: new Date().toISOString() }
      }).catch(() => {});
      await clearFailedLogin(env, bfKey);
      await proveSession(authResult)
      setPrivacyProof(request, response, authResult);
      return response.json({ ok: true });
    }

    // 9. 登录页“验证器无法使用”时的备用邮箱验证码核验 -> 仅生成重绑二维码，不发送变更通知邮件
    if (action === 'verify-login-email') {
      const { emailCode } = request.body || {};
      const codeCheck = await verifyUserEmailCode(env, user.id, 'login_fallback', emailCode);
      if (!codeCheck.ok) {
        return response.status(codeCheck.status).json({ error: codeCheck.error });
      }
      await clearFailedLogin(env, `user-totp:${user.id}`);

      const existingRow = await getUserTotpRow(env, user.id);
      const entries = getNormalizedEntries(existingRow);
      const plainSecret = generateTotpSecret();
      const encryptedSecret = encryptTotpSecret(plainSecret);
      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

      await supabaseRest(env, '/rest/v1/gpaway_user_totp', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: {
          user_id: user.id,
          enabled: true,
          totp_secrets: entries,
          pending_secret: encryptedSecret,
          pending_label: `rebind|${gpDeviceName(request)}`,
          pending_expires_at: expiresAt,
          updated_at: new Date().toISOString()
        }
      });

      const otpauthUri = buildOtpAuthUri({
        issuer: 'GPAway',
        account: user.email,
        secret: plainSecret
      });
      const qrSvg = await QRCode.toString(otpauthUri, {
        type: 'svg',
        margin: 1,
        width: 184,
        color: { dark: '#1a1c20', light: '#ffffff' }
      });

      return response.json({
        ok: true,
        rebindRequired: true,
        qrSvg,
        secret: plainSecret
      });
    }

    // 10. 登录页确认重绑新动态验证器 -> 自动记录客户端机型，重置完毕后才发送「已绑定新的动态验证器」邮件
    if (action === 'confirm-rebind-login') {
      const { totpCode } = request.body || {};
      const row = await getUserTotpRow(env, user.id);
      if (!row?.pending_secret || (row.pending_expires_at && new Date(row.pending_expires_at).getTime() <= Date.now())) {
        return response.status(400).json({ error: '二维码已过期，请重新发送邮箱验证码。' });
      }
      const plainSecret = decryptTotpSecret(row.pending_secret);
      if (!plainSecret) {
        return response.status(500).json({ error: '无法解析临时密钥，请重试。' });
      }
      const check = verifyTotpCode(plainSecret, totpCode, null, 1);
      if (!check.valid) {
        return response.status(400).json({ error: '6 位动态验证码不正确，请重试。' });
      }

      const nowIso = new Date().toISOString();
      const deviceLabel = gpDeviceName(request);
      const nextEntries = [{
        id: randomUUID(),
        label: deviceLabel,
        provider: 'device',
        secret: row.pending_secret,
        last_step: check.step,
        created_at: nowIso
      }];

      const patchRes = await supabaseRest(env, `/rest/v1/gpaway_user_totp?user_id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        body: {
          enabled: true,
          totp_secrets: nextEntries,
          pending_secret: null,
          pending_label: null,
          pending_expires_at: null,
          updated_at: nowIso
        }
      });
      if (!patchRes.ok) throw new Error('Failed to save rebound TOTP');

      // 仅在用户扫码并确认重置完毕之后，才发送安全变更通知邮件
      await sendUserTotpEmail({
        to: user.email,
        subject: '已绑定新的动态验证器',
        html: renderUserTotpBoundNoticeEmail(user.email, deviceLabel, formatBeijingTime(nowIso))
      }).catch(() => {});

      await proveSession(authResult)
      setPrivacyProof(request, response, authResult);
      return response.json({
        ok: true,
        enabled: true,
        count: nextEntries.length,
        authenticators: toPublicAuthenticators(nextEntries)
      });
    }

    return response.status(400).json({ error: '未知的动态验证器操作。' });
  } catch {
    return response.status(503).json({ error: '动态验证器服务暂不可用，请稍后重试。' });
  }
};

function gpDeviceName(request){
 const name=request.body?.deviceName
 if(typeof name!=='string')return '动态验证器'
 return Array.from(name.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} ._()（）-]/gu,'').trim()).slice(0,32).join('')||'动态验证器'
}
