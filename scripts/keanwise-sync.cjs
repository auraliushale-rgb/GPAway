const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const pluginDir = path.join(root, 'assets', 'plugin');
const files = ['content-gpaway.js', 'content-keanwise.js', 'manifest.json', 'popup.html', 'popup.js'];

JSON.parse(fs.readFileSync(path.join(pluginDir, 'manifest.json'), 'utf8'));

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(fileNames) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const name of fileNames) {
    const raw = fs.readFileSync(path.join(pluginDir, name));
    const comp = zlib.deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0, 6);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x588e, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x588e, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(fileNames.length, 8);
  eocd.writeUInt16LE(fileNames.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, cd, eocd]);
}

function pbVarint(n) {
  const out = [];
  let v = n >>> 0;
  while (v >= 0x80) { out.push((v & 0x7f) | 0x80); v >>>= 7; }
  out.push(v);
  return Buffer.from(out);
}
function pbBytes(fieldNum, buf) {
  return Buffer.concat([pbVarint((fieldNum << 3) | 2), pbVarint(buf.length), buf]);
}

function buildCrx3(zipBuf) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const crxId = crypto.createHash('sha256').update(publicKey).digest().subarray(0, 16);
  const signedData = pbBytes(1, crxId);
  const prefix = Buffer.from('CRX3 SignedData\x00', 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32LE(signedData.length, 0);

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(prefix);
  signer.update(lenBuf);
  signer.update(signedData);
  signer.update(zipBuf);
  const sig = signer.sign(privateKey);

  const proof = Buffer.concat([pbBytes(1, publicKey), pbBytes(2, sig)]);
  const header = Buffer.concat([pbBytes(2, proof), pbBytes(10000, signedData)]);

  const magic = Buffer.from('Cr24', 'ascii');
  const ver = Buffer.alloc(4); ver.writeUInt32LE(3, 0);
  const hlen = Buffer.alloc(4); hlen.writeUInt32LE(header.length, 0);
  return Buffer.concat([magic, ver, hlen, header, zipBuf]);
}

const zipBuf = buildZip(files);
const crxBuf = buildCrx3(zipBuf);
const xpiB64 = zipBuf.toString('base64');
const crxB64 = crxBuf.toString('base64');

function replaceIfPresent(str, target, rep) {
  return str.includes(target) ? str.replace(target, rep) : str;
}

// 1. Patch assets/liquid-glass-auth.js
const lgaPath = path.join(root, 'assets', 'liquid-glass-auth.js');
let lga = fs.readFileSync(lgaPath, 'utf8');
const nl = lga.includes('\r\n') ? '\r\n' : '\n';

lga = lga.replace(/const PLUGIN_CRX_B64 = '[^']+';/, `const PLUGIN_CRX_B64 = '${crxB64}';`);
lga = lga.replace(/const PLUGIN_XPI_B64 = '[^']+';/, `const PLUGIN_XPI_B64 = '${xpiB64}';`);

lga = replaceIfPresent(
  lga,
  `    let kwParsedMatches = [];${nl}    let kwParsedCohort = null;${nl}    let kwDialogMode = 'US';`,
  `    let kwParsedMatches = [];${nl}    let kwParsedCohort = null;${nl}    let kwParsedCurrentTerm = null;${nl}    let kwDialogMode = 'US';`
);
lga = replaceIfPresent(
  lga,
  `      let currentTerm = '';${nl}      const rawItems = [];${nl}      for (let i = 1; i < lines.length; i++) {${nl}        const line = lines[i];${nl}        const cm = line.match(/^COHORT:\\s*(20\\d{2})$/i);${nl}        if (cm) { cohort = parseInt(cm[1], 10); continue; }${nl}        const tm = line.match(/^TERM:\\s*(.+)$/i);${nl}        if (tm) { currentTerm = tm[1].trim(); continue; }${nl}        const parts = line.split('|').map(s => s.trim());${nl}        if (!parts[0]) continue;${nl}        const code = parts[0].toUpperCase().replace(/\\s+/g, ' ');${nl}        const grade = (parts[1] && parts[1] !== '-') ? parts[1].toUpperCase() : '';${nl}        rawItems.push({ code, grade, term: currentTerm });${nl}      }`,
  `      let currentTerm = '';${nl}      let detectedCurrentTerm = '';${nl}      const rawItems = [];${nl}      for (let i = 1; i < lines.length; i++) {${nl}        const line = lines[i];${nl}        const cm = line.match(/^COHORT:\\s*(20\\d{2})$/i);${nl}        if (cm) { cohort = parseInt(cm[1], 10); continue; }${nl}        const ctm = line.match(/^CURRENT_TERM:\\s*(.+)$/i);${nl}        if (ctm) { detectedCurrentTerm = ctm[1].trim(); continue; }${nl}        const tm = line.match(/^TERM:\\s*(.+)$/i);${nl}        if (tm) { currentTerm = tm[1].trim(); continue; }${nl}        const parts = line.split('|').map(s => s.trim());${nl}        if (!parts[0]) continue;${nl}        const code = parts[0].toUpperCase().replace(/\\s+/g, ' ');${nl}        const grade = (parts[1] && parts[1] !== '-') ? parts[1].toUpperCase() : '';${nl}        const state = parts[2] ? parts[2].toUpperCase() : (grade ? 'COMPLETED' : '');${nl}        rawItems.push({ code, grade, term: currentTerm, state });${nl}      }`
);
lga = replaceIfPresent(
  lga,
  `      return { valid: true, empty: false, mode: 'US', cohort, matched, skipped };`,
  `      return { valid: true, empty: false, mode: 'US', cohort, currentTerm: detectedCurrentTerm || null, matched, skipped };`
);
lga = replaceIfPresent(
  lga,
  `      const { valid, empty, mode, cohort, matched, skipped } = parseSyncPluginText(rawText);${nl}      kwParsedMatches = matched;${nl}      kwParsedCohort = cohort;`,
  `      const { valid, empty, mode, cohort, currentTerm: parsedCurTerm, matched, skipped } = parseSyncPluginText(rawText);${nl}      kwParsedMatches = matched;${nl}      kwParsedCohort = cohort;${nl}      kwParsedCurrentTerm = parsedCurTerm || null;`
);
lga = replaceIfPresent(
  lga,
  `        const gradeTag = c.grade ? ('最终成绩 ' + c.grade) : '在修（暂无最终成绩）';`,
  `        const gradeTag = c.grade ? ('最终成绩 ' + c.grade) : (c.state === 'REGISTERED_NOT_STARTED' ? '已注册（未开课）' : '在读（当前学期）');`
);
lga = replaceIfPresent(
  lga,
  `      const imported = window.__gpawaySyncKeanwise?.(selected, kwParsedCohort) || 0;`,
  `      const imported = window.__gpawaySyncKeanwise?.(selected, kwParsedCohort, kwParsedCurrentTerm) || 0;`
);
fs.writeFileSync(lgaPath, lga, 'utf8');

// 2. Patch assets/core-app.js
const corePath = path.join(root, 'assets', 'core-app.js');
let core = fs.readFileSync(corePath, 'utf8');
const cnl = core.includes('\r\n') ? '\r\n' : '\n';

core = replaceIfPresent(
  core,
  `  window.__gpawaySyncKeanwise = (items, cohortYear = null) => {`,
  `  window.__gpawaySyncKeanwise = (items, cohortYear = null, detectedCurrentTerm = null) => {`
);
core = replaceIfPresent(
  core,
  `      } else {${cnl}        rec.status = 1${cnl}      }`,
  `      } else {${cnl}        rec.status = item.state === 'REGISTERED_NOT_STARTED' ? 3 : 1${cnl}      }`
);
core = replaceIfPresent(
  core,
  `        if (!hasFinal && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`,
  `        if (!hasFinal && item.state !== 'REGISTERED_NOT_STARTED' && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`
);
core = replaceIfPresent(
  core,
  `    if (latestTermKey) {${cnl}      if (!data.currentTerm && latestInProgressKey) data.currentTerm = latestInProgressKey${cnl}      else if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`,
  `    let explicitCurrentKey = null${cnl}    if (detectedCurrentTerm && typeof data.enrollmentYear === 'number') {${cnl}      const cpt = parseKeanwiseTerm(detectedCurrentTerm)${cnl}      if (cpt) explicitCurrentKey = Math.max(0, Math.min(3, cpt.acadYear - data.enrollmentYear)) + '-' + cpt.season${cnl}    }${cnl}    if (explicitCurrentKey) {${cnl}      data.currentTerm = explicitCurrentKey${cnl}      registrationTerm = explicitCurrentKey${cnl}    } else if (latestInProgressKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestInProgressKey${cnl}      registrationTerm = latestInProgressKey${cnl}    } else if (latestTermKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`
);
fs.writeFileSync(corePath, core, 'utf8');

console.log('[keanwise-sync] Built v1.8.0 plugin (XPI=' + zipBuf.length + 'B, CRX3=' + crxBuf.length + 'B) and patched sync receiver.');
