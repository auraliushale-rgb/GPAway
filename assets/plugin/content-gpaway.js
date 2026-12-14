(() => {
  'use strict';

  /* Notify GPAway.html that the KeanWISE extension is installed & active */
  function announceReady() {
    window.postMessage({ type: 'GPAWAY_EXTENSION_READY', version: '1.8.0' }, '*');
  }
  announceReady();
  window.addEventListener('message', (e) => {
    if (e.source === window && e.data?.type === 'GPAWAY_EXTENSION_PING') announceReady();
  });

  async function sha256Hex(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  }

  /* Relay synced KeanWISE courses & verify live GPAway local accounts */
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'GPAWAY_PUSH_COURSES' && msg.payload) {
      window.postMessage({ type: 'GPAWAY_KEANWISE_SYNC', payload: msg.payload }, '*');
      sendResponse({ ok: true });
      return true;
    }
    if (msg && msg.type === 'GPAWAY_VERIFY_ACCOUNT') {
      (async () => {
        try {
          const username = String(msg.username || '').trim();
          const password = String(msg.password || '');
          const raw = localStorage.getItem('gpaway.accounts.v1');
          const accounts = raw ? JSON.parse(raw) : {};
          if (accounts && Object.prototype.hasOwnProperty.call(accounts, username)) {
            const acct = accounts[username];
            if (acct.deleted) { sendResponse({ found: true, ok: false }); return; }
            const h = await sha256Hex(username + ':' + acct.salt + ':' + password);
            sendResponse({ found: true, ok: h === acct.hash, username: acct.username });
            return;
          }
          sendResponse({ found: false, ok: false });
        } catch {
          sendResponse({ found: false, ok: false });
        }
      })();
      return true;
    }
  });
})();
