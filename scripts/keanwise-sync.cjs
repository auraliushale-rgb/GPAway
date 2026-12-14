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

// 1. Patch assets/liquid-glass-auth.js (embed v2.0.0 CRX3/XPI + direct auto-sync postMessage bridge)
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

const autoSyncBridgeMarker = '/* GPAway Extension Direct Auto-Sync Bridge (v2.0.0) */';
if (!lga.includes(autoSyncBridgeMarker)) {
  const anchor = `    /* Browser-aware single-file plugin download (.crx for Chrome/Edge, .xpi for Firefox) */`;
  const bridgeCode = [
    `    ${autoSyncBridgeMarker}`,
    `    window.addEventListener('message', (e) => {`,
    `      if (e.source !== window || !e.data || !e.data.type) return;`,
    `      if (e.data.type === 'GPAWAY_AUTH_STATUS_REQ') {`,
    `        const shell = document.getElementById('app-shell');`,
    `        const boot = document.getElementById('auth-boot-overlay');`,
    `        const active = window.__gpawayActiveAccount || '';`,
    `        const loggedIn = Boolean(active && shell && !shell.hidden);`,
    `        const bootPending = Boolean(boot && !boot.hidden);`,
    `        window.postMessage({ type: 'GPAWAY_AUTH_STATUS_RES', reqId: e.data.reqId, ok: true, loggedIn, account: active, bootPending }, '*');`,
    `        return;`,
    `      }`,
    `      if (e.data.type === 'GPAWAY_AUTO_SYNC_REQ') {`,
    `        const reqId = e.data.reqId;`,
    `        const shell = document.getElementById('app-shell');`,
    `        const active = window.__gpawayActiveAccount || '';`,
    `        if (!active || !shell || shell.hidden) {`,
    `          window.postMessage({ type: 'GPAWAY_AUTO_SYNC_RES', reqId, ok: false, error: 'not_logged_in' }, '*');`,
    `          return;`,
    `        }`,
    `        try {`,
    `          const payload = e.data.payload || {};`,
    `          const mode = payload.mode === 'CHINA' ? 'CHINA' : 'US';`,
    `          const cohort = Number(payload.cohort) || null;`,
    `          const currentTerm = payload.currentTerm || null;`,
    `          const rawCourses = Array.isArray(payload.courses) ? payload.courses : [];`,
    `          const matched = [];`,
    `          const skipped = [];`,
    `          const seen = new Set();`,
    `          const usedIds = new Set();`,
    `          for (const item of rawCourses) {`,
    `            if (!item || !item.code) continue;`,
    `            if (mode === 'CHINA') {`,
    `              const hit = window.__gpawayChinaLookup?.(item.code, usedIds);`,
    `              if (hit) {`,
    `                usedIds.add(hit.id);`,
    `                matched.push({ ...hit, grade: item.grade || '', term: '', state: item.state || '' });`,
    `              } else {`,
    `                skipped.push(item.code);`,
    `              }`,
    `            } else {`,
    `              const code = String(item.code).toUpperCase().replace(/\\s+/g, ' ').trim();`,
    `              const hit = window.__gpawayCatalogLookup?.(code);`,
    `              const uniq = (item.term || '') + '|' + (hit ? (hit.system + ':' + hit.id) : code);`,
    `              if (hit && !seen.has(uniq)) {`,
    `                seen.add(uniq);`,
    `                matched.push({ ...item, code, ...hit });`,
    `              } else if (!hit) {`,
    `                skipped.push(code);`,
    `              }`,
    `            }`,
    `          }`,
    `          const imported = matched.length ? (window.__gpawaySyncKeanwise?.(matched, cohort, currentTerm) || 0) : 0;`,
    `          if (imported > 0) {`,
    `            window.__gpawayAnnounce?.('已通过插件自动同步 ' + imported + ' 门' + (mode === 'CHINA' ? '中方' : '美方') + '课程');`,
    `          }`,
    `          window.postMessage({ type: 'GPAWAY_AUTO_SYNC_RES', reqId, ok: true, imported, matchedCount: matched.length, skippedCount: skipped.length, account: active }, '*');`,
    `        } catch (err) {`,
    `          window.postMessage({ type: 'GPAWAY_AUTO_SYNC_RES', reqId, ok: false, error: String(err?.message || err) }, '*');`,
    `        }`,
    `      }`,
    `    });`,
    ``,
    anchor
  ].join(nl);
  lga = replaceIfPresent(lga, anchor, bridgeCode);
}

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

// 3. Patch index.html (Settings -> Course Sync US card: direct auto-sync, no text paste)
const idxPath = path.join(root, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const inl = idx.includes('\r\n') ? '\r\n' : '\n';
idx = replaceIfPresent(
  idx,
  `            <p class="muted" style="font-size:14px">前往 Kean 官网登录 KeanWISE，使用浏览器插件读取已注册课程与最终成绩并粘贴同步。</p>${inl}            <div class="actions">${inl}              <button type="button" id="open-keanwise-sync" class="button primary">粘贴同步文本</button>${inl}              <a href="https://www.kean.edu/" target="_blank" rel="noopener noreferrer" class="button secondary">前往 Kean 官网</a>${inl}            </div>`,
  `            <p class="muted" style="font-size:14px">在当前浏览器登录 GPAway 后，前往 KeanWISE 打开课表（Plan &amp; Schedule）或成绩（Grades）页，点击浏览器插件即可自动校验登录并直接导入课程与成绩，无需粘贴文本。</p>${inl}            <div class="actions">${inl}              <a href="https://kean-ss.colleague.elluciancloud.com/Student" target="_blank" rel="noopener noreferrer" class="button primary">前往 KeanWISE</a>${inl}              <button type="button" class="button secondary" data-download-plugin>下载 / 更新插件</button>${inl}            </div>`
);
fs.writeFileSync(idxPath, idx, 'utf8');

console.log('[keanwise-sync] Built v2.0.0 direct auto-sync plugin (XPI=' + zipBuf.length + 'B, CRX3=' + crxBuf.length + 'B) and patched app.');
