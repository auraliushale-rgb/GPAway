const fs = require('fs');
const path = require('path');

const file = path.resolve(__dirname, '..', 'assets', 'cloud-account-entry.js');
let src = fs.readFileSync(file, 'utf8');
const nl = src.includes('\r\n') ? '\r\n' : '\n';
let changed = false;

// 1. Add flushNow() for real-time server sync
if (!src.includes('async flushNow()')) {
  const target = `    save: queueSave,`;
  if (!src.includes(target)) {
    throw new Error('[keanwise-cloud-patch] Cannot find save: queueSave in cloud-account-entry.js');
  }
  const rep = [
    `    save: queueSave,`,
    `    async flushNow() {`,
    `      clearTimeout(pushTimer);`,
    `      await saveInFlight;`,
    `      await flushSave();`,
    `      const account = active;`,
    `      if (!account) return { synced: false, error: 'not_logged_in' };`,
    `      if (account.conflict) return { synced: false, error: 'conflict' };`,
    `      const raw = localStorage.getItem(account.storageKey);`,
    `      return { synced: !raw || raw === account.synced, revision: account.revision };`,
    `    },`
  ].join(nl);
  src = src.replace(target, rep);
  changed = true;
}

// 2. Fix recurring POST /api/account-status 401 by passing Bearer access_token in recordLoginEvent
const oldRecordFn = [
  `function recordLoginEvent(user, explicitType) {`,
  `  try {`,
  `    const createdMs = Date.parse(user?.created_at || '');`,
  `    const eventType = explicitType || (Number.isFinite(createdMs) && Date.now() - createdMs < 120_000 ? 'register' : 'login');`,
  `    fetch('/api/account-status', {`,
  `      method: 'POST',`,
  `      credentials: 'include',`,
  `      headers: { 'Content-Type': 'application/json' },`,
  `      body: JSON.stringify({ eventType })`,
  `    }).catch(() => {});`,
  `  } catch {}`,
  `}`
].join(nl);

const newRecordFn = [
  `function recordLoginEvent(user, explicitType, accessToken) {`,
  `  try {`,
  `    const token = accessToken || '';`,
  `    if (!token) return;`,
  `    const createdMs = Date.parse(user?.created_at || '');`,
  `    const eventType = explicitType || (Number.isFinite(createdMs) && Date.now() - createdMs < 120_000 ? 'register' : 'login');`,
  `    fetch('/api/account-status', {`,
  `      method: 'POST',`,
  `      credentials: 'include',`,
  `      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },`,
  `      body: JSON.stringify({ eventType })`,
  `    }).catch(() => {});`,
  `  } catch {}`,
  `}`
].join(nl);

if (src.includes(oldRecordFn)) {
  src = src.replace(oldRecordFn, newRecordFn);
  changed = true;
}
if (src.includes(`  recordLoginEvent(user);`)) {
  src = src.replace(`  recordLoginEvent(user);`, `  recordLoginEvent(user, undefined, activeSession?.access_token);`);
  changed = true;
}

if (changed) {
  fs.writeFileSync(file, src, 'utf8');
  console.log('[keanwise-cloud-patch] Patched flushNow() + Bearer auth for recordLoginEvent.');
}
