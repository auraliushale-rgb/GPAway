(() => {
  'use strict';

  const GPAWAY_APP_URL = 'https://gpaway.cn/app';
  const GPAWAY_PATTERNS = ['https://gpaway.cn/app*', 'https://www.gpaway.cn/app*', 'http://localhost/*', 'http://127.0.0.1/*'];

  const shell = document.getElementById('shell');
  const viewUnauth = document.getElementById('view-unauth');
  const unauthMsg = document.getElementById('unauth-msg');
  const viewMain = document.getElementById('view-main');

  const authInfo = document.getElementById('auth-info');
  const statusEl = document.getElementById('status');
  const listWrap = document.getElementById('list-wrap');
  const selectAllBtn = document.getElementById('btn-select-all');
  const selectedCountEl = document.getElementById('selected-count');
  const checklistEl = document.getElementById('course-checklist');
  const resultBanner = document.getElementById('import-result');
  const resultTitle = document.getElementById('import-result-title');
  const resultDesc = document.getElementById('import-result-desc');

  const btnConfirm = document.getElementById('btn-confirm');
  const btnOpenGpaway = document.getElementById('btn-open-gpaway');
  const btnClose = document.getElementById('btn-close');

  let gpawayTabId = null;
  let gpawayLoggedIn = false;
  let gpawayAccount = '';
  let gpawayCohort = null;
  let extractedData = null;
  let extractedCourses = [];
  let importing = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function showUnauth(text) {
    viewMain.hidden = true;
    viewUnauth.hidden = false;
    unauthMsg.textContent = text;
  }

  function showMain() {
    viewUnauth.hidden = true;
    viewMain.hidden = false;
  }

  function setStatus(msg, state = '') {
    statusEl.textContent = msg;
    statusEl.classList.toggle('ok', state === 'ok');
    statusEl.classList.toggle('warn', state === 'warn');
  }

  function closeSmoothly() {
    shell.classList.add('is-closing');
    setTimeout(() => window.close(), 160);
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

  async function verifyGpawayLogin() {
    showUnauth('正在验证平台端登录状态…');
    gpawayLoggedIn = false;
    gpawayAccount = '';
    gpawayCohort = null;

    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ url: GPAWAY_PATTERNS });
    } catch {}

    let targetTab = tabs.find((t) => /gpaway\.cn\/app/i.test(t.url || '')) || tabs[0] || null;
    if (!targetTab) {
      targetTab = await chrome.tabs.create({ url: GPAWAY_APP_URL, active: false });
      await waitForTabComplete(targetTab.id, 9000);
    }

    if (!targetTab || !targetTab.id) {
      showUnauth('请先完成平台端登录');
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
      gpawayAccount = typeof authRes.account === 'string' && authRes.account ? authRes.account : '已登录';
      gpawayCohort = Number(authRes.enrollmentYear) || null;
      const cohortTag = gpawayCohort ? ` · ${gpawayCohort} 级` : '';
      authInfo.textContent = `${gpawayAccount}${cohortTag}`;
      showMain();
      return true;
    }

    showUnauth('请先完成平台端登录');
    return false;
  }

  function stateMeta(item) {
    if (item.grade) return { text: `成绩 ${item.grade}`, cls: 'completed' };
    if (item.state === 'REGISTERED_NOT_STARTED') return { text: '已注册未开课', cls: 'not-started' };
    if (item.state === 'PLANNED') return { text: '计划中', cls: 'planned' };
    return { text: '在读', cls: 'in-progress' };
  }

  function termOrder(termStr) {
    const m = String(termStr || '').match(/\b(20\d{2})\s*(Winter|Spring|Summer|Fall)\b/i);
    if (!m) return 999999;
    const rank = { winter: 1, spring: 2, summer: 3, fall: 4 }[m[2].toLowerCase()] || 0;
    return Number(m[1]) * 10 + rank;
  }

  function updateSelectionUI() {
    const boxes = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]'));
    const checked = boxes.filter((b) => b.checked);
    selectedCountEl.textContent = `已选 ${checked.length} / ${boxes.length} 门`;
    selectAllBtn.textContent = checked.length === boxes.length ? '取消全选' : '全选';
    btnConfirm.disabled = importing || checked.length === 0;
    btnConfirm.textContent = checked.length ? `确认导入（${checked.length} 门）` : '确认导入';
  }

  function renderChecklist(data) {
    extractedData = data;
    extractedCourses = Array.isArray(data?.courses) ? [...data.courses] : [];
    extractedCourses.sort((a, b) => termOrder(a.term) - termOrder(b.term) || a.code.localeCompare(b.code));
    checklistEl.innerHTML = '';
    resultBanner.hidden = true;
    btnOpenGpaway.hidden = true;

    if (!extractedCourses.length) {
      listWrap.hidden = true;
      btnConfirm.hidden = true;
      return;
    }

    const c = data.counts || {};
    const parts = [];
    if (c.inProgress) parts.push(`${c.inProgress} 门在读`);
    if (c.notStarted) parts.push(`${c.notStarted} 门未开课`);
    if (c.planned) parts.push(`${c.planned} 门计划中`);
    if (c.completed) parts.push(`${c.completed} 门已完成`);
    setStatus(parts.length ? `已识别 ${extractedCourses.length} 门：${parts.join(' · ')}` : `已识别 ${extractedCourses.length} 门课程`);

    // 按学期分组展示，清爽不重复
    const groups = new Map();
    extractedCourses.forEach((item, idx) => {
      const t = item.term || '其他学期';
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t).push({ item, idx });
    });

    for (const [termName, entries] of groups.entries()) {
      const head = document.createElement('div');
      head.className = 'term-group-head';
      head.innerHTML = `<span>${termName}</span><span>${entries.length} 门</span>`;
      checklistEl.appendChild(head);

      for (const { item, idx } of entries) {
        const row = document.createElement('label');
        row.className = 'course-check-row';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = true;
        cb.dataset.idx = String(idx);
        cb.addEventListener('change', updateSelectionUI);

        const info = document.createElement('span');
        info.className = 'course-check-info';
        const codeEl = document.createElement('strong');
        codeEl.textContent = item.code;
        const meta = stateMeta(item);
        const pill = document.createElement('span');
        pill.className = 'state-pill ' + meta.cls;
        pill.textContent = meta.text;
        info.appendChild(codeEl);
        info.appendChild(pill);

        row.appendChild(cb);
        row.appendChild(info);
        checklistEl.appendChild(row);
      }
    }

    listWrap.hidden = false;
    btnConfirm.hidden = false;
    updateSelectionUI();
  }

  async function scanCurrentPage() {
    setStatus('正在识别当前页面的课程信息…');
    listWrap.hidden = true;
    btnConfirm.hidden = true;
    resultBanner.hidden = true;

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
        setStatus('请打开 KeanWISE 课表（Plan & Schedule）或成绩（Grades）页面后再点开插件。');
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
      if (isUS && data.recognized === false) {
        setStatus('请先进入 KeanWISE 的 Plan & Schedule 或 Grades 页面。', 'warn');
        return;
      }
      if (!Array.isArray(data.courses) || !data.courses.length) {
        setStatus(isCN ? '中方课程读取正在适配中，暂不可用。' : '当前页面未识别到课程记录。');
        return;
      }

      renderChecklist(data);
    } catch (err) {
      setStatus('识别失败：' + String(err?.message || '请刷新页面后重试'), 'warn');
    }
  }

  async function confirmImport() {
    if (importing || !gpawayLoggedIn || !gpawayTabId) return;
    const selected = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]:checked'))
      .map((cb) => extractedCourses[Number(cb.dataset.idx)])
      .filter(Boolean);
    if (!selected.length) return;

    importing = true;
    btnConfirm.disabled = true;
    btnConfirm.textContent = '正在实时同步至服务器…';
    setStatus(`正在将所选 ${selected.length} 门课程实时提交至云端服务器…`);

    try {
      const syncRes = await sendToGpawayTab(gpawayTabId, {
        type: 'GPAWAY_AUTO_SYNC',
        payload: {
          mode: extractedData?.mode || 'US',
          cohort: gpawayCohort,
          currentTerm: extractedData?.currentTerm || '',
          courses: selected
        }
      });

      if (!syncRes || !syncRes.ok) {
        if (syncRes && syncRes.error === 'not_logged_in') {
          showUnauth('请先完成平台端登录');
          return;
        }
        throw new Error(syncRes?.error || '服务器同步失败');
      }

      const inP = selected.filter((x) => x.state === 'IN_PROGRESS').length;
      const notS = selected.filter((x) => x.state === 'REGISTERED_NOT_STARTED').length;
      const pln = selected.filter((x) => x.state === 'PLANNED').length;
      const cmp = selected.filter((x) => x.state === 'COMPLETED').length;
      const detail = [];
      if (inP) detail.push(`在读 ${inP} 门`);
      if (notS) detail.push(`已注册未开课 ${notS} 门`);
      if (pln) detail.push(`计划中 ${pln} 门`);
      if (cmp) detail.push(`已出成绩 ${cmp} 门`);
      if (syncRes.skippedCount) detail.push(`目录外跳过 ${syncRes.skippedCount} 门`);

      if (syncRes.serverSynced === false) {
        resultTitle.textContent = `已写入本机 ${syncRes.imported} 门，但云端服务器未确认`;
        resultDesc.textContent = '请检查网络连接或在 GPAway 页面刷新确认。';
        resultBanner.hidden = false;
        btnOpenGpaway.hidden = false;
        setStatus('云端服务器同步未完成，请检查网络后重试。', 'warn');
        return;
      }

      resultTitle.textContent = `导入完成 · 已实时同步 ${syncRes.imported} 门课程至云端`;
      resultDesc.textContent = detail.join(' · ') || '多端数据与学业进度已实时更新。';
      resultBanner.hidden = false;
      btnOpenGpaway.hidden = false;
      setStatus('云端服务器已确认写入，多端实时生效。', 'ok');
    } catch (err) {
      setStatus('实时同步失败：' + String(err?.message || '请重试'), 'warn');
    } finally {
      importing = false;
      updateSelectionUI();
    }
  }

  selectAllBtn.addEventListener('click', () => {
    const boxes = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]'));
    const allChecked = boxes.every((b) => b.checked);
    boxes.forEach((b) => { b.checked = !allChecked; });
    updateSelectionUI();
  });

  btnConfirm.addEventListener('click', () => confirmImport());
  btnClose.addEventListener('click', closeSmoothly);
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

  (async () => {
    const loggedIn = await verifyGpawayLogin();
    if (!loggedIn) return;
    await scanCurrentPage();
  })();
})();
