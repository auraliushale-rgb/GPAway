(() => {
  'use strict';

  const COHORT_KEY = 'gpaway_student_cohort_year';
  const GRADE_NAMES = ['大一', '大二', '大三', '大四'];

  const shell = document.getElementById('shell');
  const cohortSel = document.getElementById('cohort-year');
  const statusEl = document.getElementById('status');
  const outputReveal = document.getElementById('output-reveal');
  const outputEl = document.getElementById('sync-output');
  const btnRead = document.getElementById('btn-read');
  const btnCopy = document.getElementById('btn-copy');
  const btnClose = document.getElementById('btn-close');

  let generatedText = '';
  let lastExtracted = null;

  function resolveTermLabel(termStr, cohortYear) {
    const m = String(termStr || '').match(/\b(20\d{2})\s*(Fall|Spring|Summer|Winter)\b/i);
    if (!m || !cohortYear) return termStr;
    const yr = parseInt(m[1], 10);
    const s = m[2].toUpperCase();
    let acadYear = yr;
    let seasonCn = '秋季';
    if (s.startsWith('WI')) { acadYear = yr - 1; seasonCn = '冬季'; }
    else if (s.startsWith('SP')) { acadYear = yr - 1; seasonCn = '春季'; }
    else if (s.startsWith('SU')) { acadYear = yr - 1; seasonCn = '夏季'; }
    const idx = Math.max(0, Math.min(3, acadYear - cohortYear));
    return `${termStr} (${GRADE_NAMES[idx]}·${seasonCn})`;
  }

  function formatSyncText(data, cohortYear) {
    const courses = Array.isArray(data?.courses) ? data.courses : [];
    if (!courses.length) return '';

    if (data.mode === 'CHINA') {
      const lines = ['[GPAWAY-CHINA-SYNC]'];
      if (cohortYear) lines.push('COHORT: ' + cohortYear);
      for (const c of courses) {
        const grade = c.grade ? String(c.grade).trim() : '-';
        lines.push(c.code + ' | ' + grade);
      }
      return lines.join('\n');
    }

    const groups = new Map();
    for (const c of courses) {
      const term = (c.term || data.term || 'UNKNOWN').trim();
      if (!groups.has(term)) groups.set(term, []);
      groups.get(term).push(c);
    }

    const lines = ['[GPAWAY-KEANWISE-SYNC]'];
    if (cohortYear) lines.push('COHORT: ' + cohortYear);
    if (data.currentTerm) {
      lines.push('CURRENT_TERM: ' + resolveTermLabel(data.currentTerm, cohortYear));
    }
    for (const [term, list] of groups.entries()) {
      if (term && term !== 'UNKNOWN') {
        lines.push('TERM: ' + resolveTermLabel(term, cohortYear));
      }
      for (const c of list) {
        const grade = c.grade ? String(c.grade).trim().toUpperCase() : '-';
        const state = c.state || (grade !== '-' ? 'COMPLETED' : 'IN_PROGRESS');
        lines.push(`${c.code} | ${grade} | ${state}`);
      }
    }
    return lines.join('\n');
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

  chrome.storage?.local?.get([COHORT_KEY]).then((res) => {
    if (res && res[COHORT_KEY]) {
      cohortSel.value = String(res[COHORT_KEY]);
      setStatus(`当前：${cohortSel.value} 级 · 点击下方按钮读取已注册课程。`);
    }
  }).catch(() => {});

  cohortSel.addEventListener('change', () => {
    const val = cohortSel.value;
    if (val) {
      try { chrome.storage.local.set({ [COHORT_KEY]: val }); } catch {}
      if (lastExtracted) {
        generatedText = formatSyncText(lastExtracted, parseInt(val, 10));
        outputEl.value = generatedText;
        setStatus(`已按 ${val} 级更新学期映射：`, 'ok');
      } else {
        setStatus(`已设为 ${val} 级，请点击下方按钮读取已注册课程。`);
      }
    }
  });

  btnClose.addEventListener('click', closeSmoothly);

  btnRead.addEventListener('click', async () => {
    const cohortVal = parseInt(cohortSel.value, 10);
    if (!cohortVal) {
      setStatus('请先选择你是哪一级（入学年份），以便准确区分大一至大四。', 'warn');
      cohortSel.focus();
      return;
    }

    setStatus('正在读取当前页已注册课程…');
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) { setStatus('无法获取当前标签页。'); return; }
      const url = tab.url || '';
      const isUS = /(kean\.edu|elluciancloud\.com)/i.test(url);
      const isCN = /wku\.edu\.cn/i.test(url);
      if (!isUS && !isCN) {
        setStatus('请先打开 KeanWISE 或 WKU Campus 课表/成绩页面。');
        return;
      }
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'KEANWISE_EXTRACT' });
      if (!res || !res.ok) throw new Error(res?.error || '读取失败');
      const courses = res.data?.courses || [];
      if (isUS && res.data && res.data.recognized === false) {
        outputReveal.classList.add('is-collapsed');
        btnCopy.disabled = true;
        setStatus('请打开 KeanWISE 的 Plan & Schedule 或 Grades 页面后再读取。', 'warn');
        return;
      }
      if (!courses.length) {
        outputReveal.classList.add('is-collapsed');
        btnCopy.disabled = true;
        const w = res.data?.counts?.waitlisted || 0;
        const p = res.data?.counts?.planned || 0;
        const extra = (w || p) ? `（已排除 ${p ? p + ' 门 Planned' : ''}${p && w ? '、' : ''}${w ? w + ' 门 Waitlisted' : ''}）` : '（Planned / Waitlisted 课程不计入）';
        setStatus(isCN
          ? '中方课程读取正在适配中，暂不可用。'
          : `当前页没有已注册的课程${extra}。`);
        return;
      }
      lastExtracted = res.data;
      generatedText = formatSyncText(res.data, cohortVal);
      outputEl.value = generatedText;
      outputReveal.classList.remove('is-collapsed');
      btnCopy.disabled = false;
      const label = res.data?.mode === 'CHINA' ? '中方' : '美方';
      const c = res.data?.counts || {};
      const parts = [];
      if (c.inProgress) parts.push(`${c.inProgress} 门在读`);
      if (c.notStarted) parts.push(`${c.notStarted} 门已注册未开课`);
      if (c.completed) parts.push(`${c.completed} 门已出成绩`);
      if (c.planned) parts.push(`排除 ${c.planned} 门 Planned`);
      if (c.waitlisted) parts.push(`排除 ${c.waitlisted} 门候补`);
      const detail = parts.length ? `（${parts.join('，')}）` : '';
      setStatus(`已按 ${cohortVal} 级读取 ${courses.length} 门${label}课程${detail}：`, 'ok');
    } catch {
      setStatus('读取失败，请刷新页面后重试。');
    }
  });

  btnCopy.addEventListener('click', async () => {
    if (!generatedText) return;
    await navigator.clipboard.writeText(generatedText);
    setStatus('已复制', 'ok');
    closeSmoothly();
  });
})();
