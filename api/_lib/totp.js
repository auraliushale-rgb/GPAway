/**
 * RFC 6238 动态口令（TOTP）生成、校验与密钥加密存储模块
 * 采用 AES-256-GCM 加密 TOTP 种子密钥，并支持防重放时间步长校验。
 */
const { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } = require('node:crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * 将二进制 Buffer 编码为 RFC 4648 Base32 字符串（用于 TOTP 密钥展示与二维码）。
 * @param {Buffer} buffer 原始随机字节
 * @returns {string} Base32 编码字符串
 */
function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

/**
 * 将 Base32 密钥字符串解码为二进制 Buffer。
 * @param {string} str Base32 字符串
 * @returns {Buffer} 解码后的字节缓冲区
 */
function base32Decode(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * 生成 160 位（20 字节）密码学安全的 TOTP Base32 种子密钥。
 * @returns {string} 32 位 Base32 密钥
 */
function generateTotpSecret() {
  return base32Encode(randomBytes(20));
}

/**
 * 从服务端环境变量派生 256 位 AES-GCM 对称加密密钥。
 * @returns {Buffer} 32 字节加密密钥
 */
function getEncryptionKey() {
  const raw =
    process.env.GPAWAY_ADMIN_SESSION_SECRET ||
    process.env.GPAWAY_SUSPENDED_CODE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.GPAWAY_SUPABASE_SERVICE_ROLE_KEY ||
    '';
  if (!raw) throw new Error('Missing encryption secret');
  return createHash('sha256').update('gpaway-totp-v1:' + raw).digest();
}

/**
 * 使用 AES-256-GCM 加密明文 Base32 TOTP 密钥以便安全落库。
 * @param {string} plainBase32 明文 Base32 密钥
 * @returns {string} 格式为 enc1$<iv>$<tag>$<cipher> 的密文串
 */
function encryptTotpSecret(plainBase32) {
  const key = require('./keys')('TOTP_SEED');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  const enc = Buffer.concat([cipher.update(String(plainBase32), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc2$${iv.toString('base64url')}$${tag.toString('base64url')}$${enc.toString('base64url')}`;
}

/**
 * 解密数据库中存储的 AES-256-GCM TOTP 密钥密文。
 * @param {string} stored 数据库密文串
 * @returns {string|null} 解密后的 Base32 密钥，失败返回 null
 */
function decryptTotpSecret(stored) {
  if (typeof stored !== 'string' || !/^enc[12]\$/.test(stored)) return null;
  const parts = stored.split('$');
  if (parts.length !== 4) return null;
  try {
    const key = parts[0]==='enc1' ? getEncryptionKey() : require('./keys')('TOTP_SEED');
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const enc = Buffer.from(parts[3], 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/**
 * 按 RFC 4226 计算指定时间计数器对应的 6 位 HOTP 一次性密码。
 * @param {Buffer} secretBuf 解码后的密钥字节
 * @param {number} counter 30 秒时间步长计数器
 * @returns {string} 6 位数字验证码
 */
function computeHotp(secretBuf, counter) {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', secretBuf).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

/**
 * 校验用户输入的 6 位动态验证码（允许 ±1 个时间窗口容错，并防重放同一时间步）。
 * @param {string} secretBase32 明文 Base32 密钥
 * @param {string} rawCode 用户输入的 6 位验证码
 * @param {number|null} lastStep 上次成功验证的时间步（用于防重放）
 * @param {number} window 允许的前后时间偏移窗口数（默认 1，即 ±30 秒）
 * @returns {{valid: boolean, step?: number}} 校验结果与命中的时间步
 */
function verifyTotpCode(secretBase32, rawCode, lastStep = null, window = 1) {
  const cleanCode = String(rawCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return { valid: false };
  const secretBuf = base32Decode(secretBase32);
  if (!secretBuf.length) return { valid: false };

  const currentStep = Math.floor(Date.now() / 30_000);
  const codeBuf = Buffer.from(cleanCode, 'utf8');
  const minAllowedStep = lastStep !== null && lastStep !== undefined ? Number(lastStep) : -1;

  for (let delta = -window; delta <= window; delta++) {
    const step = currentStep + delta;
    if (step < 0 || step <= minAllowedStep) continue;
    const expected = computeHotp(secretBuf, step);
    const expBuf = Buffer.from(expected, 'utf8');
    if (codeBuf.length === expBuf.length && timingSafeEqual(codeBuf, expBuf)) {
      return { valid: true, step };
    }
  }
  return { valid: false };
}

/**
 * 构造符合主流验证器（Google Authenticator / Microsoft Authenticator / Okta Verify 等）标准的 otpauth URI。
 * @param {{issuer?: string, account?: string, secret: string}} params 发行方、账号名与 Base32 密钥
 * @returns {string} otpauth://totp/... URI
 */
function buildOtpAuthUri({ issuer = 'GPAway Admin', account, secret }) {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account || 'Admin')}`;
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

module.exports = {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri
};
