(() => {
  'use strict';

  const shellEl = document.getElementById('shell');
  const viewUnauth = document.getElementById('view-unauth');
  const unauthMsg = document.getElementById('unauth-msg');
  const viewMain = document.getElementById('view-main');

  const authInfo = document.getElementById('auth-info');
  const statusEl = document.getElementById('status');
  const listWrap = document.getElementById('list-wrap');
  const scrollBox = document.getElementById('course-scroll-box');
  const selectAllBtn = document.getElementById('btn-select-all');
  const selectedCountEl = document.getElementById('selected-count');
  const checklistEl = document.getElementById('course-checklist');
  const resultBanner = document.getElementById('import-result');
  const btnConfirm = document.getElementById('btn-confirm');

  let gpawayCohort = null;
  let gpawayCurrentTerm = null;
  let calibratedTerm = null;
  let extractedData = null;
  let extractedCourses = [];
  let importing = false;

  const CN_CODE_LABELS = {
    'CNCC 2401': '辨与思',
    'CNCC 2402': '我与社会',
    'CNCC 2403': '古与今',
    'CNCC 2404': '文化传承与国际化',
    'CNCC 2405': '习思想概论',
    'CNCC 2406': '形势与政策',
    'CNCC 2507': '国家安全教育',
    'CNCC 2407': '国家安全教育'
  };

  function termOrder(termStr) {
    const m = String(termStr || '').match(/\b(20\d{2})\s*(Winter|Spring|Summer|Fall)\b/i);
    if (!m) return 0;
    const rank = { winter: 1, spring: 2, summer: 3, fall: 4 }[m[2].toLowerCase()] || 0;
    return Number(m[1]) * 10 + rank;
  }

  // Calibrate active term directly from user's GPAway (enrollmentYear + currentTerm)
  function computeCalibratedTerm(cohortYear, termKey) {
    const yr = Number(cohortYear);
    if (!yr || yr < 2018 || yr > 2035 || !termKey) return null;
    const m = String(termKey).match(/^(\d)-(秋季|冬季|春季|夏季)$/);
    if (!m) return null;
    const yearIdx = Number(m[1]);
    const seasonCn = m[2];
    const map = {
      '秋季': { season: 'Fall', offset: 0, rank: 4 },
      '冬季': { season: 'Winter', offset: 1, rank: 1 },
      '春季': { season: 'Spring', offset: 1, rank: 2 },
      '夏季': { season: 'Summer', offset: 1, rank: 3 }
    }[seasonCn];
    if (!map) return null;
    const calYear = yr + yearIdx + map.offset;
    return {
      calYear,
      season: map.season,
      label: `${calYear} ${map.season}`,
      ord: calYear * 10 + map.rank
    };
  }

  function applyCalibration(courses, cal) {
    if (!cal || !cal.ord || !Array.isArray(courses)) return courses;
    return courses.map((item) => {
      if (!item || item.grade || item.state === 'COMPLETED' || item.state === 'PLANNED') return item;
      const ord = termOrder(item.term);
      if (!ord) return item;
      const nextState = ord > cal.ord ? 'REGISTERED_NOT_STARTED' : 'IN_PROGRESS';
      return { ...item, state: nextState };
    });
  }

  function displayLabelForCourse(item, mode) {
    if (mode !== 'CHINA') return item.code;
    const normCode = String(item.code || '').toUpperCase().replace(/\s+/g, ' ').trim();
    if (CN_CODE_LABELS[normCode]) return `${normCode} · ${CN_CODE_LABELS[normCode]}`;
    const t = String(item.title || '');
    if (/tai\s*chi/i.test(t)) return `${normCode} · 体育：太极拳`;
    if (/music\s*appreciation/i.test(t)) return `${normCode} · 艺术：音乐鉴赏`;
    if (/^PE\s+\d/i.test(normCode)) return `${normCode} · 体育课`;
    if (/^AE\s+\d/i.test(normCode)) return `${normCode} · 艺术课`;
    return normCode;
  }

  function notifyHeight() {
    requestAnimationFrame(() => {
      const h = Math.max(240, Math.min(560, Math.ceil(shellEl.offsetHeight)));
      window.parent.postMessage({ type: 'GP_BRIDGE_RESIZE', height: h }, '*');
    });
  }

  function updateScrollFade() {
    if (!scrollBox || !checklistEl) return;
    const atBottom = checklistEl.scrollHeight - checklistEl.scrollTop - checklistEl.clientHeight <= 6;
    scrollBox.classList.toggle('at-bottom', atBottom);
  }

  function rpc(action, payload = {}, timeoutMs = 18000) {
    return new Promise((resolve) => {
      const reqId = 'rpc_' + Math.random().toString(36).slice(2) + '_' + Date.now();
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        window.removeEventListener('message', onMsg);
        resolve({ ok: false, error: 'timeout' });
      }, timeoutMs);
      function onMsg(e) {
        if (!e.data || e.data.type !== 'GP_BRIDGE_RES' || e.data.reqId !== reqId) return;
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        resolve(e.data.result || { ok: false });
      }
      window.addEventListener('message', onMsg);
      window.parent.postMessage({ type: 'GP_BRIDGE_REQ', reqId, action, payload }, '*');
    });
  }

  function showUnauth(text) {
    viewMain.hidden = true;
    viewUnauth.hidden = false;
    unauthMsg.textContent = text;
    notifyHeight();
  }

  function showMain() {
    viewUnauth.hidden = true;
    viewMain.hidden = false;
    notifyHeight();
  }

  function setStatus(msg, state = '') {
    statusEl.hidden = !msg;
    statusEl.textContent = msg || '';
    statusEl.classList.toggle('ok', state === 'ok');
    statusEl.classList.toggle('warn', state === 'warn');
    notifyHeight();
  }

  function showResult(text, isWarn = false) {
    resultBanner.textContent = text;
    resultBanner.classList.toggle('warn', Boolean(isWarn));
    resultBanner.hidden = !text;
    notifyHeight();
  }

  function stateMeta(item) {
    if (item.grade) return { text: `成绩 ${item.grade}`, cls: 'completed' };
    if (item.state === 'REGISTERED_NOT_STARTED') return { text: '已注册未开课', cls: 'not-started' };
    if (item.state === 'PLANNED') return { text: '计划中', cls: 'planned' };
    return { text: '在读', cls: 'in-progress' };
  }

  function updateSelectionUI() {
    const boxes = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]'));
    const checked = boxes.filter((b) => b.checked);
    selectedCountEl.textContent = `已选 ${checked.length} / ${boxes.length} 门`;
    selectAllBtn.textContent = checked.length === boxes.length ? '取消全选' : '全选';
    btnConfirm.disabled = importing || checked.length === 0;
    btnConfirm.classList.toggle('is-loading', importing);
    if (importing) {
      btnConfirm.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>';
    } else {
      btnConfirm.textContent = '确认导入';
    }
  }

  function renderChecklist(data) {
    extractedData = data;
    const rawCourses = Array.isArray(data?.courses) ? [...data.courses] : [];
    extractedCourses = applyCalibration(rawCourses, calibratedTerm);
    extractedCourses.sort((a, b) => (termOrder(a.term) || 999999) - (termOrder(b.term) || 999999) || a.code.localeCompare(b.code));
    checklistEl.innerHTML = '';
    showResult('');

    if (!extractedCourses.length) {
      listWrap.hidden = true;
      btnConfirm.hidden = true;
      notifyHeight();
      return;
    }

    setStatus('');

    const groups = new Map();
    extractedCourses.forEach((item, idx) => {
      const t = item.term || (data.mode === 'CHINA' ? '中方课程' : '其他学期');
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t).push({ item, idx });
    });

    for (const [termName, entries] of groups.entries()) {
      const head = document.createElement('div');
      head.className = 'term-group-head';
      head.textContent = termName;
      checklistEl.appendChild(head);

      for (const { item, idx } of entries) {
        const row = document.createElement('label');
        row.className = 'course-check-row';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = true;
        cb.dataset.idx = String(idx);
        cb.addEventListener('change', () => {
          showResult('');
          updateSelectionUI();
        });

        const info = document.createElement('span');
        info.className = 'course-check-info';
        const codeEl = document.createElement('strong');
        codeEl.textContent = displayLabelForCourse(item, data.mode);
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
    requestAnimationFrame(() => {
      updateScrollFade();
      notifyHeight();
    });
  }

  async function scanCurrentPage() {
    setStatus('正在识别课程…');
    listWrap.hidden = true;
    btnConfirm.hidden = true;
    showResult('');

    let rules = null;
    try {
      const r = await fetch('/assets/plugin-ui/keanwise-rules.json?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) rules = await r.json();
    } catch {}

    const res = await rpc('SCAN_ACTIVE_TAB', { rules, calibratedTerm });
    if (!res || !res.ok) {
      setStatus(res?.message || '请打开 KeanWISE（美方课表/成绩）或温肯中方教务系统（My Class Schedule）后再点开插件。', res?.warn ? 'warn' : '');
      return;
    }
    const data = res.data || {};
    if (data.mode === 'US' && data.recognized === false) {
      setStatus('请先进入 KeanWISE 的 Plan & Schedule 或 Grades 页面。', 'warn');
      return;
    }
    if (data.mode === 'CHINA' && data.recognized === false) {
      setStatus('请先在温肯教务系统进入 My Class Schedule（我的课表）页面。', 'warn');
      return;
    }
    if (!Array.isArray(data.courses) || !data.courses.length) {
      if (data.mode === 'CHINA' && data.isCccReport) {
        setStatus('当前 CCC 报告尚无在修/已修记录，请切换至 My Class Schedule（我的课表）页面同步。');
      } else {
        setStatus('当前页面未识别到课程记录。');
      }
      return;
    }
    renderChecklist(data);
  }

  async function confirmImport() {
    if (importing) return;
    const selected = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]:checked'))
      .map((cb) => extractedCourses[Number(cb.dataset.idx)])
      .filter(Boolean);
    if (!selected.length) return;

    importing = true;
    showResult('');
    updateSelectionUI();

    try {
      const syncRes = await rpc('SYNC_TO_GPAWAY', {
        mode: extractedData?.mode || 'US',
        cohort: gpawayCohort,
        currentTerm: (calibratedTerm && calibratedTerm.label) || extractedData?.currentTerm || '',
        courses: selected
      });

      if (!syncRes || !syncRes.ok) {
        if (syncRes && syncRes.error === 'not_logged_in') {
          showUnauth('请先完成平台端登录');
          return;
        }
        throw new Error(syncRes?.error || '服务器同步失败');
      }

      if (syncRes.serverSynced === false) {
        showResult(`已写入本机 ${syncRes.imported} 门，云端待确认`, true);
        return;
      }

      showResult(`导入完成 · 已实时同步 ${syncRes.imported} 门课程至云端`);
    } catch (err) {
      showResult('同步失败：' + String(err?.message || '请重试'), true);
    } finally {
      importing = false;
      updateSelectionUI();
    }
  }

  selectAllBtn.addEventListener('click', () => {
    const boxes = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]'));
    const allChecked = boxes.every((b) => b.checked);
    boxes.forEach((b) => { b.checked = !allChecked; });
    showResult('');
    updateSelectionUI();
  });

  checklistEl.addEventListener('scroll', updateScrollFade, { passive: true });
  btnConfirm.addEventListener('click', () => confirmImport());

  new ResizeObserver(notifyHeight).observe(shellEl);

  (async () => {
    showUnauth('正在验证平台端登录状态…');
    const auth = await rpc('CHECK_AUTH');
    if (!auth || !auth.loggedIn) {
      showUnauth('请先完成平台端登录');
      return;
    }
    gpawayCohort = Number(auth.enrollmentYear) || null;
    gpawayCurrentTerm = auth.currentTerm || null;
    calibratedTerm = computeCalibratedTerm(gpawayCohort, gpawayCurrentTerm);
    const cohortTag = gpawayCohort ? ` · ${gpawayCohort} 级` : '';
    authInfo.textContent = `${auth.account || '已登录'}${cohortTag}`;
    showMain();
    await scanCurrentPage();
  })();
})();
