const { createHmac, timingSafeEqual } = require('node:crypto');
const { parseCookies, supabaseRest } = require('./supabase');

const cookieName = '__Host-gpaway-privacy';

// 计算验证签名。
function signature(auth, expires) {
  const token = auth.bearer.slice(7);
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  return createHmac('sha256', require('./keys')('PRIVACY_PROOF'))
    .update(JSON.stringify(['privacy-totp', auth.user.id, claims.session_id || token, expires]))
    .digest('hex');
}

// 检查隐私门户凭证。
function hasPrivacyProof(request, auth) {
  const value = parseCookies(request.headers.cookie)[cookieName] || '';
  if (!/^\d+\.[a-f0-9]{64}$/.test(value)) return false;
  const [expires, digest] = value.split('.');
  if (Number(expires) <= Date.now() || Number(expires)>Date.now()+600000) return false;
  try { return timingSafeEqual(Buffer.from(digest, 'hex'), Buffer.from(signature(auth, expires), 'hex')); }
  catch { return false; }
}

// 写入隐私验证凭证。
function setPrivacyProof(request, response, auth) {
  const expires = String(Date.now() + 10 * 60_000);
  response.setHeader('Set-Cookie', `${cookieName}=${expires}.${signature(auth, expires)}; Path=/; HttpOnly; Secure; SameSite=Strict`);
}

// 判断是否需要额外验证。
async function privacyVerificationRequired(request, auth) {
  if (hasPrivacyProof(request, auth)) return false;
  const result = await supabaseRest(auth.env,
    '/rest/v1/gpaway_user_totp?select=enabled&user_id=eq.' + encodeURIComponent(auth.user.id) + '&limit=1');
  if (!result.ok) throw new Error('Unable to check dynamic verification');
  const rows = await result.json();
  if (!Array.isArray(rows) || (rows.length && typeof rows[0]?.enabled !== 'boolean')) throw Error('Invalid verification status');
  return rows[0]?.enabled === true;
}

module.exports = { setPrivacyProof, privacyVerificationRequired };
