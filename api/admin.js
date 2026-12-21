const { randomUUID } = require('node:crypto');
const QRCode = require('qrcode');
const { applyCors, getSupabaseEnv, supabaseRest, formatBeijingTime, getClientIp } = require('./_lib/supabase');
const {
  FROM_SUPPORT,
  FROM_PRIVACY,
  wrapEmailLayout,
  sendAutomatedEmail,
  sendRawTransactionalEmail,
  renderAdminAuthorizeCodeEmail,
  signAppealToken
} = require('./_lib/email');
const {
  ADMIN_APPROVER_EMAIL,
  hmacSetupCode,
  generateNumericCode,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  createAdminSession,
  getAdminSession,
  checkBruteForce,
  recordFailedLogin,
  clearFailedLogin
} = require('./_lib/admin-auth');
const {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri
} = require('./_lib/totp');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INBOX_MAILBOXES = ['support@gpaway.cn', 'privacy@gpaway.cn'];
const SERIF_FONT = "'Tinos', 'Noto Serif SC', serif";
const ipGeoCache = new Map();
const INBOX_CACHE_TTL_MS = 30_000;
let resendInboxCache = { at: 0, items: null };

function invalidateResendInboxCache() {
  resendInboxCache = { at: 0, items: null };
}

/** 统一读取新旧格式的管理员动态验证器配置。 */
function getAdminTotpEntries(admin) {
  const rawList = Array.isArray(admin?.totp_secrets) ? admin.totp_secrets : [];
  const entries = rawList
    .filter(e => e && typeof e.secret === 'string' && e.secret)
    .map(e => ({
      id: e.id || randomUUID(),
      secret: e.secret,
      last_step: e.last_step ?? null,
      created_at: e.created_at || admin?.created_at || new Date().toISOString()
    }));
  if (admin?.totp_secret && !entries.some(e => e.secret === admin.totp_secret)) {
    entries.unshift({
      id: 'primary',
      secret: admin.totp_secret,
      last_step: admin.totp_last_step ?? null,
      created_at: admin.created_at || new Date().toISOString()
    });
  }
  return entries;
}

/** 识别内网与保留地址，避免向地理位置服务发送这些地址。 */
function isPrivateIp(ip) {
  const s = String(ip || '').trim();
  if (!s || s === 'unknown' || s === '::1' || s === '127.0.0.1') return true;
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fe80:|fc00:|fd00:)/i.test(s)) return true;
  return false;
}

/** 查询公网地址的地理位置，并在查询失败时回退。 */


/** 从用户代理字符串整理日志展示所需的设备和浏览器。 */
function parseUserAgent(rawUa) {
  const ua = String(rawUa || '').trim();
  if (!ua) return { device: '未记录', browser: '未记录' };

  let device = '桌面设备';
  if (/iPhone/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[._](\d+)/i);
    device = m ? `iPhone (iOS ${m[1]}.${m[2]})` : 'iPhone (iOS)';
  } else if (/iPad/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[._](\d+)/i);
    device = m ? `iPad (iPadOS ${m[1]}.${m[2]})` : 'iPad (iPadOS)';
  } else if (/Android/i.test(ua)) {
    const ver = ua.match(/Android\s+([\d.]+)/i)?.[1];
    const modelMatch = ua.match(/;\s*([^;)]+?)\s+Build\//i);
    const model = modelMatch ? modelMatch[1].trim() : '';
    const isTablet = !/Mobile/i.test(ua);
    const base = model || (isTablet ? 'Android 平板' : 'Android 手机');
    device = ver ? `${base} (Android ${ver})` : base;
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    const m = ua.match(/Mac OS X\s+(\d+)[._](\d+)/i);
    device = m ? `Mac (macOS ${m[1]}.${m[2]})` : 'Mac (macOS)';
  } else if (/Windows NT 10\.0/i.test(ua)) {
    device = 'Windows 10/11 PC';
  } else if (/Windows NT 6\.3/i.test(ua)) {
    device = 'Windows 8.1 PC';
  } else if (/Windows NT 6\.1/i.test(ua)) {
    device = 'Windows 7 PC';
  } else if (/Windows/i.test(ua)) {
    device = 'Windows PC';
  } else if (/CrOS/i.test(ua)) {
    device = 'Chromebook';
  } else if (/Linux/i.test(ua)) {
    device = 'Linux 桌面';
  }

  let browser = '未知浏览器';
  const verOf = (re) => {
    const m = ua.match(re);
    return m ? m[1].split('.')[0] : '';
  };
  if (/MicroMessenger/i.test(ua)) {
    const v = verOf(/MicroMessenger\/([\d.]+)/i);
    browser = v ? `微信内置浏览器 ${v}` : '微信内置浏览器';
  } else if (/QQBrowser|MQQBrowser/i.test(ua)) {
    browser = 'QQ 浏览器';
  } else if (/Quark/i.test(ua)) {
    browser = '夸克浏览器';
  } else if (/UCBrowser/i.test(ua)) {
    browser = 'UC 浏览器';
  } else if (/EdgA?|EdgiOS/i.test(ua)) {
    const v = verOf(/Edg(?:A|iOS)?\/([\d.]+)/i);
    browser = v ? `Microsoft Edge ${v}` : 'Microsoft Edge';
  } else if (/OPR|Opera/i.test(ua)) {
    const v = verOf(/(?:OPR|Opera)\/([\d.]+)/i);
    browser = v ? `Opera ${v}` : 'Opera';
  } else if (/Firefox|FxiOS/i.test(ua)) {
    const v = verOf(/(?:Firefox|FxiOS)\/([\d.]+)/i);
    browser = v ? `Firefox ${v}` : 'Firefox';
  } else if (/CriOS/i.test(ua)) {
    const v = verOf(/CriOS\/([\d.]+)/i);
    browser = v ? `Google Chrome ${v}` : 'Google Chrome';
  } else if (/Chrome/i.test(ua) && !/Chromium/i.test(ua)) {
    const v = verOf(/Chrome\/([\d.]+)/i);
    browser = v ? `Google Chrome ${v}` : 'Google Chrome';
  } else if (/Safari/i.test(ua)) {
    const v = verOf(/Version\/([\d.]+)/i);
    browser = v ? `Safari ${v}` : 'Safari';
  }

  return { device, browser };
}

/** 读取管理员收件箱使用的 Resend 凭据。 */
function getResendInboxKey() {
  return process.env.GPAWAY_RESEND_INBOX_API_KEY || process.env.GPAWAY_RESEND_API_KEY || '';
}

/** 转义邮件 HTML 中具有特殊含义的字符。 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** 从邮件地址字段提取实际地址。 */
function extractEmailAddress(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}

/** 识别接收邮件的 GPAway 邮箱。 */
function detectTargetMailbox(emailObj) {
  const recipients = [
    ...(Array.isArray(emailObj?.to) ? emailObj.to : (emailObj?.to ? [emailObj.to] : [])),
    ...(Array.isArray(emailObj?.cc) ? emailObj.cc : (emailObj?.cc ? [emailObj.cc] : []))
  ].map(extractEmailAddress);
  for (const box of INBOX_MAILBOXES) {
    if (recipients.includes(box)) return box;
  }
  return null;
}

/** 将管理员回复以邮件 HTML 格式呈现。 */
function renderInboxReplyHtml(title, replyText, mailbox) {
  const paragraphs = String(replyText || '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean);

  const bodyRowsHtml = paragraphs
    .map((p, idx) => {
      const padBottom = idx === paragraphs.length - 1 ? 0 : 18;
      const htmlLines = escapeHtml(p).replace(/\n/g, '<br>');
      return `<tr><td align="left" style="padding:0 0 ${padBottom}px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32; word-break:break-word;">${htmlLines}</td></tr>`;
    })
    .join('\n');

  const html = wrapEmailLayout(title, bodyRowsHtml, {
    preheader: paragraphs[0] ? paragraphs[0].slice(0, 90) : title
  });

  return html.replace(
    '此邮件由系统自动发送（no-reply@gpaway.cn），请勿直接回复。',
    `如需进一步沟通，请直接回复此邮件（${escapeHtml(mailbox)}）。`
  );
}

/** 从 Resend 分页读取收到的邮件（含 30 秒内存缓存加速后台打开）。 */
async function fetchResendReceivedList(force = false) {
  if (!force && resendInboxCache.items && Date.now() - resendInboxCache.at < INBOX_CACHE_TTL_MS) {
    return resendInboxCache.items;
  }
  const mailKey = getResendInboxKey();
  if (!mailKey) return [];
  const res = await fetch('https://api.resend.com/emails/receiving?limit=100', {
    headers: { Authorization: 'Bearer ' + mailKey },
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) return resendInboxCache.items || [];
  const payload = await res.json().catch(() => ({}));
  const list = Array.isArray(payload?.data) ? payload.data : [];
  const parsed = list
    .map(item => {
      const mailbox = detectTargetMailbox(item);
      if (!mailbox) return null;
      return {
        id: item.id,
        mailbox,
        from: item.from || '',
        fromEmail: extractEmailAddress(item.from),
        to: Array.isArray(item.to) ? item.to : [],
        subject: item.subject || '（无主题）',
        messageId: item.message_id || null,
        createdAt: item.created_at || null,
        createdAtFormatted: item.created_at ? formatBeijingTime(item.created_at) : '—'
      };
    })
    .filter(Boolean);
  resendInboxCache = { at: Date.now(), items: parsed };
  return parsed;
}

/** 读取过滤后的收件箱列表与回复计数。 */
async function loadDecoratedInbox(env, page, force = false) {
  const [inboxList, repliesRes, hiddenInboxRes] = await Promise.all([
    fetchResendReceivedList(force).catch(() => []),
    supabaseRest(env, '/rest/v1/gpaway_inbox_replies?select=received_email_id,created_at&order=created_at.desc&limit=500'),
    supabaseRest(env, '/rest/v1/gpaway_hidden_inbox_emails?select=received_email_id&limit=1000')
  ]);
  const allReplies = repliesRes.ok ? await repliesRes.json() : [];
  const hiddenRows = hiddenInboxRes.ok ? await hiddenInboxRes.json() : [];
  const hiddenIds = new Set(hiddenRows.map(r => r.received_email_id));
  const replyCountByEmail = new Map();
  for (const r of allReplies) {
    replyCountByEmail.set(r.received_email_id, (replyCountByEmail.get(r.received_email_id) || 0) + 1);
  }
  const all = inboxList
    .filter(m => !hiddenIds.has(m.id))
    .map(m => ({
      ...m,
      replyCount: replyCountByEmail.get(m.id) || 0,
      replied: (replyCountByEmail.get(m.id) || 0) > 0
    }));
  return {
    items: all.slice(page * 25, page * 25 + 25),
    total: all.length,
    unrepliedCount: all.filter(m => !m.replied).length,
    hasMore: all.length > (page + 1) * 25
  };
}

/** 将身份提供方转换成后台显示名称。 */
function formatProviderLabel(user) {
  const providers = Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : [];
  const primary = user.app_metadata?.provider || '';
  const all = new Set([...providers, primary].filter(Boolean));
  if (all.has('google') && all.has('email')) return '邮箱 + Google';
  if (all.has('google')) return 'Google 登录';
  if (all.has('apple')) return 'Apple 登录';
  if (all.has('azure')) return 'Microsoft 登录';
  return '邮箱注册';
}

/** 为登录日志整理身份提供方标签。 */
function formatLogProvider(p) {
  if (p === 'google') return 'Google 登录';
  if (p === 'apple') return 'Apple 登录';
  if (p === 'microsoft') return 'Microsoft 登录';
  return '邮箱登录';
}

/** 将账号暂停原因转成可读说明。 */
function formatSuspensionReasonLabel(raw) {
  const s = String(raw || '');
  if (s === 'ai_input_risk') return '学业助手消息单独复核仍触发内容安全拦截';
  if (s === 'ai_attachment_risk') return '学业助手消息和附件单独复核仍触发内容安全拦截';
  if (s === 'ai_image_risk') return '学业助手上传图片触发图片安全拦截';
  if (s === 'repeat_major_change') return '1个月内频繁更换专业三次（自动）';
  if (s.startsWith('manual_admin:')) {
    const detail = s.slice('manual_admin:'.length).trim();
    return detail ? `管理员暂停：${detail}` : '管理员暂停';
  }
  if (s === 'manual_admin') return '管理员暂停';
  return s || '违规暂停';
}

/** 逐页读取 Supabase Auth 用户，供后台列表使用。 */
async function listAuthPage(env,page) {
  const res=await fetch(new URL('/auth/v1/admin/users?page='+(page+1)+'&per_page=25',env.url),{
    headers:{apikey:env.serviceKey,Authorization:'Bearer '+env.serviceKey},
    signal:AbortSignal.timeout(10000)
  })
  if(!res.ok) throw Error('Account list unavailable')
  const data=await res.json()
  const rows=Array.isArray(data)?data:data.users
  return {more:rows.length===25,users:rows.filter(u=>u?.id&&!u.deleted_at&&(u.email_confirmed_at||u.last_sign_in_at))}
}

/** 核对并消耗添加管理员验证器的邮箱验证码。 */
async function verifyAdminEmailCode(env, code, bfKey, bfRow) {
  const cleanCode = typeof code === 'string' ? code.trim() : '';
  if (!/^\d{6}$/.test(cleanCode)) {
    return { error: '请输入 6 位邮箱验证码。', status: 400 };
  }
  const codeRes = await supabaseRest(
    env,
    `/rest/v1/gpaway_admin_setup_codes?approver_email=eq.${encodeURIComponent(ADMIN_APPROVER_EMAIL)}&consumed=eq.false&order=issued_at.desc&limit=1`
  );
  const latest = codeRes.ok ? (await codeRes.json())?.[0] : null;
  if (!latest || latest.attempts >= 5 || Date.now() - new Date(latest.issued_at).getTime() > 5 * 60_000) {
    await recordFailedLogin(env, bfKey, bfRow);
    return { error: '验证码无效或已过期，请重新获取。', status: 400 };
  }
  const expectedDigest = hmacSetupCode(cleanCode);
  if (expectedDigest !== latest.digest) {
    const checked = await supabaseRest(env, `/rest/v1/gpaway_admin_setup_codes?id=eq.${encodeURIComponent(latest.id)}&consumed=eq.false&attempts=eq.${latest.attempts}&issued_at=eq.${encodeURIComponent(latest.issued_at)}`, {
      method:"PATCH", headers:{Prefer:"return=representation"},body:{ attempts: latest.attempts+1 }
    })
    if(!checked.ok || !(await checked.json()).length) throw Error("Code already used or changed")
    await recordFailedLogin(env, bfKey, bfRow);
    return { error: '验证码不正确。', status: 400 };
  }
  const checked = await supabaseRest(env, `/rest/v1/gpaway_admin_setup_codes?id=eq.${encodeURIComponent(latest.id)}&consumed=eq.false&attempts=eq.${latest.attempts}&issued_at=eq.${encodeURIComponent(latest.issued_at)}`, {
      method:"PATCH", headers:{Prefer:"return=representation"},body:{ consumed: true }
    })
    if(!checked.ok || !(await checked.json()).length) throw Error("Code already used or changed")
  return { ok: true };
}

/** 读取最早创建的管理员记录作为主管理员。 */
async function getPrimaryAdmin(env) {
  const res = await supabaseRest(env, '/rest/v1/gpaway_admins?order=created_at.asc&limit=1');
  if (!res.ok) throw Error('Administrator lookup failed')
  const rows = await res.json()
  if (!Array.isArray(rows) || (rows[0]?.totp_enabled && !getAdminTotpEntries(rows[0]).length)) throw Error('Invalid administrator configuration')
  return rows[0] || null
}

/** 处理管理员登录和鉴权后的账号、申诉、邮件、导出、会员与 AI 操作。 */
module.exports = async function adminHandler(request, response) {
  if (request.headers.host !== 'admin.gpaway.cn' ||
      ((request.method !== 'GET' || request.headers.origin) && request.headers.origin !== 'https://admin.gpaway.cn')) {
    return response.status(403).json({error:'来源无效'})
  }
  applyCors(request, response, 'GET, POST, OPTIONS');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST, OPTIONS');
    return response.status(405).end();
  }

  const env = getSupabaseEnv();
  if (!env) return response.status(503).json({ error: '管理员服务配置未就绪。' });

  const action = request.query?.action || request.body?.action || '';
  const clientIp = getClientIp(request);

  try {
    const PUBLIC_SECURITY_ACTIONS = [
      'auth-status', 'passkey-auth-options', 'passkey-auth-verify', 'login-totp-step2',
      'recovery-verify-code', 'recovery-passkey-options', 'recovery-passkey-verify',
      'recovery-totp-init', 'recovery-complete'
    ];
    if (PUBLIC_SECURITY_ACTIONS.includes(action)) {
      return require('./_lib/admin-security').handleAdminSecurity(request, response, env, {
        action, clientIp, session: null, getPrimaryAdmin, getAdminTotpEntries
      });
    }

    let checkedAdmin
    if (request.method === 'POST' && ['request-setup-code','init-totp','confirm-totp','login-totp'].includes(action)) {
      const admin = checkedAdmin = await getPrimaryAdmin(env)
      if (admin?.auth_mode === 'locked') {
        return response.status(403).json({
          error: action === 'login-totp'
            ? '请使用通行密钥和动态验证码登录。'
            : '已禁用邮箱验证，请使用离线恢复码重置。'
        });
      }
      if (action !== 'login-totp' && getAdminTotpEntries(admin).length) {
        const current = await getAdminSession(env,request)
        if (!current || current.admin_id !== admin.id || Date.parse(current.created_at)<Date.now()-300000)
          return response.status(403).json({error:'请先使用已有验证器重新登录'})
      }
      const reserved = await checkBruteForce(env,'admin-account:'+action)
      if (reserved.blocked) return response.status(429).json({error:'请稍后再试'})
    }

    // Authorized email code — ONLY for adding a new TOTP authenticator (cannot log in directly)
    if (request.method === 'POST' && action === 'request-setup-code') {
      const admin = checkedAdmin || await getPrimaryAdmin(env);
      if (!admin) return response.status(404).json({ error: '未找到管理员账号。' });
      const bfKey = `setup:${clientIp}`;
      const bf = await checkBruteForce(env, bfKey);
      if (bf.blocked) {
        return response.status(429).json({ error: `请求过于频繁，请 ${bf.minutes} 分钟后再试。` });
      }
      const latestRes = await supabaseRest(
        env,
        `/rest/v1/gpaway_admin_setup_codes?approver_email=eq.${encodeURIComponent(ADMIN_APPROVER_EMAIL)}&order=issued_at.desc&limit=1`
      );
      if (!latestRes.ok) throw Error('Setup lookup failed')
      const latest = (await latestRes.json())?.[0];
      if (latest && Date.now() - new Date(latest.issued_at).getTime() < 60_000) {
        return response.status(429).json({ error: '验证码已发送，请 60 秒后再重新获取。' });
      }

      const code = generateNumericCode();
      const digest = hmacSetupCode(code);
      const insRes = await supabaseRest(env, '/rest/v1/gpaway_admin_setup_codes', {
        method: 'POST',
        body: {
          approver_email: ADMIN_APPROVER_EMAIL,
          digest,
          issued_at: new Date().toISOString(),
          attempts: 0,
          consumed: false
        }
      });
      if (!insRes.ok) throw new Error('Setup code insert failed');

      await sendRawTransactionalEmail({
        to: ADMIN_APPROVER_EMAIL,
        subject: '动态验证器绑定验证码',
        html: renderAdminAuthorizeCodeEmail(ADMIN_APPROVER_EMAIL, code),
        ...require('./_lib/mail-copy').localized('AdminAuthorizeCode', await require('./_lib/mail-locale').recipientLang(env,ADMIN_APPROVER_EMAIL), {email:ADMIN_APPROVER_EMAIL, code:code})
      });
      return response.json({ ok: true, message: '验证码已发送至授权邮箱，请查收。' });
    }

    // Step 1 of adding a TOTP authenticator: verify email code & stage pending secret
    if (request.method === 'POST' && action === 'init-totp') {
      const admin = checkedAdmin || await getPrimaryAdmin(env);
      if (!admin) return response.status(404).json({ error: '未找到管理员账号。' });
      const bfKey = `init-totp:${clientIp}`;
      const bf = await checkBruteForce(env, bfKey);
      if (bf.blocked) {
        return response.status(429).json({ error: `尝试次数过多，请 ${bf.minutes} 分钟后再试。` });
      }
      const { emailCode } = request.body || {};
      const verify = await verifyAdminEmailCode(env, emailCode, bfKey, bf.row);
      if (verify.error) return response.status(verify.status).json({ error: verify.error });

      const secret = generateTotpSecret();
      const encryptedSecret = encryptTotpSecret(secret);
      const patchRes = await supabaseRest(env, `/rest/v1/gpaway_admins?id=eq.${encodeURIComponent(admin.id)}&auth_revision=eq.${admin.auth_revision}`, {
        method:'PATCH',headers:{Prefer:'return=representation'},
        body: { totp_pending_secret: encryptedSecret, totp_pending_expires_at:new Date(Date.now()+900000).toISOString() }
      });
      if (!patchRes.ok || !(await patchRes.json()).length) throw new Error('TOTP pending secret save failed');

      const otpauthUri = buildOtpAuthUri({
        issuer: 'GPAway Admin',
        account: admin.username,
        secret
      });
      const qrSvg = await QRCode.toString(otpauthUri, {
        type: 'svg',
        margin: 2,
        width: 200,
        color: { dark: '#141415', light: '#FFFFFF' }
      });

      await clearFailedLogin(env, bfKey);
      return response.json({
        ok: true,
        qrSvg,
        secret,
        issuer: 'GPAway Admin',
        account: admin.username
      });
    }

    // Step 2 of adding a TOTP authenticator: confirm 6-digit code & APPEND to existing authenticators (all coexist)
    if (request.method === 'POST' && action === 'confirm-totp') {
      const admin = checkedAdmin || await getPrimaryAdmin(env);
      const candidateEncrypted = Date.parse(admin?.totp_pending_expires_at)>Date.now() ? admin.totp_pending_secret : null;
      if (!admin || !candidateEncrypted) {
        return response.status(403).json({ error: '请先通过邮箱验证生成新的绑定二维码。' });
      }
      const bfKey = `confirm-totp:${clientIp}`;
      const bf = await checkBruteForce(env, bfKey);
      if (bf.blocked) {
        return response.status(429).json({ error: `尝试次数过多，请 ${bf.minutes} 分钟后再试。` });
      }
      const { code } = request.body || {};
      const secret = decryptTotpSecret(candidateEncrypted);
      if (!secret) return response.status(500).json({ error: '验证器密钥读取失败，请重新生成二维码。' });

      const check = verifyTotpCode(secret, code, null, 1);
      if (!check.valid) {
        await recordFailedLogin(env, bfKey, bf.row);
        return response.status(400).json({ error: '动态验证码不正确，请检查手机时间后重试。' });
      }

      const nowIso = new Date().toISOString();
      const existingEntries = getAdminTotpEntries(admin);
      if (!existingEntries.some(e => e.secret === candidateEncrypted)) {
        existingEntries.push({
          id: randomUUID(),
          secret: candidateEncrypted,
          last_step: check.step,
          created_at: nowIso
        });
      }

      const patchRes = await supabaseRest(env, '/rest/v1/gpaway_admins?id=eq.' + encodeURIComponent(admin.id) +
        '&auth_revision=eq.'+admin.auth_revision+'&totp_pending_expires_at=eq.' + encodeURIComponent(admin.totp_pending_expires_at), {
        method:'PATCH',headers:{Prefer:'return=representation'},
        body: {
          totp_pending_expires_at:null,
          totp_secret: admin.totp_secret || candidateEncrypted,
          totp_secrets: existingEntries,
          totp_pending_secret: null,
          totp_enabled: true,
          totp_last_step: check.step,
          last_login_at: nowIso
        }
      });
      if (!patchRes.ok || !(await patchRes.json()).length) throw new Error('TOTP enable failed');

      await clearFailedLogin(env, bfKey);
      const sessionToken = await createAdminSession(env, admin);
      setAdminSessionCookie(response, sessionToken);
      return response.json({ ok: true, admin: { username: admin.username }, totalAuthenticators: existingEntries.length });
    }

    // Daily TOTP-only login — temporary Phase 1 fallback ONLY (blocked when auth_mode === 'locked')
    if (request.method === 'POST' && action === 'login-totp') {
      const bfKey = `login-totp:${clientIp}`;
      const bf = await checkBruteForce(env, bfKey);
      if (bf.blocked) {
        return response.status(429).json({ error: `验证失败次数过多，已触发安全锁定，请 ${bf.minutes} 分钟后再试。` });
      }
      const admin = checkedAdmin || await getPrimaryAdmin(env);
      const entries = getAdminTotpEntries(admin);
      if (!admin || !admin.totp_enabled || !entries.length) {
        return response.status(403).json({ error: '尚未完成动态验证器绑定。' });
      }
      const { code } = request.body || {};

      let matchedIndex = -1;
      let matchedStep = null;
      for (let i = 0; i < entries.length; i++) {
        const plain = decryptTotpSecret(entries[i].secret);
        if (!plain) continue;
        const check = verifyTotpCode(plain, code, entries[i].last_step, 1);
        if (check.valid) {
          matchedIndex = i;
          matchedStep = check.step;
          break;
        }
      }

      if (matchedIndex === -1) {
        await recordFailedLogin(env, bfKey, bf.row);
        return response.status(401).json({ error: '动态验证码不正确或已过期。' });
      }

      entries[matchedIndex] = { ...entries[matchedIndex], last_step: matchedStep };
      await clearFailedLogin(env, bfKey);
      const used=await supabaseRest(env,'/rest/v1/gpaway_admins?id=eq.'+encodeURIComponent(admin.id)+'&auth_revision=eq.'+admin.auth_revision,{
        method: 'PATCH',headers:{Prefer:'return=representation'},
        body: {
          totp_secrets: entries,
          totp_last_step: matchedStep,
          last_login_at: new Date().toISOString()
        }
      })
      if (!used.ok || (await used.json()).length!==1) throw Error('Authenticator changed')

      const sessionToken = await createAdminSession(env, admin);
      setAdminSessionCookie(response, sessionToken);
      return response.json({ ok: true, admin: { username: admin.username } });
    }

    if (request.method === 'POST' && action === 'logout') {
      const session = await getAdminSession(env, request);
      if (session) {
        await supabaseRest(env, `/rest/v1/gpaway_admin_sessions?token_hash=eq.${encodeURIComponent(session.tokenHash)}`, {
          method: 'DELETE'
        }).catch(() => {});
      }
      response.setHeader('Set-Cookie', [
        'gpaway_admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0',
        require('./_lib/admin-security').clearStageCookieHeader()
      ]);
      return response.json({ ok: true });
    }

    const session = await getAdminSession(env, request);
    if (!session) {
      return response.status(401).json({ error: '请先使用动态验证码登录。' });
    }

    if (request.method === 'GET' && action === 'me') {
      return response.json({ ok: true, admin: { username: session.username } });
    }

    if (['security-status', 'passkey-register-options', 'passkey-register-verify', 'reset-totp-init', 'reset-totp-confirm'].includes(action)) {
      return require('./_lib/admin-security').handleAdminSecurity(request, response, env, {
        action, clientIp, session, getPrimaryAdmin, getAdminTotpEntries
      });
    }

    if (action === 'ai-quality') return require('./_lib/ai-quality').admin(request,response,env);

    if (['ai-overview', 'ai-recent-logs', 'ai-user-detail', 'ai-set-quota'].includes(action)) {
      return require('./_lib/admin-ai').handleAdminAi(request, response, env, session, action);
    }

    if (['members-overview', 'members-set-plan'].includes(action)) {
      return require('./_lib/admin-members').handleAdminMembers(request, response, env, session, action);
    }

    if (request.method === 'GET' && action === 'inbox-list') {
      const page = Math.max(0, parseInt(request.query.page, 10) || 0);
      const force = request.query.refresh === '1';
      const data = await loadDecoratedInbox(env, page, force);
      return response.json({ ok: true, page, inbox: data.items, total: data.total, unrepliedCount: data.unrepliedCount, hasMore: data.hasMore });
    }

    if (request.method === 'GET' && action === 'inbox-detail') {
      const emailId = String(request.query?.emailId || '').trim();
      if (!emailId || !/^[a-zA-Z0-9_-]{8,100}$/.test(emailId)) {
        return response.status(400).json({ error: '无效的邮件编号。' });
      }
      const mailKey = getResendInboxKey();
      if (!mailKey) return response.status(503).json({ error: '邮件服务未配置。' });

      const [emailRes, repliesRes] = await Promise.all([
        fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
          headers: { Authorization: 'Bearer ' + mailKey },
          signal: AbortSignal.timeout(10000)
        }),
        supabaseRest(
          env,
          `/rest/v1/gpaway_inbox_replies?received_email_id=eq.${encodeURIComponent(emailId)}&order=created_at.asc&limit=50`
        )
      ]);
      if (!emailRes.ok) return response.status(404).json({ error: '未找到该封邮件。' });
      const email = await emailRes.json();
      const mailbox = detectTargetMailbox(email);
      if (!mailbox) return response.status(404).json({ error: '该邮件不属于 support 或 privacy 收件箱。' });

      const replies = repliesRes.ok ? await repliesRes.json() : [];
      const replyToList = Array.isArray(email.reply_to) ? email.reply_to : (email.reply_to ? [email.reply_to] : []);
      const replyTarget = extractEmailAddress(replyToList[0] || email.from);

      return response.json({
        ok: true,
        email: {
          id: email.id,
          mailbox,
          from: email.from || '',
          fromEmail: replyTarget,
          to: Array.isArray(email.to) ? email.to : [],
          subject: email.subject || '（无主题）',
          messageId: email.message_id || null,
          text: email.text || '',
          html: email.html || '',
          createdAtFormatted: email.created_at ? formatBeijingTime(email.created_at) : '—',
          replies: replies.map(r => ({
            id: r.id,
            mailbox: r.mailbox,
            recipientEmail: r.recipient_email,
            subject: r.subject,
            bodyText: r.body_text,
            repliedBy: r.replied_by,
            createdAtFormatted: formatBeijingTime(r.created_at)
          }))
        }
      });
    }

    if (request.method === 'POST' && action === 'delete-inbox-reply') {
      const { replyId } = request.body || {};
      if (typeof replyId !== 'string' || !UUID_RE.test(replyId)) {
        return response.status(400).json({ error: '无效的回复记录编号。' });
      }
      const delRes = await supabaseRest(env, `/rest/v1/gpaway_inbox_replies?id=eq.${encodeURIComponent(replyId)}`, {
        method: 'DELETE'
      });
      if (!delRes.ok) throw new Error('Delete inbox reply failed');
      invalidateResendInboxCache();
      return response.json({ ok: true });
    }

    if (request.method === 'POST' && action === 'delete-inbox-email') {
      const { emailId } = request.body || {};
      const cleanId = typeof emailId === 'string' ? emailId.trim() : '';
      if (!cleanId || !/^[a-zA-Z0-9_-]{8,100}$/.test(cleanId)) {
        return response.status(400).json({ error: '无效的邮件编号。' });
      }
      await supabaseRest(env, `/rest/v1/gpaway_inbox_replies?received_email_id=eq.${encodeURIComponent(cleanId)}`, {
        method: 'DELETE'
      }).catch(() => {});
      const hideRes = await supabaseRest(env, '/rest/v1/gpaway_hidden_inbox_emails', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: {
          received_email_id: cleanId,
          deleted_by: session.username,
          deleted_at: new Date().toISOString()
        }
      });
      if (!hideRes.ok) throw new Error('Hide inbox email failed');
      invalidateResendInboxCache();
      return response.json({ ok: true });
    }

    if (request.method === 'POST' && action === 'inbox-reply') {
      const { emailId, subject, templateTitle, bodyText } = request.body || {};
      const cleanId = typeof emailId === 'string' ? emailId.trim() : '';
      if (!cleanId || !/^[a-zA-Z0-9_-]{8,100}$/.test(cleanId)) {
        return response.status(400).json({ error: '无效的邮件编号。' });
      }
      const cleanTitle = typeof templateTitle === 'string' ? templateTitle.trim().slice(0, 120) : '';
      if (!cleanTitle) {
        return response.status(400).json({ error: '请填写邮件正文大标题。' });
      }
      const cleanBody = typeof bodyText === 'string' ? bodyText.trim() : '';
      if (!cleanBody || cleanBody.length > 10000) {
        return response.status(400).json({ error: '请填写回复正文内容（不超过 10000 字）。' });
      }

      const inboxKey = getResendInboxKey();
      const sendKey = process.env.GPAWAY_RESEND_API_KEY || inboxKey;
      if (!inboxKey || !sendKey) return response.status(503).json({ error: '邮件服务未配置。' });

      const emailRes = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(cleanId)}`, {
        headers: { Authorization: 'Bearer ' + inboxKey },
        signal: AbortSignal.timeout(10000)
      });
      if (!emailRes.ok) return response.status(404).json({ error: '原邮件不存在或无法读取。' });
      const orig = await emailRes.json();
      const mailbox = detectTargetMailbox(orig);
      if (!mailbox) return response.status(400).json({ error: '仅支持回复发送至 support@gpaway.cn 或 privacy@gpaway.cn 的邮件。' });

      const recipientEmail = extractEmailAddress(orig.from);
      const limit = await checkBruteForce(env,'reply:'+session.admin_id);
      if (limit.blocked) return response.status(429).json({error:'请稍后再试'});
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipientEmail)) {
        return response.status(400).json({ error: '无法识别原发件人邮箱地址。' });
      }

      const origSubject = String(orig.subject || '您的来信').trim();
      const defaultSubject = /^re:/i.test(origSubject) ? origSubject : `Re: ${origSubject}`;
      const finalSubject = (typeof subject === 'string' && subject.trim()) ? subject.trim().slice(0, 200) : defaultSubject;
      const fromAddress = mailbox === 'privacy@gpaway.cn' ? FROM_PRIVACY : FROM_SUPPORT;
      const html = renderInboxReplyHtml(cleanTitle, cleanBody, mailbox);

      const sendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + sendKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipientEmail],
          reply_to: mailbox,
          subject: finalSubject,
          html,
          ...(orig.message_id ? { headers: { 'In-Reply-To': orig.message_id, References: orig.message_id } } : {})
        }),
        signal: AbortSignal.timeout(10000)
      });
      if (!sendRes.ok) {
        return response.status(502).json({ error: '回复邮件发送失败，请稍后重试。' });
      }
      const sentData = await sendRes.json().catch(() => ({}));

      await supabaseRest(env, '/rest/v1/gpaway_inbox_replies', {
        method: 'POST',
        body: {
          received_email_id: cleanId,
          mailbox,
          recipient_email: recipientEmail,
          subject: `${cleanTitle}（主题：${finalSubject}）`,
          body_text: cleanBody,
          replied_by: session.username,
          resend_email_id: sentData?.id || null
        }
      }).catch(() => {});

      invalidateResendInboxCache();
      return response.json({ ok: true, id: sentData?.id || null });
    }

    if (request.method === 'GET' && action === 'user-detail') {
      const userId = request.query?.userId;
      if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
        return response.status(400).json({ error: '无效的用户 ID。' });
      }
      const nowIso = encodeURIComponent(new Date().toISOString());
      const [userRes, suspRes, logsRes, subRes] = await Promise.all([
        fetch(new URL(`/auth/v1/admin/users/${encodeURIComponent(userId)}`, env.url), {
          headers: { apikey: env.serviceKey, Authorization: 'Bearer ' + env.serviceKey },
          signal: AbortSignal.timeout(8000)
        }),
        supabaseRest(
          env,
          `/rest/v1/gpaway_account_suspensions?user_id=eq.${encodeURIComponent(userId)}&released_at=is.null&order=suspended_at.desc&limit=1`
        ),
        supabaseRest(
          env,
          `/rest/v1/gpaway_login_logs?select=id,event_type,provider,created_at&user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=15`
        ),
        supabaseRest(
          env,
          `/rest/v1/gpaway_subscriptions?select=tier,expires_at&user_id=eq.${encodeURIComponent(userId)}&expires_at=gt.${nowIso}&limit=1`
        )
      ]);
      if (!userRes.ok) return response.status(404).json({ error: '未找到该用户账号。' });
      const u = await userRes.json();
      const susp = suspRes.ok ? (await suspRes.json())?.[0] || null : null;
      const logs = logsRes.ok ? await logsRes.json() : [];
      const subRow = subRes.ok ? (await subRes.json())?.[0] || null : null;
      const tier = subRow && ['plus', 'pro'].includes(subRow.tier) ? subRow.tier : 'free';

      const resolvedMap = new Map();
      const enrichedLogs = logs.map(l => {
        const parsedUa = parseUserAgent(l.user_agent);
        const ipClean = String(l.ip_address || '').trim();
        const location = l.location || resolvedMap.get(ipClean) || (ipClean ? '未知归属地' : '未记录');
        return {
          id: l.id,
          eventType: l.event_type === 'register' ? '注册并登录' : '账号登录',
          provider: formatLogProvider(l.provider),
          ipAddress: ipClean || '未知 IP',
          location,
          device: parsedUa.device,
          browser: parsedUa.browser,
          userAgent: l.user_agent || '',
          createdAtFormatted: formatBeijingTime(l.created_at)
        };
      });

      const regLog = [...enrichedLogs].reverse().find(l => l.eventType === '注册并登录') || enrichedLogs[enrichedLogs.length - 1] || null;

      return response.json({
        ok: true,
        user: {
          id: u.id,
          email: u.email || '（无邮箱）',
          tier,
          tierExpiresAtFormatted: subRow?.expires_at
            ? (Date.parse(subRow.expires_at) >= Date.parse('2090-01-01T00:00:00Z') ? '永久有效' : formatBeijingTime(subRow.expires_at))
            : null,
          provider: formatProviderLabel(u),
          createdAtFormatted: u.created_at ? formatBeijingTime(u.created_at) : '—',
          lastSignInFormatted: u.last_sign_in_at ? formatBeijingTime(u.last_sign_in_at) : '尚未登录',
          registerIp: regLog?.ipAddress || '未记录',
          registerLocation: regLog?.location || '未记录',
          registerDevice: regLog?.device || '未记录',
          registerBrowser: regLog?.browser || '未记录',
          suspended: Boolean(susp),
          suspensionId: susp?.id || null,
          suspensionReasonLabel: susp ? formatSuspensionReasonLabel(susp.reason) : null,
          suspendedAtFormatted: susp?.suspended_at ? formatBeijingTime(susp.suspended_at) : null,
          loginLogs: enrichedLogs
        }
      });
    }

    if (request.method === 'GET' && action === 'dashboard') {
      const page=Math.max(0,parseInt(request.query.page,10)||0);
      const fast=request.query.fast==='1';
      const range='order=created_at.desc,id.desc&limit=26&offset='+page*25;
      const nowIso = encodeURIComponent(new Date().toISOString());
      const [appealsRes, exportsRes, activityRes, activeSuspRes, authPage, subsRes, inboxData] = await Promise.all([
        supabaseRest(env, '/rest/v1/gpaway_appeals?'+range),
        supabaseRest(env, '/rest/v1/gpaway_export_requests?select=id,user_id,email,status,error_message,handled_status,handled_by,handled_at,handled_note,created_at,completed_at,expires_at&'+range),
        supabaseRest(env, '/rest/v1/gpaway_major_change_activity?limit=200'),
        supabaseRest(env, '/rest/v1/gpaway_account_suspensions?released_at=is.null&order=suspended_at.desc&limit=500'),
        listAuthPage(env,page),
        supabaseRest(env, `/rest/v1/gpaway_subscriptions?select=user_id,tier,expires_at&expires_at=gt.${nowIso}&limit=500`),
        fast ? Promise.resolve(null) : loadDecoratedInbox(env, page, false)
      ]);

      const appeals = appealsRes.ok ? await appealsRes.json() : [];
      const exportsList = exportsRes.ok ? await exportsRes.json() : [];
      const activities = activityRes.ok ? await activityRes.json() : [];
      const activeSuspensions = activeSuspRes.ok ? await activeSuspRes.json() : [];
      const activeSubs = subsRes.ok ? await subsRes.json() : [];

      const activityByUser = new Map(activities.map(a => [a.user_id, a]));
      const suspByUser = new Map();
      for (const s of activeSuspensions) {
        if (!suspByUser.has(s.user_id)) suspByUser.set(s.user_id, s);
      }
      const subByUser = new Map();
      if (Array.isArray(activeSubs)) {
        for (const s of activeSubs) {
          if (['plus', 'pro'].includes(s.tier)) subByUser.set(s.user_id, s.tier);
        }
      }

      const users = authPage.users
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .map(u => {
          const susp = suspByUser.get(u.id) || null;
          return {
            id: u.id,
            email: u.email || '（无邮箱）',
            tier: subByUser.get(u.id) || 'free',
            provider: formatProviderLabel(u),
            lastSignInFormatted: u.last_sign_in_at ? formatBeijingTime(u.last_sign_in_at) : '尚未登录',
            suspended: Boolean(susp),
            suspensionId: susp?.id || null
          };
        });

      const inbox = inboxData ? inboxData.items : [];
      const hasMoreInbox = inboxData ? inboxData.hasMore : false;

      return response.json({
        ok: true,
        admin: { username: session.username },
        page,
        inboxDeferred: fast,
        paidMembersCount: subByUser.size,
        hasMore:authPage.more || hasMoreInbox || appeals.length>25 || exportsList.length>25,
        users, inbox,
        appeals: appeals.slice(0,25).map(a => {
          const act = activityByUser.get(a.user_id);
          return {
            id: a.id,
            suspensionId: a.suspension_id,
            userId: a.user_id,
            email: a.email,
            requestType: '申诉请求',
            suspensionReason: a.suspension_reason,
            suspensionReasonLabel: formatSuspensionReasonLabel(a.suspension_reason),
            suspendedAt: a.suspended_at,
            suspendedAtFormatted: formatBeijingTime(a.suspended_at),
            appealReason: a.appeal_reason,
            status: a.status,
            handledStatus: a.handled_status,
            handledBy: a.handled_by,
            handledAt: a.handled_at ? formatBeijingTime(a.handled_at) : null,
            decisionReason: a.decision_reason,
            createdAt: a.created_at,
            createdAtFormatted: formatBeijingTime(a.created_at),
            activitySummary: act
              ? {
                  previousChangeAt: act.previous_change_at ? formatBeijingTime(act.previous_change_at) : null,
                  lastChangeAt: act.last_change_at ? formatBeijingTime(act.last_change_at) : null
                }
              : null
          };
        }),
        exports: exportsList.slice(0,25).map(e => ({
          id: e.id,
          userId: e.user_id,
          email: e.email,
          requestType: '数据导出请求',
          taskStatus: e.status,
          errorMessage: e.error_message || null,
          handledStatus: e.handled_status,
          handledBy: e.handled_by,
          handledAt: e.handled_at ? formatBeijingTime(e.handled_at) : null,
          handledNote: e.handled_note || null,
          createdAt: e.created_at,
          createdAtFormatted: formatBeijingTime(e.created_at),
          completedAtFormatted: e.completed_at ? formatBeijingTime(e.completed_at) : null,
          expiresAtFormatted: e.expires_at ? formatBeijingTime(e.expires_at) : null
        }))
      });
    }

    if (request.method === 'POST' && action === 'suspend-user') {
      const { userId } = request.body || {};
      if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
        return response.status(400).json({ error: '无效的用户 ID。' });
      }

      const userRes = await fetch(new URL(`/auth/v1/admin/users/${encodeURIComponent(userId)}`, env.url), {
        headers: { apikey: env.serviceKey, Authorization: 'Bearer ' + env.serviceKey },
        signal: AbortSignal.timeout(8000)
      });
      if (!userRes.ok) return response.status(404).json({ error: '该用户账号不存在。' });
      const targetUser = await userRes.json();
      if (!targetUser?.id || !targetUser?.email) {
        return response.status(404).json({ error: '无法读取该用户的邮箱信息。' });
      }

      const existingRes = await supabaseRest(
        env,
        `/rest/v1/gpaway_account_suspensions?user_id=eq.${encodeURIComponent(userId)}&released_at=is.null&limit=1`
      );
      const existing = existingRes.ok ? (await existingRes.json())?.[0] : null;
      if (existing) {
        return response.status(409).json({ error: '该账号当前已处于暂停状态。' });
      }

      const nowIso = new Date().toISOString();
      const insRes = await supabaseRest(env, '/rest/v1/gpaway_account_suspensions', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: {
          user_id: targetUser.id,
          email: targetUser.email,
          reason: 'manual_admin',
          suspended_at: nowIso,
          appeal_reference: `admin_suspend:${session.username}`,
          notification_sent_at: nowIso
        }
      });
      if (!insRes.ok) throw new Error('Manual suspend insert failed');
      const created = (await insRes.json())?.[0];

      const appealToken = created?.id ? signAppealToken(targetUser.id, created.id) : '';
      const appealUrl = appealToken
        ? `https://gpaway.cn/account/appeal#token=${encodeURIComponent(appealToken)}`
        : 'https://gpaway.cn/account/appeal';

      const mailRes = await sendAutomatedEmail(env, {
        eventKey: `account_suspended:${created?.id || targetUser.id + '-' + Date.now()}`,
        eventType: 'account_suspended',
        to: targetUser.email,
        replyTo: 'support@gpaway.cn',
        variables: {
          email: targetUser.email,
          suspended_at: formatBeijingTime(nowIso),
          reason: '经安全核查触发平台使用条款保护机制',
          suspended_url: 'https://gpaway.cn/account/suspended',
          appeal_url: appealUrl,
          terms_url: 'https://gpaway.cn/legal/terms'
        }
      }).catch(() => ({ sent: false }));

      return response.json({ ok: true, emailSent: Boolean(mailRes?.sent) });
    }

    if (request.method === 'POST' && action === 'unsuspend-user') {
      const { userId, suspensionId } = request.body || {};
      if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
        return response.status(400).json({ error: '无效的用户 ID。' });
      }
      const lookupRes = await supabaseRest(
        env,
        `/rest/v1/gpaway_account_suspensions?user_id=eq.${encodeURIComponent(userId)}&released_at=is.null&order=suspended_at.desc&limit=1`
      );
      const activeSusp = lookupRes.ok ? (await lookupRes.json())?.[0] : null;
      const targetSuspId = (typeof suspensionId === 'string' && UUID_RE.test(suspensionId)) ? suspensionId : activeSusp?.id;
      if (!targetSuspId || targetSuspId !== activeSusp?.id) {
        return response.status(404).json({ error: '该账号当前未处于暂停状态。' });
      }

      const relRes = await supabaseRest(env, '/rest/v1/rpc/gpaway_release_suspension', {
        method: 'POST',
        body: { suspension_id: targetSuspId, reviewed_appeal: `admin_manual_restore:${session.username}` }
      });
      if (!relRes.ok) throw new Error('Release suspension RPC failed');

      if (activeSusp?.email) {
        await sendAutomatedEmail(env, {
          eventKey: `account_restored:${targetSuspId}`,
          eventType: 'account_restored',
          to: activeSusp.email,
          replyTo: 'support@gpaway.cn',
          variables: {
            email: activeSusp.email,
            restored_at: formatBeijingTime(new Date().toISOString()),
            login_url: 'https://gpaway.cn/'
          }
        }).catch(() => {});
      }

      return response.json({ ok: true });
    }

    if (request.method === 'POST' && action === 'review-appeal') {
      const { appealId, decision, note = '' } = request.body || {};
      if (typeof appealId !== 'string' || !UUID_RE.test(appealId)) {
        return response.status(400).json({ error: '无效的申诉编号。' });
      }
      if (!['approve', 'reject'].includes(decision)) {
        return response.status(400).json({ error: '无效的审核操作。' });
      }
      const cleanNote = typeof note === 'string' ? note.trim().slice(0, 2000) : '';
      if (decision === 'reject' && !cleanNote) {
        return response.status(400).json({ error: '拒绝申诉时必须填写拒绝原因。' });
      }

      const lookup = await supabaseRest(env, `/rest/v1/gpaway_appeals?id=eq.${encodeURIComponent(appealId)}&limit=1`);
      const appeal = lookup.ok ? (await lookup.json())?.[0] : null;
      if (!appeal) return response.status(404).json({ error: '申诉记录不存在。' });

      const nowIso = new Date().toISOString();
      const decisionRes=await supabaseRest(env,'/rest/v1/rpc/gpaway_decide_appeal',{
        method:'POST',body:{p_id:appeal.id,p_approve:decision==='approve',p_actor:session.username,p_reason:cleanNote || '经人工核实，申诉通过，账号已恢复。'}
      })
      if (!decisionRes.ok) throw Error('Decision unavailable')
      if (await decisionRes.json()!==true) return response.status(409).json({error:'申诉状态已改变'})
      if (decision === 'approve') {
        await sendAutomatedEmail(env, {
          eventKey: `appeal_approved:${appeal.id}`,
          eventType: 'appeal_approved',
          to: appeal.email,
          replyTo: 'support@gpaway.cn',
          variables: {
            email: appeal.email,
            appeal_id: appeal.id,
            reviewed_at: formatBeijingTime(nowIso),
            decision_note: cleanNote || '经人工核实，申诉通过，账号已恢复正常使用。',
            login_url: 'https://gpaway.cn/'
          }
        }).catch(() => {});

        await sendAutomatedEmail(env, {
          eventKey: `account_restored:${appeal.suspension_id}`,
          eventType: 'account_restored',
          to: appeal.email,
          replyTo: 'support@gpaway.cn',
          variables: {
            email: appeal.email,
            restored_at: formatBeijingTime(nowIso),
            login_url: 'https://gpaway.cn/'
          }
        }).catch(() => {});

        return response.json({ ok: true, status: 'approved' });
      }



      await sendAutomatedEmail(env, {
        eventKey: `appeal_rejected:${appeal.id}`,
        eventType: 'appeal_rejected',
        to: appeal.email,
        replyTo: 'support@gpaway.cn',
        variables: {
          email: appeal.email,
          appeal_id: appeal.id,
          reviewed_at: formatBeijingTime(nowIso),
          decision_reason: cleanNote,
          export_url: 'https://privacy.gpaway.cn/portal/export',
          delete_url: 'https://privacy.gpaway.cn/portal/delete'
        }
      }).catch(() => {});

      return response.json({ ok: true, status: 'rejected' });
    }

    if (request.method === 'POST' && action === 'delete-appeal-record') {
      const { appealId } = request.body || {};
      if (typeof appealId !== 'string' || !UUID_RE.test(appealId)) {
        return response.status(400).json({ error: '无效的申诉记录编号。' });
      }
      const lookup = await supabaseRest(env, `/rest/v1/gpaway_appeals?id=eq.${encodeURIComponent(appealId)}&limit=1`);
      const appeal = lookup.ok ? (await lookup.json())?.[0] : null;
      if (!appeal) return response.status(404).json({ error: '该申诉记录不存在或已被删除。' });
      if (appeal.handled_status !== 'processed') {
        return response.status(409).json({ error: '仅已审批完成的申诉记录允许手动删除。' });
      }
      const delRes = await supabaseRest(env, `/rest/v1/gpaway_appeals?id=eq.${encodeURIComponent(appealId)}`, {
        method: 'DELETE'
      });
      if (!delRes.ok) throw new Error('Delete appeal record failed');
      return response.json({ ok: true });
    }

    if (request.method === 'POST' && action === 'delete-export-record') {
      const { exportId } = request.body || {};
      if (typeof exportId !== 'string' || !UUID_RE.test(exportId)) {
        return response.status(400).json({ error: '无效的导出记录编号。' });
      }
      const lookup = await supabaseRest(env, `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportId)}&limit=1`);
      const exp = lookup.ok ? (await lookup.json())?.[0] : null;
      if (!exp) return response.status(404).json({ error: '该导出记录不存在或已被删除。' });
      if (exp.handled_status !== 'processed') {
        return response.status(409).json({ error: '仅已处理的导出记录允许手动删除。' });
      }
      const delRes = await supabaseRest(env, `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportId)}`, {
        method: 'DELETE'
      });
      if (!delRes.ok) throw new Error('Delete export record failed');
      return response.json({ ok: true });
    }

    if (request.method === 'POST' && action === 'handle-export') {
      const { exportId, decision } = request.body || {};
      if (typeof exportId !== 'string' || !UUID_RE.test(exportId)) {
        return response.status(400).json({ error: '无效的导出请求编号。' });
      }
      if (!['approve', 'reject'].includes(decision)) {
        return response.status(400).json({ error: '无效的审核操作。' });
      }
      const nowIso = new Date().toISOString();

      const filter = decision === 'approve'
        ? `&status=eq.completed&storage_path=not.is.null&expires_at=gt.${encodeURIComponent(nowIso)}`
        : '';
      const patchRes = await supabaseRest(env, `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportId)}&handled_status=eq.unprocessed${filter}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: {
          handled_status: 'processed',
          handled_by: session.username,
          handled_at: nowIso,
          handled_note: decision === 'approve' ? 'approved' : 'rejected'
        }
      });
      if (!patchRes.ok) throw new Error('Export update failed');
      const [item] = await patchRes.json();
      if (!item) return response.status(409).json({ error: '导出记录不存在、尚未生成完成或已过期。' });

      if (decision === 'approve') {
        await sendAutomatedEmail(env, {
          eventKey: `export_completed:${item.id}`,
          eventType: 'export_completed',
          to: item.email,
          variables: {
            email: item.email,
            export_id: item.id,
            completed_at: formatBeijingTime(item.completed_at),
            expires_at: formatBeijingTime(item.expires_at),
            download_url: 'https://privacy.gpaway.cn/portal/history',
            export_url: 'https://privacy.gpaway.cn/portal/export'
          }
        }).catch(() => {});
      }
      return response.json({ ok: true, decision });
    }

    return response.status(400).json({ error: '不支持的操作类型。' });
  } catch {
    return response.status(503).json({ error: '管理员服务暂不可用，请稍后重试。' });
  }
};
