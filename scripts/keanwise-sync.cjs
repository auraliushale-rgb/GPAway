const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.resolve(__dirname, '..');
const pluginDir = path.join(root, 'assets', 'plugin');

const zipEntries = [
  { name: 'content-gpaway.js', src: path.join(pluginDir, 'content-gpaway.js') },
  { name: 'content-keanwise.js', src: path.join(pluginDir, 'content-keanwise.js') },
  { name: 'manifest.json', src: path.join(pluginDir, 'manifest.json') },
  { name: 'popup.html', src: path.join(pluginDir, 'popup.html') },
  { name: 'popup.js', src: path.join(pluginDir, 'popup.js') },
  { name: 'gpaway-logo.svg', src: path.join(root, 'assets', 'gpaway-logo.svg') },
  { name: 'icon-32.png', src: path.join(root, 'favicon.png') },
  { name: 'icon-128.png', src: path.join(root, 'apple-touch-icon.png') }
];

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

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const { name, src } of entries) {
    const raw = fs.readFileSync(src);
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
    ch.writeUInt16LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, cd, eocd]);
}

const zipBuf = buildZip(zipEntries);
const zipOutPath = path.join(root, 'assets', 'GPAway-course-sync-plugin.zip');
fs.writeFileSync(zipOutPath, zipBuf);

function replaceIfPresent(str, target, rep) {
  return str.includes(target) ? str.replace(target, rep) : str;
}

// 1. Patch assets/liquid-glass-auth.js
const lgaPath = path.join(root, 'assets', 'liquid-glass-auth.js');
let lga = fs.readFileSync(lgaPath, 'utf8');
const nl = lga.includes('\r\n') ? '\r\n' : '\n';

lga = lga.replace(/const PLUGIN_CRX_B64 = '[^']+';/, `const PLUGIN_CRX_B64 = '';`);
lga = lga.replace(/const PLUGIN_XPI_B64 = '[^']+';/, `const PLUGIN_XPI_B64 = '';`);

// Show "你是多少级" immediately in 创建账号 tab & enforce before continuing/registering
lga = replaceIfPresent(
  lga,
  `    const confirmReveal = document.getElementById('auth-confirm-reveal');`,
  `    const confirmReveal = document.getElementById('auth-confirm-reveal');${nl}    const cohortReveal = document.getElementById('auth-cohort-reveal');${nl}    const cohortSelect = document.getElementById('auth-cohort');`
);
lga = replaceIfPresent(
  lga,
  `      setAuthReveal(confirmReveal, mode === 'register');`,
  `      if (mode === 'register' && cohortSelect && !cohortSelect.value) {${nl}        showError('请选择你是多少级（入学年份）。');${nl}        cohortSelect.focus();${nl}        return;${nl}      }${nl}      setAuthReveal(confirmReveal, mode === 'register');${nl}      if (cohortReveal) setAuthReveal(cohortReveal, mode === 'register');`
);
lga = replaceIfPresent(
  lga,
  `      setAuthReveal(confirmReveal, false);`,
  `      setAuthReveal(confirmReveal, false);${nl}      if (cohortReveal) setAuthReveal(cohortReveal, registering);${nl}      if (cohortSelect && !registering) cohortSelect.value = '';`
);
lga = replaceIfPresent(
  lga,
  `      if (mode === 'register' && (passInput.value.length < 8 || passInput.value !== confirmInput.value)) {${nl}        showError('密码至少需要 8 个字符，且两次输入须一致。');${nl}        return;${nl}      }`,
  `      if (mode === 'register' && (passInput.value.length < 8 || passInput.value !== confirmInput.value)) {${nl}        showError('密码至少需要 8 个字符，且两次输入须一致。');${nl}        return;${nl}      }${nl}      if (mode === 'register' && cohortSelect) {${nl}        const cy = parseInt(cohortSelect.value, 10);${nl}        if (!cy || cy < 2018 || cy > 2035) {${nl}          showError('请选择你是多少级（入学年份）。');${nl}          cohortSelect.focus();${nl}          return;${nl}        }${nl}        try {${nl}          localStorage.setItem('gpaway.pendingCohortYear', String(cy));${nl}          sessionStorage.setItem('gpaway.justRegistered', '1');${nl}        } catch {}${nl}      }`
);

// Only trigger onboarding-dialog ("设置学业计划") for newly registered accounts (never re-pop on old accounts)
// and include required 入学级数 selection inside onboarding-dialog
lga = replaceIfPresent(
  lga,
  `        if (window.__gpawayGetCurrentTerm?.()) return;`,
  `        let justReg = false;${nl}        try { justReg = sessionStorage.getItem('gpaway.justRegistered') === '1'; } catch {}${nl}        if (!justReg) return;${nl}        if (window.__gpawayGetCurrentTerm?.() && window.__gpawayGetEnrollmentYear?.()) {${nl}          try { sessionStorage.removeItem('gpaway.justRegistered'); } catch {}${nl}          return;${nl}        }`
);
lga = replaceIfPresent(
  lga,
  `        document.getElementById('onboarding-error').hidden = true;`,
  `        const obCohort = document.getElementById('onboarding-cohort');${nl}        if (obCohort) {${nl}          let preset = window.__gpawayGetEnrollmentYear?.() || null;${nl}          if (!preset) {${nl}            try { preset = parseInt(localStorage.getItem('gpaway.pendingCohortYear') || '', 10) || null; } catch {}${nl}          }${nl}          obCohort.value = (preset && preset >= 2018 && preset <= 2035) ? String(preset) : '';${nl}        }${nl}        document.getElementById('onboarding-error').hidden = true;`
);
lga = replaceIfPresent(
  lga,
  `      const termKey = yr + '-' + sn;${nl}      const major = window.__gpawayNeedsMajor()${nl}        ? document.getElementById('onboarding-major').value : window.__gpawayGetMajor();${nl}      try {${nl}        window.__gpawayCompleteSetup(termKey, major);`,
  `      const termKey = yr + '-' + sn;${nl}      const obCohortEl = document.getElementById('onboarding-cohort');${nl}      const obCohortYear = obCohortEl ? parseInt(obCohortEl.value, 10) : null;${nl}      if (obCohortEl && (!obCohortYear || obCohortYear < 2018 || obCohortYear > 2035)) {${nl}        const feedback = document.getElementById('onboarding-error');${nl}        feedback.textContent = '请选择你的入学级数（如 2026 级）。';${nl}        feedback.hidden = false;${nl}        obCohortEl.focus();${nl}        return;${nl}      }${nl}      const major = window.__gpawayNeedsMajor()${nl}        ? document.getElementById('onboarding-major').value : window.__gpawayGetMajor();${nl}      try {${nl}        if (obCohortYear) window.__gpawaySetEnrollmentYear?.(obCohortYear);${nl}        window.__gpawayCompleteSetup(termKey, major);${nl}        try {${nl}          localStorage.removeItem('gpaway.pendingCohortYear');${nl}          sessionStorage.removeItem('gpaway.justRegistered');${nl}        } catch {}`
);
lga = replaceIfPresent(
  lga,
  `        agreeDialog.addEventListener('close', () => resolve(agreementConfirmed), { once: true });`,
  `        agreeDialog.addEventListener('close', () => {${nl}          if (agreementConfirmed) { try { sessionStorage.setItem('gpaway.justRegistered', '1'); } catch {} }${nl}          resolve(agreementConfirmed);${nl}        }, { once: true });`
);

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
  `        const gradeTag = c.grade ? ('最终成绩 ' + c.grade) : (c.state === 'REGISTERED_NOT_STARTED' ? '已注册（未开课）' : (c.state === 'PLANNED' ? '计划中' : '在读（当前学期）'));`
);
lga = replaceIfPresent(
  lga,
  `      const imported = window.__gpawaySyncKeanwise?.(selected, kwParsedCohort) || 0;`,
  `      const imported = window.__gpawaySyncKeanwise?.(selected, kwParsedCohort, kwParsedCurrentTerm) || 0;`
);

lga = replaceIfPresent(
  lga,
  `    function selectBrowserOption(name) {${nl}      selectedBrowser = BROWSER_META[name] ? name : 'chrome';${nl}      const meta = BROWSER_META[selectedBrowser];${nl}      browserOptions.forEach(btn => btn.classList.toggle('is-selected', btn.dataset.browser === selectedBrowser));${nl}      browserTip.textContent = meta.tip;${nl}      pluginDlConfirm.textContent = meta.btn;${nl}    }`,
  `    function selectBrowserOption() {${nl}      if (pluginDlConfirm) pluginDlConfirm.textContent = '下载通用插件包 (.zip)';${nl}    }`
);

const submitRe = /pluginDlForm\?\.addEventListener\('submit',\s*(?:window\.gpAction\()?async\s*\(e\)\s*=>\s*\{[\s\S]*?插件包下载失败，请检查浏览器下载权限'\);\s*\}\s*\}\)?\);/;
if (submitRe.test(lga)) {
  lga = lga.replace(submitRe, [
    `pluginDlForm?.addEventListener('submit', async (e) => {`,
    `      e.preventDefault();`,
    `      try {`,
    `        const a = document.createElement('a');`,
    `        a.href = '/assets/GPAway-course-sync-plugin.zip?v=3.0.0';`,
    `        a.download = 'GPAway-课程同步插件.zip';`,
    `        document.body.appendChild(a);`,
    `        a.click();`,
    `        a.remove();`,
    `        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(pluginDlDialog);`,
    `        else pluginDlDialog.close();`,
    `        window.__gpawayAnnounce?.('已开始下载 GPAway-课程同步插件.zip');`,
    `      } catch {`,
    `        window.__gpawayAnnounce?.('插件包下载失败，请检查浏览器下载权限');`,
    `      }`,
    `    });`
  ].join(nl));
}

const autoSyncBridgeMarker = '/* GPAway Extension Direct Auto-Sync Bridge (v3.0.0) */';
if (!lga.includes(autoSyncBridgeMarker)) {
  const anchor = `    /* Browser-aware single-file plugin download (.crx for Chrome/Edge, .xpi for Firefox) */`;
  const bridgeCode = [
    `    ${autoSyncBridgeMarker}`,
    `    function resolveActiveAccountLabel() {`,
    `      const raw = window.__gpawayActiveAccount;`,
    `      if (typeof raw === 'string') return raw;`,
    `      if (raw && typeof raw === 'object') {`,
    `        return String(raw.email || raw.displayName || raw.username || raw.name || '');`,
    `      }`,
    `      return '';`,
    `    }`,
    `    window.addEventListener('message', async (e) => {`,
    `      if (e.source !== window || !e.data || !e.data.type) return;`,
    `      if (e.data.type === 'GPAWAY_AUTH_STATUS_REQ') {`,
    `        const shell = document.getElementById('app-shell');`,
    `        const boot = document.getElementById('auth-boot-overlay');`,
    `        const activeLabel = resolveActiveAccountLabel();`,
    `        const loggedIn = Boolean(window.__gpawayActiveAccount && shell && !shell.hidden);`,
    `        const bootPending = Boolean(boot && !boot.hidden);`,
    `        const enrollmentYear = window.__gpawayGetEnrollmentYear?.() || null;`,
    `        window.postMessage({ type: 'GPAWAY_AUTH_STATUS_RES', reqId: e.data.reqId, ok: true, loggedIn, account: activeLabel, enrollmentYear, bootPending }, '*');`,
    `        return;`,
    `      }`,
    `      if (e.data.type === 'GPAWAY_AUTO_SYNC_REQ') {`,
    `        const reqId = e.data.reqId;`,
    `        const shell = document.getElementById('app-shell');`,
    `        const activeLabel = resolveActiveAccountLabel();`,
    `        if (!window.__gpawayActiveAccount || !shell || shell.hidden) {`,
    `          window.postMessage({ type: 'GPAWAY_AUTO_SYNC_RES', reqId, ok: false, error: 'not_logged_in' }, '*');`,
    `          return;`,
    `        }`,
    `        try {`,
    `          const payload = e.data.payload || {};`,
    `          const mode = payload.mode === 'CHINA' ? 'CHINA' : 'US';`,
    `          const cohort = Number(payload.cohort) || window.__gpawayGetEnrollmentYear?.() || null;`,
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
    `          let serverSynced = true;`,
    `          let revision = null;`,
    `          if (imported > 0 && window.__gpawayActiveAccount?.cloud && typeof window.__gpawayCloud?.flushNow === 'function') {`,
    `            const cloudRes = await window.__gpawayCloud.flushNow();`,
    `            serverSynced = Boolean(cloudRes && cloudRes.synced);`,
    `            revision = cloudRes ? cloudRes.revision : null;`,
    `          }`,
    `          if (imported > 0) {`,
    `            window.__gpawayAnnounce?.('已实时同步 ' + imported + ' 门' + (mode === 'CHINA' ? '中方' : '美方') + '课程至云端');`,
    `          }`,
    `          window.postMessage({ type: 'GPAWAY_AUTO_SYNC_RES', reqId, ok: true, imported, serverSynced, revision, matchedCount: matched.length, skippedCount: skipped.length, account: activeLabel }, '*');`,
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
  `  window.__gpawayGetEnrollmentYear = () => (typeof data.enrollmentYear === 'number' && Number.isFinite(data.enrollmentYear)) ? data.enrollmentYear : null${cnl}` +
  `  window.__gpawaySetEnrollmentYear = yr => {${cnl}` +
  `    const n = parseInt(yr, 10)${cnl}` +
  `    if (!Number.isFinite(n) || n < 2018 || n > 2035) return false${cnl}` +
  `    data.enrollmentYear = n${cnl}` +
  `    saveData(data)${cnl}` +
  `    render()${cnl}` +
  `    return true${cnl}` +
  `  }${cnl}` +
  `  const syncEnrollmentYearControl = () => {${cnl}` +
  `    try {${cnl}` +
  `      const pending = parseInt(localStorage.getItem('gpaway.pendingCohortYear') || '', 10)${cnl}` +
  `      if (Number.isFinite(pending) && pending >= 2018 && pending <= 2035 && !data.enrollmentYear) {${cnl}` +
  `        data.enrollmentYear = pending${cnl}` +
  `        saveData(data)${cnl}` +
  `        localStorage.removeItem('gpaway.pendingCohortYear')${cnl}` +
  `      }${cnl}` +
  `    } catch {}${cnl}` +
  `    const sel = document.getElementById('enrollment-year-select')${cnl}` +
  `    if (sel) {${cnl}` +
  `      sel.value = data.enrollmentYear ? String(data.enrollmentYear) : ''${cnl}` +
  `      if (!sel.dataset.boundCohort) {${cnl}` +
  `        sel.dataset.boundCohort = '1'${cnl}` +
  `        sel.addEventListener('change', () => {${cnl}` +
  `          const v = parseInt(sel.value, 10)${cnl}` +
  `          if (Number.isFinite(v) && v >= 2018 && v <= 2035) {${cnl}` +
  `            data.enrollmentYear = v${cnl}` +
  `            saveData(data)${cnl}` +
  `            render()${cnl}` +
  `            window.__gpawayAnnounce?.('已将入学级数设为 ' + v + ' 级')${cnl}` +
  `          }${cnl}` +
  `        })${cnl}` +
  `      }${cnl}` +
  `    }${cnl}` +
  `  }${cnl}` +
  `  window.__gpawaySyncKeanwise = (items, cohortYear = null, detectedCurrentTerm = null) => {`
);
core = replaceIfPresent(
  core,
  `      } else {${cnl}        rec.status = 1${cnl}      }`,
  `      } else {${cnl}        rec.status = (item.state === 'REGISTERED_NOT_STARTED' || item.state === 'PLANNED') ? 3 : 1${cnl}      }`
);
core = replaceIfPresent(
  core,
  `        if (!hasFinal && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`,
  `        if (!hasFinal && item.state !== 'REGISTERED_NOT_STARTED' && item.state !== 'PLANNED' && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`
);
core = replaceIfPresent(
  core,
  `    if (latestTermKey) {${cnl}      if (!data.currentTerm && latestInProgressKey) data.currentTerm = latestInProgressKey${cnl}      else if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`,
  `    let explicitCurrentKey = null${cnl}    if (detectedCurrentTerm && typeof data.enrollmentYear === 'number') {${cnl}      const cpt = parseKeanwiseTerm(detectedCurrentTerm)${cnl}      if (cpt) explicitCurrentKey = Math.max(0, Math.min(3, cpt.acadYear - data.enrollmentYear)) + '-' + cpt.season${cnl}    }${cnl}    if (explicitCurrentKey) {${cnl}      data.currentTerm = explicitCurrentKey${cnl}      registrationTerm = explicitCurrentKey${cnl}    } else if (latestInProgressKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestInProgressKey${cnl}      registrationTerm = latestInProgressKey${cnl}    } else if (latestTermKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`
);
core = replaceIfPresent(
  core,
  `  render()${cnl}  if (window.__gpawayActiveAccount) {`,
  `  render()${cnl}  syncEnrollmentYearControl()${cnl}  if (window.__gpawayActiveAccount) {`
);
fs.writeFileSync(corePath, core, 'utf8');

// 3. Patch index.html
const idxPath = path.join(root, 'index.html');
let idx = fs.readFileSync(idxPath, 'utf8');
const inl = idx.includes('\r\n') ? '\r\n' : '\n';

if (!idx.includes('id="auth-cohort-reveal"')) {
  idx = replaceIfPresent(
    idx,
    `          <div id="auth-pass-reveal" class="auth-reveal is-collapsed" inert>`,
    [
      `          <div id="auth-cohort-reveal" class="auth-reveal is-collapsed" inert>`,
      `            <div class="auth-reveal-inner">`,
      `              <label class="auth-field">`,
      `                <span>你是多少级</span>`,
      `                <select id="auth-cohort" style="width:100%;height:44px;border-radius:14px;padding:0 14px;border:1px solid rgba(46,48,54,0.14);background:rgba(255,255,255,0.85);font-size:0.95rem;color:var(--ink-strong,#1e2026);">`,
      `                  <option value="">请选择你的入学年份（如 2026 级）</option>`,
      `                  <option value="2020">2020 级</option>`,
      `                  <option value="2021">2021 级</option>`,
      `                  <option value="2022">2022 级</option>`,
      `                  <option value="2023">2023 级</option>`,
      `                  <option value="2024">2024 级</option>`,
      `                  <option value="2025">2025 级</option>`,
      `                  <option value="2026">2026 级</option>`,
      `                  <option value="2027">2027 级</option>`,
      `                  <option value="2028">2028 级</option>`,
      `                  <option value="2029">2029 级</option>`,
      `                  <option value="2030">2030 级</option>`,
      `                </select>`,
      `              </label>`,
      `            </div>`,
      `          </div>`,
      ``,
      `          <div id="auth-pass-reveal" class="auth-reveal is-collapsed" inert>`
    ].join(inl)
  );
}

if (!idx.includes('id="onboarding-cohort"')) {
  idx = replaceIfPresent(
    idx,
    `<p class="field-hint" style="margin-bottom:14px">选择当前年级、学期和专业，即可查看对应的四年计划。</p>`,
    `<p class="field-hint" style="margin-bottom:14px">选择专业、入学级数与当前学期，即可查看对应的四年计划。</p>`
  );
  idx = replaceIfPresent(
    idx,
    `          <label>当前年级`,
    [
      `          <label>入学级数`,
      `            <select id="onboarding-cohort" required>`,
      `              <option value="">请选择入学级数（如 2026 级）</option>`,
      `              <option value="2020">2020 级</option>`,
      `              <option value="2021">2021 级</option>`,
      `              <option value="2022">2022 级</option>`,
      `              <option value="2023">2023 级</option>`,
      `              <option value="2024">2024 级</option>`,
      `              <option value="2025">2025 级</option>`,
      `              <option value="2026">2026 级</option>`,
      `              <option value="2027">2027 级</option>`,
      `              <option value="2028">2028 级</option>`,
      `              <option value="2029">2029 级</option>`,
      `              <option value="2030">2030 级</option>`,
      `            </select>`,
      `          </label>`,
      `          <label style="margin-top:12px">当前年级`
    ].join(inl)
  );
}

if (!idx.includes('id="enrollment-year-select"')) {
  idx = replaceIfPresent(
    idx,
    `          <section class="card settings-card">${inl}            <h3>美方当前学期</h3>`,
    [
      `          <section class="card settings-card">`,
      `            <h3>入学级数</h3>`,
      `            <p class="muted" style="font-size:13.5px;margin:4px 0 10px">用于将 KeanWISE 学期自动对应为大一至大四，浏览器同步插件将直接读取此级数。</p>`,
      `            <select id="enrollment-year-select" aria-label="入学级数" style="width:100%;max-width:260px;height:42px;border-radius:12px;padding:0 12px;">`,
      `              <option value="">请选择入学级数</option>`,
      `              <option value="2020">2020 级</option>`,
      `              <option value="2021">2021 级</option>`,
      `              <option value="2022">2022 级</option>`,
      `              <option value="2023">2023 级</option>`,
      `              <option value="2024">2024 级</option>`,
      `              <option value="2025">2025 级</option>`,
      `              <option value="2026">2026 级</option>`,
      `              <option value="2027">2027 级</option>`,
      `              <option value="2028">2028 级</option>`,
      `              <option value="2029">2029 级</option>`,
      `              <option value="2030">2030 级</option>`,
      `            </select>`,
      `          </section>`,
      `          <section class="card settings-card">`,
      `            <h3>美方当前学期</h3>`
    ].join(inl)
  );
}

idx = replaceIfPresent(
  idx,
  `            <p class="muted" style="font-size:14px">前往 Kean 官网登录 KeanWISE，使用浏览器插件读取已注册课程与最终成绩并粘贴同步。</p>${inl}            <div class="actions">${inl}              <button type="button" id="open-keanwise-sync" class="button primary">粘贴同步文本</button>${inl}              <a href="https://www.kean.edu/" target="_blank" rel="noopener noreferrer" class="button secondary">前往 Kean 官网</a>${inl}            </div>`,
  `            <p class="muted" style="font-size:14px">在当前浏览器登录 GPAway 后，前往 KeanWISE 打开课表（Plan &amp; Schedule）或成绩（Grades）页，点击浏览器插件即可勾选课程并实时同步至云端服务器；插件界面与规则支持云端实时热更新，无需反复重新下载。</p>${inl}            <div class="actions">${inl}              <a href="https://kean-ss.colleague.elluciancloud.com/Student" target="_blank" rel="noopener noreferrer" class="button primary">前往 KeanWISE</a>${inl}              <button type="button" class="button secondary" data-download-plugin>下载 / 更新插件</button>${inl}            </div>`
);

const oldDialogRe = /<dialog id="plugin-download-dialog"[\s\S]*?<\/dialog>/;
const newDialogHtml = [
  `<dialog id="plugin-download-dialog" aria-labelledby="plugin-dl-title">`,
  `    <form id="plugin-download-form" novalidate>`,
  `      <header class="dialog-head">`,
  `        <div><p class="kicker">课程同步插件 · v3.0.0（实时热更新版）</p><h2 id="plugin-dl-title">下载通用浏览器插件包</h2></div>`,
  `        <button type="button" class="close" data-close aria-label="关闭插件下载">×</button>`,
  `      </header>`,
  `      <div class="dialog-body">`,
  `        <div id="browser-install-tip" class="browser-install-tip" style="margin-top:0;line-height:1.75;font-size:13.5px;">`,
  `          <p style="margin:0 0 10px;"><strong>通用压缩包（.zip）· 一次安装长期自动更新</strong>：适用于 Chrome、Edge、Brave、Arc、Firefox 等主流桌面浏览器；安装 v3.0.0 后，界面与识别规则将自动从服务器实时拉取，无需反复重新下载。</p>`,
  `          <ol style="margin:0 0 10px;padding-left:1.3em;">`,
  `            <li style="margin-bottom:5px;">点击下方按钮下载 <code>GPAway-课程同步插件.zip</code>，并将其<strong>解压为文件夹</strong>；</li>`,
  `            <li style="margin-bottom:5px;">打开扩展程序管理页（Chrome 地址栏输入 <code>chrome://extensions</code>，Edge 输入 <code>edge://extensions</code>），开启<strong>「开发者模式」</strong>；</li>`,
  `            <li style="margin-bottom:5px;">点击<strong>「加载已解压的扩展程序」</strong>并选择刚才解压的文件夹即可完成安装（Firefox 可在 <code>about:debugging#/runtime/this-firefox</code> 载入其中的 <code>manifest.json</code>）。</li>`,
  `          </ol>`,
  `          <p style="margin:0;color:var(--ink-secondary);"><strong>使用方式</strong>：先在当前浏览器登录 GPAway（可在「设置 → 学期设置」中调整入学级数），随后前往 KeanWISE 打开课表（Plan &amp; Schedule）或成绩（Grades）页，点击浏览器右上角 GPAway 插件图标即可勾选并实时同步至云端服务器。Safari 暂不支持本地扩展，建议使用 Chrome 或 Edge 完成同步。</p>`,
  `        </div>`,
  `      </div>`,
  `      <div class="dialog-actions">`,
  `        <button type="button" class="button secondary" data-close>取消</button>`,
  `        <a id="plugin-dl-confirm" class="button primary" href="/assets/GPAway-course-sync-plugin.zip?v=3.0.0" download="GPAway-课程同步插件.zip" onclick="setTimeout(function(){var d=document.getElementById('plugin-download-dialog');if(window.__gpawayCloseDialog&&d)window.__gpawayCloseDialog(d);else if(d&&d.close)d.close();},120)">下载通用插件包 (.zip)</a>`,
  `      </div>`,
  `    </form>`,
  `  </dialog>`
].join(inl);

if (oldDialogRe.test(idx)) {
  idx = idx.replace(oldDialogRe, newDialogHtml);
}
fs.writeFileSync(idxPath, idx, 'utf8');

console.log('[keanwise-sync] Built live-updating v3.0.0 ZIP (' + zipBuf.length + 'B) with registration-only onboarding & cohort.');
