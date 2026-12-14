(() => {
  'use strict';

  const GPAWAY_APP_URL = 'https://gpaway.cn/app';
  const GPAWAY_PATTERNS = ['https://gpaway.cn/app*', 'https://www.gpaway.cn/app*', 'http://localhost/*', 'http://127.0.0.1/*'];
  const frame = document.getElementById('gp-live-ui');
  let gpawayTabId = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function waitForTabComplete(tabId, timeoutMs = 8000) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        chrome.tabs.onUpdated.removeListener(onUpd);
        resolve();
      }, timeoutMs);
      function onUpd(id, info) {
        if (id === tabId && info.status === 'complete') {
          if (done) return;
          done = true;
          clearTimeout(timer);
          chrome.tabs.onUpdated.removeListener(onUpd);
          resolve();
        }
      }
      chrome.tabs.onUpdated.addListener(onUpd);
      chrome.tabs.get(tabId).then((t) => {
        if (t && t.status === 'complete' && !done) {
          done = true;
          clearTimeout(timer);
          chrome.tabs.onUpdated.removeListener(onUpd);
          resolve();
        }
      }).catch(() => {});
    });
  }

  async function sendWithInject(tabId, file, message) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, message);
      if (res) return res;
    } catch {}
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: [file] });
      await sleep(120);
      return await chrome.tabs.sendMessage(tabId, message);
    } catch {
      return null;
    }
  }

  async function handleAction(action, payload) {
    if (action === 'CLOSE_POPUP') {
      window.close();
      return { ok: true };
    }
    if (action === 'OPEN_GPAWAY') {
      if (gpawayTabId) {
        try {
          await chrome.tabs.update(gpawayTabId, { active: true });
          window.close();
          return { ok: true };
        } catch {}
      }
      await chrome.tabs.create({ url: GPAWAY_APP_URL, active: true });
      window.close();
      return { ok: true };
    }
    if (action === 'CHECK_AUTH') {
      let tabs = [];
      try { tabs = await chrome.tabs.query({ url: GPAWAY_PATTERNS }); } catch {}
      let targetTab = tabs.find((t) => /gpaway\.cn\/app/i.test(t.url || '')) || tabs[0] || null;
      if (!targetTab) {
        targetTab = await chrome.tabs.create({ url: GPAWAY_APP_URL, active: false });
        await waitForTabComplete(targetTab.id, 9000);
      }
      if (!targetTab || !targetTab.id) return { ok: true, loggedIn: false };
      gpawayTabId = targetTab.id;
      let authRes = null;
      for (let i = 0; i < 8; i++) {
        authRes = await sendWithInject(gpawayTabId, 'content-gpaway.js', { type: 'GPAWAY_CHECK_AUTH' });
        if (authRes && authRes.loggedIn) break;
        if (authRes && !authRes.bootPending && authRes.ok !== false) break;
        await sleep(450);
      }
      return authRes || { ok: true, loggedIn: false };
    }
    if (action === 'SCAN_ACTIVE_TAB') {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || !activeTab.id) return { ok: false, message: '无法获取当前标签页。', warn: true };
      const url = activeTab.url || '';
      const isUS = /(kean\.edu|elluciancloud\.com)/i.test(url);
      const isCN = /wku\.edu\.cn/i.test(url);
      if (!isUS && !isCN) {
        return { ok: false, message: '请打开 KeanWISE 课表（Plan & Schedule）或成绩（Grades）页面后再点开插件。' };
      }
      // Always re-inject latest content-keanwise.js if needed and pass live rules
      const res = await sendWithInject(activeTab.id, 'content-keanwise.js', { type: 'KEANWISE_EXTRACT', rules: payload?.rules || null });
      if (!res || !res.ok) return { ok: false, message: '读取失败，请刷新 KeanWISE 页面后重试。', warn: true };
      return { ok: true, data: res.data };
    }
    if (action === 'SYNC_TO_GPAWAY') {
      if (!gpawayTabId) return { ok: false, error: 'not_logged_in' };
      const res = await sendWithInject(gpawayTabId, 'content-gpaway.js', { type: 'GPAWAY_AUTO_SYNC', payload });
      return res || { ok: false, error: 'sync_failed' };
    }
    return { ok: false, error: 'unknown_action' };
  }

  window.addEventListener('message', async (e) => {
    if (!e.data || !e.data.type) return;
    if (e.data.type === 'GP_BRIDGE_RESIZE') {
      const h = Math.max(240, Math.min(580, Number(e.data.height) || 260));
      document.documentElement.style.height = h + 'px';
      document.body.style.height = h + 'px';
      return;
    }
    if (e.data.type === 'GP_BRIDGE_REQ') {
      const result = await handleAction(e.data.action, e.data.payload);
      frame.contentWindow?.postMessage({ type: 'GP_BRIDGE_RES', reqId: e.data.reqId, result }, '*');
    }
  });
})();
