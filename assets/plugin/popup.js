(() => {
  'use strict';

  const COHORT_KEY = 'gpaway_student_cohort_year';
  const GPAWAY_APP_URL = 'https://gpaway.cn/app';
  const GPAWAY_PATTERNS = ['https://gpaway.cn/app*', 'https://www.gpaway.cn/app*', 'http://localhost/*', 'http://127.0.0.1/*'];

  const shell = document.getElementById('shell');
  const authDot = document.getElementById('auth-dot');
  const authText = document.getElementById('auth-text');
  const cohortSel = document.getElementById('cohort-year');
  const statusEl = document.getElementById('status');
  const summaryReveal = document.getElementById('summary-reveal');
  const summaryList = document.getElementById('summary-list');
  const btnSync = document.getElementById('btn-sync');
  const btnOpenGpaway = document.getElementById('btn-open-gpaway');
  const btnClose = document.getElementById('btn-close');

  let gpawayTabId = null;
  let gpawayLoggedIn = false;
  let gpawayAccount = '';
  let syncBusy = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function setAuthUI(state, text) {
    authDot.className = 'auth-dot ' + state;
    authText.textContent = text;
  }

  function setStatus(msg, state = '') {
    statusEl.textContent = msg;
    statusEl.classList.toggle('ok', state === 'ok');
    statusEl.classList.toggle('warn', state === 'warn');
  }

  function closeSmoothly() {
    shell.classList.add('is-closing');
    setTimeout(() => window.close(), 180);
  }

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

  async function sendToGpawayTab(tabId, message) {
    try {
      const res = await chrome.tabs.sendMessage(tabId, message);
      if (res) return res;
    } catch {}
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content-gpaway.js'] });
      await sleep(120);
      return await chrome.tabs.sendMessage(tabId, message);
    } catch {
      return null;
    }
  }

  async function verifyGpawayLogin(openIfMissing = true) {
    setAuthUI('checking', '正在验证当前浏览器中的 GPAway 登录状态…');
    gpawayLoggedIn = false;
    gpawayAccount = '';
    btnSync.disabled = true;

    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ url: GPAWAY_PATTERNS });
    } catch {}

    let targetTab = tabs.find((t) => /gpaway\.cn\/app/i.test(t.url || '')) || tabs[0] || null;
    if (!targetTab && openIfMissing) {
      targetTab = await chrome.tabs.create({ url: GPAWAY_APP_URL, active: false });
      await waitForTabComplete(targetTab.id, 9000);
    }

    if (!targetTab || !targetTab.id) {
      setAuthUI('offline', '未检测到已登录的 GPAway');
      setStatus('请先在当前浏览器登录 GPAway，再进行自动同步。', 'warn');
      btnOpenGpaway.hidden = false;
      btnOpenGpaway.textContent = '前往登录 GPAway';
      return false;
    }

    gpawayTabId = targetTab.id;
    let authRes = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      authRes = await sendToGpawayTab(gpawayTabId, { type: 'GPAWAY_CHECK_AUTH' });
      if (authRes && authRes.loggedIn) break;
      if (authRes && !authRes.bootPending && authRes.ok !== false) break;
      await sleep(450);
    }

    if (authRes && authRes.loggedIn) {
      gpawayLoggedIn = true;
      gpawayAccount = authRes.account || '当前账号';
      setAuthUI('online', `已登录 GPAway · ${gpawayAccount}`);
      btnSync.disabled = false;
      btnOpenGpaway.hidden = false;
      btnOpenGpaway.textContent = '打开 GPAway 查看';
      return true;
    }

    setAuthUI('offline', '当前浏览器尚未登录 GPAway');
    setStatus('请先在当前浏览器完成 GPAway 登录，登录后重新打开插件即可自动导入。', 'warn');
    btnSync.disabled = true;
    btnOpenGpaway.hidden = false;
    btnOpenGpaway.textContent = '前往登录 GPAway';
    return false;
  }

  function renderSummary(data, syncRes) {
    const courses = Array.isArray(data?.courses) ? data.courses : [];
    const c = data?.counts || {};
    summaryList.innerHTML = '';
    const badges = [];
    if (data?.currentTerm) badges.push(`当前学期 ${data.currentTerm}`);
    if (c.inProgress) badges.push(`在读 ${c.inProgress} 门`);
    if (c.notStarted) badges.push(`已注册未开课 ${c.notStarted} 门`);
    if (c.completed) badges.push(`已出成绩 ${c.completed} 门`);
    if (c.waitlisted) badges.push(`已排除候补 ${c.waitlisted} 门`);
    if (c.planned) badges.push(`已排除 Planned ${c.planned} 门`);

    const head = document.createElement('div');
    head.className = 'summary-meta';
    head.textContent = badges.join(' · ') || `共同步 ${syncRes?.imported || courses.length} 门课程`;
    summaryList.appendChild(head);

    const preview = courses.slice(0, 8);
    for (const item of preview) {
      const row = document.createElement('div');
      row.className = 'summary-row';
      const tag = item.grade
        ? `成绩 ${item.grade}`
        : (item.state === 'REGISTERED_NOT_STARTED' ? '已注册未开课' : '在读');
      row.innerHTML = `<strong>${item.code}</strong><span>${tag}${item.term ? ' · ' + item.term : ''}</span>`;
      summaryList.appendChild(row);
    }
    if (courses.length > preview.length) {
      const more = document.createElement('div');
      more.className = 'summary-more';
      more.textContent = `其余 ${courses.length - preview.length} 门课程已一并同步`;
      summaryList.appendChild(more);
    }
    summaryReveal.classList.remove('is-collapsed');
  }

  async function runAutoSync() {
    if (syncBusy) return;
    const cohortVal = parseInt(cohortSel.value, 10);
    if (!cohortVal) {
      setStatus('已验证 GPAway 登录，请先选择你的入学年份，选择后将自动同步。', 'warn');
      cohortSel.focus();
      return;
    }
    if (!gpawayLoggedIn || !gpawayTabId) {
      const ok = await verifyGpawayLogin(true);
      if (!ok) return;
    }

    syncBusy = true;
    btnSync.disabled = true;
    setStatus('正在读取 KeanWISE 课程并自动同步到 GPAway…');

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab || !activeTab.id) {
        setStatus('无法获取当前标签页。', 'warn');
        return;
      }
      const url = activeTab.url || '';
      const isUS = /(kean\.edu|elluciancloud\.com)/i.test(url);
      const isCN = /wku\.edu\.cn/i.test(url);
      if (!isUS && !isCN) {
        setStatus('已验证 GPAway 登录，请切换到 KeanWISE 课表或成绩页面后再打开插件。');
        return;
      }

      let res = null;
      try {
        res = await chrome.tabs.sendMessage(activeTab.id, { type: 'KEANWISE_EXTRACT' });
      } catch {
        await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ['content-keanwise.js'] });
        await sleep(120);
        res = await chrome.tabs.sendMessage(activeTab.id, { type: 'KEANWISE_EXTRACT' });
      }

      if (!res || !res.ok) throw new Error(res?.error || '读取失败');
      const data = res.data || {};
      const courses = Array.isArray(data.courses) ? data.courses : [];
      if (isUS && data.recognized === false) {
        summaryReveal.classList.add('is-collapsed');
        setStatus('请先打开 KeanWISE 的 Plan & Schedule 或 Grades 页面。', 'warn');
        return;
      }
      if (!courses.length) {
        summaryReveal.classList.add('is-collapsed');
        const w = data.counts?.waitlisted || 0;
        const p = data.counts?.planned || 0;
        const extra = (w || p) ? `（已排除 ${p ? p + ' 门 Planned' : ''}${p && w ? '、' : ''}${w ? w + ' 门候补' : ''}）` : '';
        setStatus(isCN ? '中方课程读取正在适配中，暂不可用。' : `当前页没有已注册课程${extra}。`);
        return;
      }

      const syncRes = await sendToGpawayTab(gpawayTabId, {
        type: 'GPAWAY_AUTO_SYNC',
        payload: {
          mode: data.mode || 'US',
          cohort: cohortVal,
          currentTerm: data.currentTerm || '',
          courses
        }
      });

      if (!syncRes || !syncRes.ok) {
        if (syncRes && syncRes.error === 'not_logged_in') {
          gpawayLoggedIn = false;
          setAuthUI('offline', 'GPAway 登录状态已失效');
          setStatus('请重新登录 GPAway 后再试。', 'warn');
          return;
        }
        throw new Error(syncRes?.error || '同步写入失败');
      }

      renderSummary(data, syncRes);
      const skipTxt = syncRes.skippedCount ? `（另有 ${syncRes.skippedCount} 门目录外课程已跳过）` : '';
      setStatus(`已自动导入 ${syncRes.imported} 门课程至 GPAway${skipTxt}`, 'ok');
      btnSync.textContent = '重新自动同步';
    } catch (err) {
      setStatus('自动同步失败：' + String(err?.message || '请刷新页面后重试'), 'warn');
    } finally {
      syncBusy = false;
      if (gpawayLoggedIn) btnSync.disabled = false;
    }
  }

  btnClose.addEventListener('click', closeSmoothly);
  btnSync.addEventListener('click', () => runAutoSync());
  btnOpenGpaway.addEventListener('click', async () => {
    if (gpawayTabId) {
      try {
        await chrome.tabs.update(gpawayTabId, { active: true });
        closeSmoothly();
        return;
      } catch {}
    }
    await chrome.tabs.create({ url: GPAWAY_APP_URL, active: true });
    closeSmoothly();
  });

  cohortSel.addEventListener('change', () => {
    const val = cohortSel.value;
    if (val) {
      try { chrome.storage.local.set({ [COHORT_KEY]: val }); } catch {}
      if (gpawayLoggedIn) runAutoSync();
    }
  });

  (async () => {
    try {
      const res = await chrome.storage?.local?.get([COHORT_KEY]);
      if (res && res[COHORT_KEY]) cohortSel.value = String(res[COHORT_KEY]);
    } catch {}

    const loggedIn = await verifyGpawayLogin(true);
    if (!loggedIn) return;

    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isSchoolPage = /(kean\.edu|elluciancloud\.com|wku\.edu\.cn)/i.test(activeTab?.url || '');
    if (isSchoolPage && cohortSel.value) {
      await runAutoSync();
    } else if (isSchoolPage && !cohortSel.value) {
      setStatus('已验证 GPAway 登录，请选择你的入学年份以自动同步。');
    } else {
      setStatus('已验证 GPAway 登录，打开 KeanWISE 课表或成绩页后将自动同步。');
    }
  })();
})();
