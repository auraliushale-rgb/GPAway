/**
 * 管理员身份认证与防暴力破解模块
 * 仅保留动态验证器（TOTP）绑定授权码、HttpOnly 会话管理与失败锁定逻辑；
 * 历史密码哈希与密码校验逻辑已彻底废弃清理。
 */
const { createHash, createHmac, randomBytes, randomInt } = require('node:crypto');
const { parseCookies, supabaseRest } = require('./supabase');

const ADMIN_APPROVER_EMAIL = process.env.GPAWAY_ADMIN_APPROVER_EMAIL?.trim();
if (!ADMIN_APPROVER_EMAIL) throw new Error('GPAWAY_ADMIN_APPROVER_EMAIL is required');
const SESSION_COOKIE = 'gpaway_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 365;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

/**
 * 计算字符串的 SHA-256 十六进制摘要，用于安全存储会话令牌哈希。
 * @param {string} value 原始字符串
 * @returns {string} 十六进制摘要
 */
function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * 使用服务端密钥对管理员绑定授权邮箱验证码生成 HMAC-SHA256 摘要。
 * @param {string} code 6 位数字验证码
 * @returns {string} HMAC 十六进制摘要
 */
function hmacSetupCode(code) {
  const secret = process.env.GPAWAY_ADMIN_SESSION_SECRET || process.env.GPAWAY_SUSPENDED_CODE_SECRET;
  if (!secret) throw new Error('Missing admin secret');
  return createHmac('sha256', secret).update(`admin-setup:${ADMIN_APPROVER_EMAIL}:${code}`).digest('hex');
}

/**
 * 使用密码学安全随机数生成器生成 6 位数字验证码。
 * @returns {string} 6 位数字字符串
 */
function generateNumericCode() {
  return String(randomInt(1000000)).padStart(6, '0');
}

/**
 * 下发管理员持久化 HttpOnly + Secure + SameSite=Strict 会话 Cookie（除非主动退出登录否则保持登录）。
 * @param {object} response HTTP 响应对象
 * @param {string} token 会话令牌原文
 */
function setAdminSessionCookie(response, token) {
  const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}`;
  response.setHeader('Set-Cookie', cookie);
}

/**
 * 清除浏览器中的管理员会话 Cookie（登出时调用）。
 * @param {object} response HTTP 响应对象
 */
function clearAdminSessionCookie(response) {
  response.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

/**
 * 创建新的管理员数据库持久会话（有效期 365 天，主动登出即刻销毁），数据库仅存令牌 SHA-256 哈希。
 * @param {object} env Supabase 环境配置
 * @param {{id: string, username: string}} admin 管理员记录
 * @returns {Promise<string>} 返回给 Cookie 的原始随机令牌
 */
async function createAdminSession(env, admin) {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const res = await supabaseRest(env, '/rest/v1/gpaway_admin_sessions', {
    method: 'POST',
    body: {
      token_hash: tokenHash,
      admin_id: admin.id,
      username: admin.username,
      expires_at: expiresAt
    }
  });
  if (!res.ok) throw new Error('Failed to create admin session');
  return rawToken;
}

/**
 * 校验请求 Cookie 中的管理员会话令牌，若已过期则自动清理数据库记录。
 * @param {object} env Supabase 环境配置
 * @param {object} request HTTP 请求对象
 * @returns {Promise<object|null>} 有效会话对象或 null
 */
async function getAdminSession(env, request) {
  const cookies = parseCookies(request.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = sha256Hex(rawToken);
  const res = await supabaseRest(
    env,
    `/rest/v1/gpaway_admin_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}&limit=1`
  );
  if (!res.ok) return null;
  const rows = await res.json();
  const session = rows?.[0];
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await supabaseRest(env, `/rest/v1/gpaway_admin_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}`, {
      method: 'DELETE'
    }).catch(() => {});
    return null;
  }
  return { ...session, tokenHash };
}

/**
 * 检查指定 IP 或账户键当前是否处于暴力破解锁定状态。
 * @param {object} env Supabase 环境配置
 * @param {string} key 限流键（如 totp:IP 或 setup-verify:IP）
 * @returns {Promise<{blocked: boolean, minutes?: number, row?: object}>}
 */
async function checkBruteForce(env, key) {
  const res = await supabaseRest(
    env,
    `/rest/v1/gpaway_admin_login_attempts?key=eq.${encodeURIComponent(key)}&limit=1`
  );
  if (!res.ok) return { blocked: false };
  const rows = await res.json();
  const row = rows?.[0];
  if (!row) return { blocked: false };
  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    const minutes = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60000);
    return { blocked: true, minutes };
  }
  return { blocked: false, row };
}

/**
 * 记录一次验证失败次数，15 分钟内连续失败达 5 次则触发 15 分钟锁定。
 * @param {object} env Supabase 环境配置
 * @param {string} key 限流键
 * @param {object|undefined} existingRow 已有计数记录
 * @returns {Promise<{attempts: number, lockedUntil: string|null}>}
 */
async function recordFailedLogin(env, key, existingRow) {
  const now = Date.now();
  const withinWindow = existingRow && (now - new Date(existingRow.window_start).getTime()) < LOCKOUT_MS;
  const attempts = withinWindow ? (existingRow.attempts || 0) + 1 : 1;
  const windowStart = withinWindow ? existingRow.window_start : new Date(now).toISOString();
  const lockedUntil = attempts >= MAX_LOGIN_ATTEMPTS ? new Date(now + LOCKOUT_MS).toISOString() : null;
  await supabaseRest(env, '/rest/v1/gpaway_admin_login_attempts', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: { key, attempts, window_start: windowStart, locked_until: lockedUntil }
  }).catch(() => {});
  return { attempts, lockedUntil };
}

/**
 * 验证成功后清空对应限流键的失败计数记录。
 * @param {object} env Supabase 环境配置
 * @param {string} key 限流键
 */
async function clearFailedLogin(env, key) {
  await supabaseRest(env, `/rest/v1/gpaway_admin_login_attempts?key=eq.${encodeURIComponent(key)}`, {
    method: 'DELETE'
  }).catch(() => {});
}

module.exports = {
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
};
