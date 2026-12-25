(() => {
  'use strict';

  const GPAWAY_APP_URL = 'https://gpaway.cn/app';
  const GPAWAY_PATTERNS = ['https://gpaway.cn/app*', 'https://www.gpaway.cn/app*', 'http://localhost/*', 'http://127.0.0.1/*'];
  const frame = document.getElementById('gp-live-ui');
  const uiOrigin = 'https://gpaway.cn'
  frame.src = uiOrigin + '/assets/plugin-ui/popup.html#' + encodeURIComponent(location.origin)
  let gpawayTabId = null;
  let targetAccount,scanAccount,scanTab;

  // 等待指定时长。
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // 等待标签页加载完成。
  function waitForTabComplete(tabId, timeoutMs = 8000) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        chrome.tabs.onUpdated.removeListener(onUpd);
        resolve();
      }, timeoutMs);
      // 响应标签页更新。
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

  // 必要时注入脚本并发送消息。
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

  // 响应操作事件。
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
      targetAccount=authRes?.loggedIn ? authRes.targetAccount : null;
      return authRes || { ok: true, loggedIn: false };
    }
    if (action === 'SCAN_ACTIVE_TAB') {
      scanAccount=targetAccount;
      scanTab=gpawayTabId;
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || !activeTab.id) return { ok: false, message: '无法获取当前标签页。', warn: true };
      const url = activeTab.url || '';
      let host
      try {
        const site = new URL(url)
        if (site.protocol === 'https:') host = site.hostname
      } catch {}
      // 判断页面归属。
      const belongs = suffix => host === suffix || host?.endsWith('.' + suffix)
      const isUS = belongs('kean.edu') || belongs('elluciancloud.com')
      const isCN = belongs('wku.edu.cn')
      if (!isUS && !isCN) {
        return { ok: false, message: '请打开 KeanWISE（美方课表/成绩）或温肯中方教务系统（My Class Schedule）后再点开插件。' };
      }
      const res = await sendWithInject(activeTab.id, 'content-keanwise.js', {
        type: 'KEANWISE_EXTRACT',
        rules: payload?.rules || null,
        calibratedTerm: payload?.calibratedTerm || null
      });
      if (!res || !res.ok) return { ok: false, message: '读取失败，请刷新当前教务页面后重试。', warn: true };
      return { ok: true, data: res.data };
    }
    if (action === 'SYNC_TO_GPAWAY') {
      if (!scanAccount || scanAccount!==targetAccount || scanTab!==gpawayTabId) return {ok:false,error:'登录账号已变更，请重新扫描'};
      if (!gpawayTabId) return { ok: false, error: 'not_logged_in' };
      const res = await sendWithInject(gpawayTabId, 'content-gpaway.js', { type: 'GPAWAY_AUTO_SYNC', payload:{...payload,targetAccount} });
      return res || { ok: false, error: 'sync_failed' };
    }
    return { ok: false, error: 'unknown_action' };
  }

  window.addEventListener('message', async (e) => {
    if (e.source !== frame.contentWindow || e.origin !== uiOrigin || !e.data || !e.data.type) return;
    if (e.data.type === 'GP_BRIDGE_RESIZE') {
      const h = Math.max(240, Math.min(580, Number(e.data.height) || 260));
      document.documentElement.style.height = h + 'px';
      document.body.style.height = h + 'px';
      return;
    }
    if (e.data.type === 'GP_BRIDGE_REQ') {
      const result = await handleAction(e.data.action, e.data.payload);
      frame.contentWindow?.postMessage({ type: 'GP_BRIDGE_RES', reqId: e.data.reqId, result }, uiOrigin);
    }
  });
})();
