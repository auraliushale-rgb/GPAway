const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { createHash, generateKeyPairSync, randomBytes, sign } = require('node:crypto')
const {
  RP_ID,
  ORIGIN,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  hashRecoveryCode
} = require('../api/_lib/admin-passkey')

// 编码CBOR头部。
function cborHeader(major, len) {
  const m = major << 5
  if (len < 24) return Buffer.from([m | len])
  if (len <= 0xff) return Buffer.from([m | 24, len])
  if (len <= 0xffff) {
    const b = Buffer.alloc(3)
    b[0] = m | 25
    b.writeUInt16BE(len, 1)
    return b
  }
  const b = Buffer.alloc(5)
  b[0] = m | 26
  b.writeUInt32BE(len, 1)
  return b
}

// 编码CBOR测试数据。
function encodeCbor(val) {
  if (Buffer.isBuffer(val)) return Buffer.concat([cborHeader(2, val.length), val])
  if (typeof val === 'string') {
    const b = Buffer.from(val, 'utf8')
    return Buffer.concat([cborHeader(3, b.length), b])
  }
  if (typeof val === 'number') {
    return val >= 0 ? cborHeader(0, val) : cborHeader(1, -1 - val)
  }
  if (val instanceof Map) {
    const parts = [cborHeader(5, val.size)]
    for (const [k, v] of val.entries()) {
      parts.push(encodeCbor(k), encodeCbor(v))
    }
    return Buffer.concat(parts)
  }
  throw new Error('Unsupported test CBOR type: ' + typeof val)
}

// 构造认证器数据。
function buildAuthData({ rpId = RP_ID, flags = 0x45, signCount = 0, credId, coseMap }) {
  const rpIdHash = createHash('sha256').update(rpId).digest()
  const flagByte = Buffer.from([flags])
  const countBuf = Buffer.alloc(4)
  countBuf.writeUInt32BE(signCount, 0)
  if (!credId) return Buffer.concat([rpIdHash, flagByte, countBuf])
  const aaguid = Buffer.alloc(16, 0)
  const credLen = Buffer.alloc(2)
  credLen.writeUInt16BE(credId.length, 0)
  return Buffer.concat([rpIdHash, flagByte, countBuf, aaguid, credLen, credId, encodeCbor(coseMap)])
}

// 构造客户端验证数据。
function buildClientData(type, challenge, origin = ORIGIN) {
  return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }), 'utf8')
}

test('WebAuthn ES256 and RS256 registration and authentication verification', () => {
  const challenge = randomBytes(32).toString('base64url')

  // 1. ES256 (P-256)
  {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    const jwk = publicKey.export({ format: 'jwk' })
    const credId = randomBytes(16)
    const cose = new Map([
      [1, 2], [3, -7], [-1, 1],
      [-2, Buffer.from(jwk.x, 'base64url')],
      [-3, Buffer.from(jwk.y, 'base64url')]
    ])
    const authData = buildAuthData({ flags: 0x45, signCount: 0, credId, coseMap: cose })
    const attObj = encodeCbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))
    const regCred = {
      id: credId.toString('base64url'),
      rawId: credId.toString('base64url'),
      response: {
        clientDataJSON: buildClientData('webauthn.create', challenge).toString('base64url'),
        attestationObject: attObj.toString('base64url'),
        transports: ['internal', 'hybrid']
      }
    }
    const stored = verifyRegistrationResponse({ credential: regCred, expectedChallenge: challenge })
    assert.equal(stored.algorithm, -7)
    assert.equal(stored.credentialId, credId.toString('base64url'))
    assert.deepEqual(stored.transports, ['internal', 'hybrid'])

    // Reject wrong origin on registration
    assert.throws(() => verifyRegistrationResponse({
      credential: { ...regCred, response: { ...regCred.response, clientDataJSON: buildClientData('webauthn.create', challenge, 'https://evil.example').toString('base64url') } },
      expectedChallenge: challenge
    }), /Origin mismatch/)

    // Reject UV=0 on registration
    const noUvAuthData = buildAuthData({ flags: 0x41, signCount: 0, credId, coseMap: cose })
    const noUvAtt = encodeCbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', noUvAuthData]]))
    assert.throws(() => verifyRegistrationResponse({
      credential: { ...regCred, response: { ...regCred.response, attestationObject: noUvAtt.toString('base64url') } },
      expectedChallenge: challenge
    }), /User verification required/)

    // Authentication (synced passkey: signCount 0 === 0 allowed)
    const authChallenge = randomBytes(32).toString('base64url')
    const clientBuf = buildClientData('webauthn.get', authChallenge)
    const assertionAuthData = buildAuthData({ flags: 0x05, signCount: 0 })
    const sig = sign('sha256', Buffer.concat([assertionAuthData, createHash('sha256').update(clientBuf).digest()]), privateKey)
    const authCred = {
      id: stored.credentialId,
      rawId: stored.credentialId,
      response: {
        clientDataJSON: clientBuf.toString('base64url'),
        authenticatorData: assertionAuthData.toString('base64url'),
        signature: sig.toString('base64url')
      }
    }
    const res = verifyAuthenticationResponse({
      credential: authCred,
      expectedChallenge: authChallenge,
      storedKey: { credential_id: stored.credentialId, public_key_spki: stored.publicKeySpki, algorithm: stored.algorithm, sign_count: 0 }
    })
    assert.equal(res.signCount, 0)

    // Tampered signature rejected
    const badSig = Buffer.from(sig)
    badSig[badSig.length - 1] ^= 0xff
    assert.throws(() => verifyAuthenticationResponse({
      credential: { ...authCred, response: { ...authCred.response, signature: badSig.toString('base64url') } },
      expectedChallenge: authChallenge,
      storedKey: { credential_id: stored.credentialId, public_key_spki: stored.publicKeySpki, algorithm: stored.algorithm, sign_count: 0 }
    }), /Invalid WebAuthn signature/)

    // signCount rollback rejected when counter > 0
    assert.throws(() => verifyAuthenticationResponse({
      credential: authCred,
      expectedChallenge: authChallenge,
      storedKey: { credential_id: stored.credentialId, public_key_spki: stored.publicKeySpki, algorithm: stored.algorithm, sign_count: 5 }
    }), /counter rollback/)
  }

  // 2. RS256 (RSA 2048)
  {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const jwk = publicKey.export({ format: 'jwk' })
    const credId = randomBytes(16)
    const cose = new Map([
      [1, 3], [3, -257],
      [-1, Buffer.from(jwk.n, 'base64url')],
      [-2, Buffer.from(jwk.e, 'base64url')]
    ])
    const authData = buildAuthData({ flags: 0x45, signCount: 1, credId, coseMap: cose })
    const attObj = encodeCbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))
    const stored = verifyRegistrationResponse({
      credential: {
        id: credId.toString('base64url'),
        rawId: credId.toString('base64url'),
        response: {
          clientDataJSON: buildClientData('webauthn.create', challenge).toString('base64url'),
          attestationObject: attObj.toString('base64url')
        }
      },
      expectedChallenge: challenge
    })
    assert.equal(stored.algorithm, -257)

    const authChallenge = randomBytes(32).toString('base64url')
    const clientBuf = buildClientData('webauthn.get', authChallenge)
    const assertionAuthData = buildAuthData({ flags: 0x05, signCount: 2 })
    const sig = sign('sha256', Buffer.concat([assertionAuthData, createHash('sha256').update(clientBuf).digest()]), privateKey)
    const res = verifyAuthenticationResponse({
      credential: {
        id: stored.credentialId,
        rawId: stored.credentialId,
        response: {
          clientDataJSON: clientBuf.toString('base64url'),
          authenticatorData: assertionAuthData.toString('base64url'),
          signature: sig.toString('base64url')
        }
      },
      expectedChallenge: authChallenge,
      storedKey: { credential_id: stored.credentialId, public_key_spki: stored.publicKeySpki, algorithm: stored.algorithm, sign_count: 1 }
    })
    assert.equal(res.signCount, 2)
  }
})

test('Offline recovery codes generate cleanly and hash deterministically', () => {
  const prev = process.env.GPAWAY_ADMIN_RECOVERY_KEY
  process.env.GPAWAY_ADMIN_RECOVERY_KEY = 'unit-test-recovery-secret'
  try {
    const codes = generateRecoveryCodes(8)
    assert.equal(codes.length, 8)
    assert.equal(new Set(codes).size, 8)
    for (const c of codes) {
      assert.match(c, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}(?:-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}){3}$/)
    }
    const h1 = hashRecoveryCode('admin-1', codes[0])
    const h2 = hashRecoveryCode('admin-1', codes[0].toLowerCase().replaceAll('-', ' '))
    assert.equal(h1, h2)
    assert.equal(normalizeRecoveryCode(codes[0]).length, 16)
    assert.notEqual(h1, hashRecoveryCode('admin-2', codes[0]))
    assert.equal(hashRecoveryCode('admin-1', 'short'), '')
  } finally {
    if (prev === undefined) delete process.env.GPAWAY_ADMIN_RECOVERY_KEY
    else process.env.GPAWAY_ADMIN_RECOVERY_KEY = prev
  }
})

test('Build outputs enforce permanent Passkey->TOTP lockdown with zero enrollment entries', () => {
  const adminHtml = fs.readFileSync('admin.html', 'utf8')
  assert.match(adminHtml, /\/assets\/admin-security\.js\?v=[0-9a-f]{12}/)
  assert.ok(adminHtml.includes('is-minimal-auth'))
  assert.ok(adminHtml.includes('id="admin-passkey-view"'))
  assert.ok(adminHtml.includes('id="btn-admin-passkey-login"'))
  assert.ok(adminHtml.includes('使用通行密钥登录'))
  assert.ok(adminHtml.includes('id="admin-passkey-totp-form"'))
  assert.ok(adminHtml.includes('id="passkey-totp-code"'))
  assert.ok(adminHtml.includes('id="admin-recovery-view"'))
  assert.ok(adminHtml.includes('GPAwayAdminSecurityAuth'))
  assert.ok(!adminHtml.includes('security-enroll-dialog'))
  assert.ok(!adminHtml.includes('btn-enroll-add-passkey'))
  assert.ok(!adminHtml.includes('passkey-legacy-fallback-wrap'))
  assert.ok(!adminHtml.includes('旧版登录'))

  const apiAdmin = fs.readFileSync('api/admin.js', 'utf8')
  assert.ok(apiAdmin.includes("['request-setup-code', 'init-totp', 'confirm-totp', 'login-totp'"))
  assert.ok(apiAdmin.includes('passkey-auth-verify'))
  assert.ok(apiAdmin.includes('login-totp-step2'))
  assert.ok(apiAdmin.includes('recovery-complete'))
  assert.ok(!apiAdmin.includes("handleAdminSecurity(request, response, env, {\n        action, clientIp, session,"))

  const apiSec = fs.readFileSync('api/_lib/admin-security.js', 'utf8')
  assert.ok(!apiSec.includes("action === 'passkey-register-options'"))
  assert.ok(!apiSec.includes("action === 'passkey-register-verify'"))
  assert.ok(!apiSec.includes("action === 'reset-totp-init'"))
  assert.ok(apiSec.includes('revokeOldPasskeys: true'))
  assert.ok(apiSec.includes("authMode: 'locked'"))
  assert.ok(apiSec.includes('gpaway_admin_recovery_codes'))
})
