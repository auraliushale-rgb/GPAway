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
  `    function selectBrowserOption() {${nl}      if (pluginDlConfirm) pluginDlConfirm.textContent = '下载插件包';${nl}    }`
);

const submitRe = /pluginDlForm\?\.addEventListener\('submit',\s*(?:window\.gpAction\()?async\s*\(e\)\s*=>\s*\{[\s\S]*?插件包下载失败，请检查浏览器下载权限'\);\s*\}\s*\}\)?\);/;
if (submitRe.test(lga)) {
  lga = lga.replace(submitRe, [
    `pluginDlForm?.addEventListener('submit', async (e) => {`,
    `      e.preventDefault();`,
    `      try {`,
    `        const a = document.createElement('a');`,
    `        a.href = '/assets/GPAway-course-sync-plugin.zip?v=3.1.0';`,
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

const autoSyncBridgeMarker = '/* GPAway Extension Direct Auto-Sync Bridge (v3.1.5) */';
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
    `    function showSyncCompleteDialog(syncedItems, mode) {`,
    `      const dlg = document.getElementById('sync-complete-dialog');`,
    `      const titleEl = document.getElementById('sync-complete-title');`,
    `      const listEl = document.getElementById('sync-complete-list');`,
    `      if (!dlg || !listEl || !Array.isArray(syncedItems) || !syncedItems.length) return;`,
    `      if (titleEl) titleEl.textContent = '已同步 ' + syncedItems.length + ' 门' + (mode === 'CHINA' ? '中方' : '美方') + '课程';`,
    `      listEl.innerHTML = '';`,
    `      for (const item of syncedItems) {`,
    `        const row = document.createElement('div');`,
    `        row.className = 'sync-done-row';`,
    `        const left = document.createElement('div');`,
    `        left.className = 'sync-done-left';`,
    `        const primary = document.createElement('span');`,
    `        primary.className = 'sync-done-code';`,
    `        primary.textContent = mode === 'CHINA' ? (item.name || item.code) : (item.code || item.id);`,
    `        left.appendChild(primary);`,
    `        if (item.term) {`,
    `          const termEl = document.createElement('span');`,
    `          termEl.className = 'sync-done-term';`,
    `          termEl.textContent = item.term;`,
    `          left.appendChild(termEl);`,
    `        }`,
    `        row.appendChild(left);`,
    `        const right = document.createElement('div');`,
    `        right.className = 'sync-done-right';`,
    `        if (item.grade) {`,
    `          const gradePill = document.createElement('span');`,
    `          gradePill.className = 'sync-done-pill is-grade';`,
    `          gradePill.textContent = '成绩 ' + item.grade;`,
    `          right.appendChild(gradePill);`,
    `        } else {`,
    `          const stPill = document.createElement('span');`,
    `          const stCls = item.state === 'REGISTERED_NOT_STARTED' ? 'is-not-started' : (item.state === 'PLANNED' ? 'is-planned' : 'is-progress');`,
    `          const stTxt = item.state === 'REGISTERED_NOT_STARTED' ? '已注册未开课' : (item.state === 'PLANNED' ? '计划中' : '在读');`,
    `          stPill.className = 'sync-done-pill ' + stCls;`,
    `          stPill.textContent = stTxt;`,
    `          right.appendChild(stPill);`,
    `        }`,
    `        row.appendChild(right);`,
    `        listEl.appendChild(row);`,
    `      }`,
    `      if (dlg.open) return;`,
    `      if (window.__gpawayOpenDialog) window.__gpawayOpenDialog(dlg);`,
    `      else dlg.showModal();`,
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
    `        const currentTerm = window.__gpawayGetCurrentTerm?.() || null;`,
    `        const existingCourses = window.__gpawayGetExistingSummary?.() || { us: {}, china: {} };`,
    `        window.postMessage({ type: 'GPAWAY_AUTH_STATUS_RES', reqId: e.data.reqId, ok: true, loggedIn, account: activeLabel, enrollmentYear, currentTerm, existingCourses, bootPending }, '*');`,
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
    `          const existing = window.__gpawayGetExistingSummary?.() || { us: {}, china: {} };`,
    `          const matched = [];`,
    `          const skipped = [];`,
    `          const seen = new Set();`,
    `          const usedIds = new Set();`,
    `          const occupiedSlots = new Set();`,
    `          for (const slot of ['pe1', 'pe2', 'pe3', 'pe4', 'art1', 'art2']) {`,
    `            if (existing.china && existing.china[slot]) occupiedSlots.add(slot);`,
    `          }`,
    `          for (const item of rawCourses) {`,
    `            if (!item || !item.code) continue;`,
    `            if (mode === 'CHINA') {`,
    `              const normCode = String(item.code || '').toUpperCase().replace(/\\s+/g, ' ').trim();`,
    `              const query = (normCode + ' ' + String(item.title || '')).trim();`,
    `              let matchedSlot = null;`,
    `              for (const slot of ['pe1', 'pe2', 'pe3', 'pe4', 'art1', 'art2']) {`,
    `                const rec = existing.china?.[slot];`,
    `                if (!rec) continue;`,
    `                const rc = String(rec.courseCode || '').toUpperCase().replace(/\\s+/g, ' ').trim();`,
    `                const rn = String(rec.notes || '').toUpperCase().replace(/\\s+/g, ' ');`,
    `                if (normCode && (rc === normCode || rn.includes(normCode))) { matchedSlot = slot; break; }`,
    `              }`,
    `              let hit = null;`,
    `              if (matchedSlot) {`,
    `                hit = { system: 'China', id: matchedSlot, code: normCode, name: existing.china[matchedSlot].courseName || normCode };`,
    `                usedIds.add(matchedSlot);`,
    `              } else {`,
    `                const lookupUsed = new Set([...usedIds, ...occupiedSlots]);`,
    `                hit = window.__gpawayChinaLookup?.(query, lookupUsed);`,
    `                if (hit) usedIds.add(hit.id);`,
    `              }`,
    `              if (hit) {`,
    `                matched.push({ ...hit, grade: item.grade || '', term: item.term || '', state: item.state || 'IN_PROGRESS', isUpdate: Boolean(item.isUpdate) });`,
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
    `            showSyncCompleteDialog(matched, mode);`,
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
  `    setStorageSync(key, data, expectedMajorChange) {${cnl}      const targetKey = scopedStorageKey(key)`,
  `    setStorageSync(key, data, expectedMajorChange) {${cnl}      if (this.readFailed) return${cnl}      const targetKey = scopedStorageKey(key)`
);

core = replaceIfPresent(
  core,
  `      const record = entry.records[id]${cnl}      const course = findCourse(system, id, majorId)${cnl}      if (!course || !recordValid(record)) {`,
  `      const record = entry.records[id]${cnl}      if (record && record.status === 3) { record.status = 0; repaired = true }${cnl}      const course = findCourse(system, id, majorId)${cnl}      if (!course || !recordValid(record)) {`
);

core = replaceIfPresent(
  core,
  `  function reportStorageState() {${cnl}    if (Core.storage.repairSaveFailed) message('storage-warning', '历史成绩已在本次打开时修复，但浏览器未能保存更改。请检查存储空间。')${cnl}    else if (Core.storage.readFailed) message('storage-warning', '无法读取浏览器中的学业记录。可以在设置中导入备份。')${cnl}    else message('storage-warning', '')${cnl}  }`,
  `  function reportStorageState() {${cnl}    message('storage-warning', '')${cnl}  }`
);

core = replaceIfPresent(
  core,
  `    const rules = [${cnl}      ['critical', /辨与思|马克思主义基本原理/],${cnl}      ['society', /我与社会|思想道德/],${cnl}      ['history', /古与今|中国近现代史/],${cnl}      ['culture', /文化传承|毛泽东思想/],${cnl}      ['thought', /习近平新时代|习思想/],${cnl}      ['policy', /形势与政策/],${cnl}      ['security', /国家安全/]${cnl}    ]`,
  `    const rules = [${cnl}      ['critical', /CNCC\\s*2401|Arguing\\s+and\\s+Thinking|辨与思|马克思主义基本原理/i],${cnl}      ['society', /CNCC\\s*2402|Social\\s+Concerns|我与社会|思想道德/i],${cnl}      ['history', /CNCC\\s*2403|Approaching\\s+History|古与今|中国近现代史/i],${cnl}      ['culture', /CNCC\\s*2404|Inheritance|Cultural\\s+Heritage|文化传承|毛泽东思想/i],${cnl}      ['thought', /CNCC\\s*2405|Xi\\s+Jinping|习近平新时代|习思想/i],${cnl}      ['policy', /CNCC\\s*2406|Situation\\s+and\\s+Polic|形势与政策/i],${cnl}      ['security', /CNCC\\s*2[45]07|National\\s+Security|国家安全/i]${cnl}    ]`
);
core = replaceIfPresent(
  core,
  `    if (/体育|太极拳|羽毛球|篮球|网球|乒乓球|足球|游泳|瑜伽|健美操|排球|健身|体能/.test(t)) {${cnl}      const slot = ['pe1', 'pe2', 'pe3', 'pe4'].find(id => !usedIds.has(id))${cnl}      if (slot) {${cnl}        const cn = plan.China.find(c => c.id === slot)${cnl}        if (cn) return { system: 'China', id: cn.id, code: t, name: t.includes('体育') ? t : ('体育：' + t), credits: cn.credits }${cnl}      }${cnl}    }${cnl}    if (/艺术|音乐|美术|美育|书法|戏剧|影视|舞蹈/.test(t)) {${cnl}      const slot = ['art1', 'art2'].find(id => !usedIds.has(id))${cnl}      if (slot) {${cnl}        const cn = plan.China.find(c => c.id === slot)${cnl}        if (cn) return { system: 'China', id: cn.id, code: t, name: t.includes('艺术') ? t : ('艺术：' + t), credits: cn.credits }${cnl}      }${cnl}    }`,
  `    if (/^PE\\s*\\d{4}\\b|Physical\\s+Education|Tai\\s*Chi|Basketball|Volleyball|Soccer|Tennis|Badminton|Yoga|Aerobics|Baseball|Swimming|Orienteering|体育|太极拳|羽毛球|篮球|网球|乒乓球|足球|游泳|瑜伽|健美操|排球|健身|体能/i.test(t)) {${cnl}      const slot = ['pe1', 'pe2', 'pe3', 'pe4'].find(id => !usedIds.has(id))${cnl}      if (slot) {${cnl}        const cn = plan.China.find(c => c.id === slot)${cnl}        if (cn) return { system: 'China', id: cn.id, code: t, name: cn.name, credits: cn.credits }${cnl}      }${cnl}    }${cnl}    if (/^AE\\s*\\d{4}\\b|Art\\s+Courses|Music\\s+Appreciation|Painting|Calligraphy|Fine\\s+Arts|Chorus|Guitar|Piano|Drama|Dance|艺术|音乐|美术|美育|书法|戏剧|影视|舞蹈/i.test(t)) {${cnl}      const slot = ['art1', 'art2'].find(id => !usedIds.has(id))${cnl}      if (slot) {${cnl}        const cn = plan.China.find(c => c.id === slot)${cnl}        if (cn) return { system: 'China', id: cn.id, code: t, name: cn.name, credits: cn.credits }${cnl}      }${cnl}    }`
);

core = replaceIfPresent(
  core,
  `  window.__gpawaySyncKeanwise = (items, cohortYear = null) => {`,
  `  window.__gpawayGetExistingSummary = () => {${cnl}` +
  `    const us = {}${cnl}` +
  `    const china = {}${cnl}` +
  `    for (const [id, rec] of Object.entries(data.US?.records || {})) {${cnl}` +
  `      if (rec && (rec.status > 0 || rec.grade || rec.confirmed)) {${cnl}` +
  `        us[String(id).toUpperCase().replace(/\\s+/g, ' ').trim()] = { status: rec.status || 0, grade: rec.grade || '' }${cnl}` +
  `      }${cnl}` +
  `    }${cnl}` +
  `    for (const ids of Object.values(data.registrations || {})) {${cnl}` +
  `      if (!Array.isArray(ids)) continue${cnl}` +
  `      for (const id of ids) {${cnl}` +
  `        const k = String(id).toUpperCase().replace(/\\s+/g, ' ').trim()${cnl}` +
  `        if (!us[k]) us[k] = { status: 0, grade: '' }${cnl}` +
  `      }${cnl}` +
  `    }${cnl}` +
  `    for (const [id, rec] of Object.entries(data.China?.records || {})) {${cnl}` +
  `      if (rec && (rec.status > 0 || rec.grade || rec.confirmed)) {${cnl}` +
  `        china[id] = { status: rec.status || 0, grade: rec.grade || '', courseCode: rec.courseCode || '', courseName: rec.courseName || '', notes: rec.notes || '' }${cnl}` +
  `      }${cnl}` +
  `    }${cnl}` +
  `    return { us, china }${cnl}` +
  `  }${cnl}` +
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
  `      const rec = Core.getRecord(data, hit.system, hit.id)${cnl}      rec.confirmed = true${cnl}      const cleanGrade = String(item.grade || '').trim()${cnl}      const hasFinal = Boolean(cleanGrade && cleanGrade !== '-')${cnl}      if (hasFinal) {${cnl}        delete rec.unlinkedGrade${cnl}        delete rec.standaloneGrade${cnl}        rec.grade = hit.system === 'US' ? cleanGrade.toUpperCase() : cleanGrade${cnl}        rec.letterGrade = rec.grade${cnl}        rec.status = 2${cnl}      } else {${cnl}        rec.status = 1${cnl}      }`,
  `      const rec = Core.getRecord(data, hit.system, hit.id)${cnl}      rec.confirmed = true${cnl}      const cleanGrade = String(item.grade || '').trim()${cnl}      const hasFinal = Boolean(cleanGrade && cleanGrade !== '-')${cnl}      if (hasFinal) {${cnl}        delete rec.unlinkedGrade${cnl}        delete rec.standaloneGrade${cnl}        rec.grade = hit.system === 'US' ? cleanGrade.toUpperCase() : cleanGrade${cnl}        rec.letterGrade = rec.grade${cnl}        rec.status = 2${cnl}      } else if (!(rec.status === 2 && rec.grade)) {${cnl}        rec.status = (item.state === 'REGISTERED_NOT_STARTED' || item.state === 'PLANNED') ? 0 : 1${cnl}      }`
);
core = replaceIfPresent(
  core,
  `        /* Remove this course from any other semester first so it never appears duplicated across terms */${cnl}        for (const k of Object.keys(data.registrations)) {${cnl}          if (k !== targetKey && Array.isArray(data.registrations[k])) {${cnl}            data.registrations[k] = data.registrations[k].filter(cid => cid !== hit.id)${cnl}            if (data.registrations[k].length === 0) delete data.registrations[k]${cnl}          }${cnl}        }${cnl}        const list = Array.isArray(data.registrations[targetKey]) ? [...data.registrations[targetKey]] : []${cnl}        if (!list.includes(hit.id)) list.push(hit.id)${cnl}        data.registrations[targetKey] = list`,
  `        const alreadyRegistered = Object.values(data.registrations).some(arr => Array.isArray(arr) && arr.includes(hit.id))${cnl}        if (!alreadyRegistered) {${cnl}          const list = Array.isArray(data.registrations[targetKey]) ? [...data.registrations[targetKey]] : []${cnl}          list.push(hit.id)${cnl}          data.registrations[targetKey] = list${cnl}        }`
);
core = replaceIfPresent(
  core,
  `        if (!hasFinal && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`,
  `        if (!hasFinal && item.state !== 'REGISTERED_NOT_STARTED' && item.state !== 'PLANNED' && ord >= latestInProgressOrd) {${cnl}          latestInProgressOrd = ord${cnl}          latestInProgressKey = targetKey${cnl}        }`
);
core = replaceIfPresent(
  core,
  `    if (latestTermKey) {${cnl}      if (!data.currentTerm && latestInProgressKey) data.currentTerm = latestInProgressKey${cnl}      else if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`,
  `    let explicitCurrentKey = null${cnl}    if (detectedCurrentTerm && typeof data.enrollmentYear === 'number') {${cnl}      const cpt = parseKeanwiseTerm(detectedCurrentTerm)${cnl}      if (cpt) explicitCurrentKey = Math.max(0, Math.min(3, cpt.acadYear - data.enrollmentYear)) + '-' + cpt.season${cnl}    }${cnl}    if (explicitCurrentKey) {${cnl}      if (!data.currentTerm) data.currentTerm = explicitCurrentKey${cnl}      registrationTerm = explicitCurrentKey${cnl}    } else if (latestInProgressKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestInProgressKey${cnl}      registrationTerm = latestInProgressKey${cnl}    } else if (latestTermKey) {${cnl}      if (!data.currentTerm) data.currentTerm = latestTermKey${cnl}      registrationTerm = latestTermKey${cnl}    }`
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
      `            <p class="muted" style="font-size:13.5px;margin:4px 0 10px">用于将 KeanWISE 与温肯中方教务系统的学期自动对应并校准在读/未开课状态，浏览器同步插件将直接读取此级数与当前学期。</p>`,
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

// Single universal plugin download card + responsive 2-column US/China portal cards
const syncSubRe = /<section id="settings-sub-sync"[\s\S]*?<\/section>\s*(?=\r?\n\s*<!-- Subpage 3:)/;
const newSyncSubHtml = [
  `<section id="settings-sub-sync" class="settings-subpage" hidden aria-label="课程同步">`,
  `        <div class="settings-sub-bar">`,
  `          <button type="button" class="settings-back-btn" data-settings-back>返回设置</button>`,
  `          <h2>课程同步</h2>`,
  `        </div>`,
  `        <div class="settings-sub-stack">`,
  `          <section class="card settings-card sync-card">`,
  `            <div class="sync-card-head">`,
  `              <div style="min-width:0;">`,
  `                <h3>通用课程同步插件</h3>`,
  `                <p class="muted" style="font-size:13.5px;margin:4px 0 0;">同一插件包同时支持美方 KeanWISE 与温肯中方教务，安装一次即可双端使用。</p>`,
  `              </div>`,
  `              <a href="/assets/GPAway-course-sync-plugin.zip?v=3.1.0" download="GPAway-课程同步插件.zip" class="button primary plugin-dl-pill" style="flex:0 0 auto;">下载插件包</a>`,
  `            </div>`,
  `            <div style="margin-top:14px;padding-top:14px;border-top:1px solid rgba(46,48,54,0.07);">`,
  `              <ol class="muted" style="margin:0;padding-left:1.35em;font-size:14px;line-height:1.85;">`,
  `                <li>点击右上角<strong>「下载插件包」</strong>，下载完成后将压缩包解压为文件夹。</li>`,
  `                <li>打开浏览器扩展页（Chrome 输入 <code>chrome://extensions</code>，Edge 输入 <code>edge://extensions</code>），开启右上角<strong>「开发者模式」</strong>，点击<strong>「加载已解压的扩展程序」</strong>并选择解压后的文件夹。</li>`,
  `                <li>保持当前浏览器已登录 GPAway，进入下方任一教务课程页，点击浏览器右上角 GPAway 图标即可勾选并同步课程。</li>`,
  `              </ol>`,
  `            </div>`,
  `          </section>`,
  `          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;">`,
  `            <section class="card settings-card sync-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">`,
  `              <div>`,
  `                <h3 style="margin-bottom:6px;">美方课程同步</h3>`,
  `                <p class="muted" style="font-size:14px;margin:0;">打开 KeanWISE 课表或成绩页，点击插件同步美方课程与成绩。</p>`,
  `              </div>`,
  `              <div>`,
  `                <a href="https://kean-ss.colleague.elluciancloud.com/Student" target="_blank" rel="noopener noreferrer" class="button secondary plugin-dl-pill">前往 KeanWISE</a>`,
  `              </div>`,
  `            </section>`,
  `            <section class="card settings-card sync-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">`,
  `              <div>`,
  `                <h3 style="margin-bottom:6px;">中方课程同步</h3>`,
  `                <p class="muted" style="font-size:14px;margin:0;">打开温肯中方教务「My Class Schedule」，点击插件同步国情、体育与艺术课。</p>`,
  `              </div>`,
  `              <div>`,
  `                <a href="http://ps.wku.edu.cn:7777/psp/ps/EMPLOYEE/HRMS/h/" target="_blank" rel="noopener noreferrer" class="button secondary plugin-dl-pill">前往中方教务系统</a>`,
  `              </div>`,
  `            </section>`,
  `          </div>`,
  `        </div>`,
  `      </section>`
].join(inl);

if (syncSubRe.test(idx)) {
  idx = idx.replace(syncSubRe, newSyncSubHtml);
}

const oldDialogRe = /<dialog id="plugin-download-dialog"[\s\S]*?<\/dialog>/;
const newDialogHtml = [
  `<dialog id="plugin-download-dialog" aria-labelledby="plugin-dl-title">`,
  `    <form id="plugin-download-form" novalidate>`,
  `      <header class="dialog-head">`,
  `        <div><p class="kicker">课程同步插件</p><h2 id="plugin-dl-title">下载浏览器插件包</h2></div>`,
  `        <button type="button" class="close" data-close aria-label="关闭插件下载">×</button>`,
  `      </header>`,
  `      <div class="dialog-body">`,
  `        <ol style="margin:0;padding-left:1.3em;line-height:1.85;font-size:14px;">`,
  `          <li>点击下方下载并解压为文件夹。</li>`,
  `          <li>打开浏览器扩展页（<code>chrome://extensions</code> 或 <code>edge://extensions</code>），开启「开发者模式」并加载已解压的文件夹。</li>`,
  `          <li>保持已登录 GPAway，在教务课表或成绩页点击插件图标即可同步。</li>`,
  `        </ol>`,
  `      </div>`,
  `      <div class="dialog-actions">`,
  `        <button type="button" class="button secondary" data-close>取消</button>`,
  `        <a id="plugin-dl-confirm" class="button primary" href="/assets/GPAway-course-sync-plugin.zip?v=3.1.0" download="GPAway-课程同步插件.zip" onclick="setTimeout(function(){var d=document.getElementById('plugin-download-dialog');if(window.__gpawayCloseDialog&&d)window.__gpawayCloseDialog(d);else if(d&&d.close)d.close();},120)">下载插件包</a>`,
  `      </div>`,
  `    </form>`,
  `  </dialog>`,
  ``,
  `  <style>`,
  `    #sync-complete-dialog { width: min(460px, calc(100vw - 32px)); }`,
  `    #sync-complete-dialog .sync-done-group {`,
  `      border-radius: 16px;`,
  `      background: rgba(255, 255, 255, 0.72);`,
  `      border: 1px solid rgba(46, 48, 54, 0.08);`,
  `      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92);`,
  `      overflow: hidden;`,
  `    }`,
  `    #sync-complete-list {`,
  `      max-height: 320px;`,
  `      overflow-y: auto;`,
  `      overscroll-behavior: contain;`,
  `      scrollbar-width: none;`,
  `      -ms-overflow-style: none;`,
  `    }`,
  `    #sync-complete-list::-webkit-scrollbar { display: none; width: 0; height: 0; }`,
  `    .sync-done-row {`,
  `      display: flex;`,
  `      align-items: center;`,
  `      justify-content: space-between;`,
  `      gap: 12px;`,
  `      padding: 12px 16px;`,
  `      border-bottom: 1px solid rgba(46, 48, 54, 0.065);`,
  `    }`,
  `    .sync-done-row:last-child { border-bottom: 0; }`,
  `    .sync-done-left {`,
  `      display: flex;`,
  `      align-items: baseline;`,
  `      gap: 10px;`,
  `      min-width: 0;`,
  `    }`,
  `    .sync-done-code {`,
  `      font-size: 14.5px;`,
  `      font-weight: 700;`,
  `      color: var(--ink-strong, #1e2026);`,
  `      white-space: nowrap;`,
  `      overflow: hidden;`,
  `      text-overflow: ellipsis;`,
  `    }`,
  `    .sync-done-term {`,
  `      font-size: 12.5px;`,
  `      color: var(--ink-muted, rgba(46, 48, 54, 0.52));`,
  `      white-space: nowrap;`,
  `    }`,
  `    .sync-done-right {`,
  `      display: inline-flex;`,
  `      align-items: center;`,
  `      gap: 6px;`,
  `      flex: 0 0 auto;`,
  `    }`,
  `    .sync-done-pill {`,
  `      font-size: 12px;`,
  `      padding: 3px 10px;`,
  `      border-radius: 999px;`,
  `      white-space: nowrap;`,
  `      background: rgba(46, 48, 54, 0.06);`,
  `      color: var(--ink-muted, rgba(46, 48, 54, 0.62));`,
  `    }`,
  `    .sync-done-pill.is-progress {`,
  `      background: rgba(38, 100, 68, 0.09);`,
  `      color: #225c3e;`,
  `    }`,
  `    .sync-done-pill.is-not-started {`,
  `      background: rgba(52, 92, 142, 0.09);`,
  `      color: #2f5482;`,
  `    }`,
  `    .sync-done-pill.is-grade {`,
  `      background: rgba(38, 100, 68, 0.12);`,
  `      color: #1f5c3b;`,
  `      font-weight: 700;`,
  `    }`,
  `  </style>`,
  `  <dialog id="sync-complete-dialog" aria-labelledby="sync-complete-title">`,
  `    <form method="dialog" novalidate>`,
  `      <header class="dialog-head">`,
  `        <div><p class="kicker">课程同步</p><h2 id="sync-complete-title">已完成同步</h2></div>`,
  `        <button type="button" class="close" data-close aria-label="关闭同步结果">×</button>`,
  `      </header>`,
  `      <div class="dialog-body">`,
  `        <div class="sync-done-group">`,
  `          <div id="sync-complete-list"></div>`,
  `        </div>`,
  `      </div>`,
  `      <div class="dialog-actions">`,
  `        <button type="button" class="button primary" data-close>知道了</button>`,
  `      </div>`,
  `    </form>`,
  `  </dialog>`
].join(inl);

if (oldDialogRe.test(idx)) {
  idx = idx.replace(oldDialogRe, newDialogHtml);
}
fs.writeFileSync(idxPath, idx, 'utf8');

console.log('[keanwise-sync] Built ZIP (' + zipBuf.length + 'B) with single unified download card + responsive 2-column portals.');
