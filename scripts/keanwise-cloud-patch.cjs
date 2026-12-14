const fs = require('fs');
const path = require('path');

const file = path.resolve(__dirname, '..', 'assets', 'cloud-account-entry.js');
let src = fs.readFileSync(file, 'utf8');
const nl = src.includes('\r\n') ? '\r\n' : '\n';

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
  fs.writeFileSync(file, src, 'utf8');
  console.log('[keanwise-cloud-patch] Added window.__gpawayCloud.flushNow() for real-time server sync.');
}
