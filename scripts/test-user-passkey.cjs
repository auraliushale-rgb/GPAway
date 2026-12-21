const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash, generateKeyPairSync, sign } = require('node:crypto');

process.env.GPAWAY_KEY_ROOT = 'test-user-passkey-key-root-0123456789';

const {
  verifyUserRegistrationResponse,
  verifyUserAuthenticationResponse,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  hashUserRecoveryCode,
  issueAuthProofToken,
  verifyAuthProofToken
} = require('../api/_lib/user-passkey');

function cborEncode(val) {
  if (val instanceof Map) {
    const parts = [Buffer.from([0xa0 + val.size])];
    for (const [k, v] of val.entries()) {
      parts.push(cborEncode(k), cborEncode(v));
    }
    return Buffer.concat(parts);
  }
  if (Buffer.isBuffer(val)) {
    const len = val.length;
    if (len < 24) return Buffer.concat([Buffer.from([0x40 + len]), val]);
    if (len < 256) return Buffer.concat([Buffer.from([0x58, len]), val]);
    const h = Buffer.alloc(3);
    h[0] = 0x59;
    h.writeUInt16BE(len, 1);
    return Buffer.concat([h, val]);
  }
  if (typeof val === 'string') {
    const b = Buffer.from(val, 'utf8');
    if (b.length < 24) return Buffer.concat([Buffer.from([0x60 + b.length]), b]);
    return Buffer.concat([Buffer.from([0x78, b.length]), b]);
  }
  if (typeof val === 'number') {
    if (val >= 0 && val < 24) return Buffer.from([val]);
    if (val >= 24 && val < 256) return Buffer.from([0x18, val]);
    if (val < 0 && val >= -24) return Buffer.from([0x20 + (-1 - val)]);
    if (val < 0 && val >= -256) return Buffer.from([0x38, -1 - val]);
  }
  throw new Error('Unsupported test CBOR value: ' + typeof val);
}

test('user-passkey verifies ES256 registration and authentication across gpaway.cn origins', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' });
  const x = Buffer.from(jwk.x, 'base64url');
  const y = Buffer.from(jwk.y, 'base64url');
  const coseKey = new Map([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, x],
    [-3, y]
  ]);
  const coseBuf = cborEncode(coseKey);
  const credId = Buffer.from('user-passkey-cred-id-01');
  const rpId = 'gpaway.cn';
  const rpIdHash = createHash('sha256').update(rpId).digest();
  const flags = Buffer.from([0x45]); // UP | UV | AT
  const signCount = Buffer.alloc(4);
  const aaguid = Buffer.alloc(16);
  const credLen = Buffer.alloc(2);
  credLen.writeUInt16BE(credId.length, 0);
  const authData = Buffer.concat([rpIdHash, flags, signCount, aaguid, credLen, credId, coseBuf]);
  const attObj = cborEncode(new Map([
    ['fmt', 'none'],
    ['attStmt', new Map()],
    ['authData', authData]
  ]));
  const challenge = Buffer.from('challenge-reg-01').toString('base64url');
  const allowedOrigins = new Set(['https://gpaway.cn', 'https://privacy.gpaway.cn']);
  const clientData = Buffer.from(JSON.stringify({
    type: 'webauthn.create',
    challenge,
    origin: 'https://gpaway.cn',
    crossOrigin: false
  })).toString('base64url');

  const reg = verifyUserRegistrationResponse({
    credential: {
      id: credId.toString('base64url'),
      rawId: credId.toString('base64url'),
      response: {
        clientDataJSON: clientData,
        attestationObject: attObj.toString('base64url'),
        transports: ['internal', 'hybrid']
      }
    },
    expectedChallenge: challenge,
    rpId,
    allowedOrigins
  });
  assert.equal(reg.credentialId, credId.toString('base64url'));
  assert.equal(reg.algorithm, -7);

  // Synced passkey authentication with signCount 0 === 0 on privacy.gpaway.cn
  const getChallenge = Buffer.from('challenge-get-01').toString('base64url');
  const getClientDataBuf = Buffer.from(JSON.stringify({
    type: 'webauthn.get',
    challenge: getChallenge,
    origin: 'https://privacy.gpaway.cn',
    crossOrigin: false
  }));
  const getAuthData = Buffer.concat([rpIdHash, Buffer.from([0x05]), Buffer.alloc(4)]);
  const sig = sign('sha256', Buffer.concat([getAuthData, createHash('sha256').update(getClientDataBuf).digest()]), privateKey);

  const authRes = verifyUserAuthenticationResponse({
    credential: {
      id: reg.credentialId,
      rawId: reg.credentialId,
      response: {
        clientDataJSON: getClientDataBuf.toString('base64url'),
        authenticatorData: getAuthData.toString('base64url'),
        signature: sig.toString('base64url')
      }
    },
    expectedChallenge: getChallenge,
    storedKey: {
      credential_id: reg.credentialId,
      public_key_spki: reg.publicKeySpki,
      algorithm: reg.algorithm,
      sign_count: 0
    },
    rpId,
    allowedOrigins
  });
  assert.equal(authRes.signCount, 0);

  // Rollback rejected when storedCount > 0
  assert.throws(() => verifyUserAuthenticationResponse({
    credential: {
      id: reg.credentialId,
      rawId: reg.credentialId,
      response: {
        clientDataJSON: getClientDataBuf.toString('base64url'),
        authenticatorData: getAuthData.toString('base64url'),
        signature: sig.toString('base64url')
      }
    },
    expectedChallenge: getChallenge,
    storedKey: {
      credential_id: reg.credentialId,
      public_key_spki: reg.publicKeySpki,
      algorithm: reg.algorithm,
      sign_count: 5
    },
    rpId,
    allowedOrigins
  }), /rollback/i);
});

test('recovery codes and auth proof tokens validate strictly', () => {
  const codes = generateRecoveryCodes(8);
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  const h1 = hashUserRecoveryCode('user-1', codes[0]);
  const h2 = hashUserRecoveryCode('user-1', normalizeRecoveryCode(codes[0]).toLowerCase());
  assert.equal(h1, h2);
  assert.notEqual(h1, hashUserRecoveryCode('user-2', codes[0]));

  const token = issueAuthProofToken('user-abc');
  assert.equal(verifyAuthProofToken(token, 'user-abc'), true);
  assert.equal(verifyAuthProofToken(token, 'user-xyz'), false);
  assert.equal(verifyAuthProofToken(token + '0', 'user-abc'), false);
});

test('modal lag fixes, email fallback lock, and required security UI strings are in place', () => {
  const styles = fs.readFileSync('assets/styles.css', 'utf8');
  assert.ok(!styles.includes('#app-shell:has(dialog:modal:not(.lg-dialog)) > :is(.masthead, main, .mobile-dock)'));
  assert.ok(styles.includes('.auth-passkey-sketch'));
  assert.ok(styles.includes('contain: layout paint style;'));

  const overrides = fs.readFileSync('assets/compliance-overrides.css', 'utf8');
  assert.ok(!overrides.includes('body:has(#agreement-dialog:modal) #app-shell'));
  assert.ok(!overrides.includes('backdrop-filter: blur(8px);'));
  assert.ok(overrides.includes('.gp-recovery-grid'));

  const lga = fs.readFileSync('assets/liquid-glass-auth.js', 'utf8');
  assert.ok(!lga.includes('dialog[open]:not(.lg-dialog), .mobile-dock'));
  assert.ok(lga.includes("if (provider === 'passkey')"));

  const siteI18n = fs.readFileSync('assets/site-i18n.js', 'utf8');
  assert.ok(!siteI18n.includes("t.querySelector?.('header.auth-topbar, header.terms-topbar')"));
  assert.ok(siteI18n.includes('Sign in with Passkey'));

  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert.equal((indexHtml.match(/data-auth-provider="passkey"/g) || []).length, 2);
  assert.ok(indexHtml.includes('auth-passkey-sketch'));
  assert.ok(indexHtml.includes('使用通行密钥登录'));

  const subpageAuth = fs.readFileSync('assets/subpage-auth.js', 'utf8');
  assert.ok(subpageAuth.includes('sub-passkey-login'));
  assert.ok(subpageAuth.includes('auth-passkey-sketch'));
  assert.ok(subpageAuth.includes('support@gpaway.cn'));

  const userTotpApi = fs.readFileSync('api/user-totp.js', 'utf8');
  assert.ok(userTotpApi.includes('LOGIN_FALLBACK_BLOCKED_MSG'));
  assert.ok(userTotpApi.includes('resetRequired: true'));
  assert.ok(userTotpApi.includes('recovery-reset-passkey-verify'));
  assert.ok(userTotpApi.includes('recovery-reset-totp-confirm'));
  assert.ok(!userTotpApi.includes("ALLOWED_PURPOSES = new Set(['bind', 'disable', 'login_fallback'])"));

  const userTotpUi = fs.readFileSync('assets/user-totp.js', 'utf8');
  assert.ok(userTotpUi.includes('登录时额外输入动态验证码'));
  assert.ok(userTotpUi.includes('通行密钥是一种更强的保护措施'));
  assert.ok(userTotpUi.includes('设置通行密钥'));
  assert.ok(userTotpUi.includes('已添加'));
  assert.ok(userTotpUi.includes('support@gpaway.cn'));
  assert.ok(!userTotpUi.includes('gp-totp-list'));
  assert.ok(!userTotpUi.includes('gp-login-use-email'));
  assert.ok(userTotpUi.includes('gp-login-use-recovery'));
});
