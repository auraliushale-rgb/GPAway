(() => {
  'use strict';

  /* ==========================================================================
     KeanWISE (Ellucian Colleague Self-Service) — live-verified read-only reader
     Distinguishes 4 states accurately across Plan & Schedule, Grades, Timeline:
       - COMPLETED              (final grade posted)
       - IN_PROGRESS            ("Registered" in current active term)
       - REGISTERED_NOT_STARTED ("Registered, but not started" / future registered)
       - PLANNED                ("Planned" or "Waitlisted" -> GPAway 计划中)
     ========================================================================== */

  const FINAL_GRADE_RE = /^(A-|A|B\+|B-|B|C\+|C-|C|D\+|D-|D|F|P|S|U|W|AU|CR|NC|IP|I)$/;
  const SEASON_NAME = { FA: 'Fall', WI: 'Winter', SP: 'Spring', SU: 'Summer' };
  const STATE_PRIORITY = { COMPLETED: 4, IN_PROGRESS: 3, REGISTERED_NOT_STARTED: 2, PLANNED: 1 };

  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

  function termFromCode(s) {
    const m = String(s || '').match(/(20\d{2})(FA|WI|SP|SU)/i);
    return m ? m[1] + ' ' + SEASON_NAME[m[2].toUpperCase()] : '';
  }

  function termFromText(text) {
    const t = clean(text);
    let m = t.match(/\b(Fall|Spring|Summer|Winter)\s*(20\d{2})\b/i);
    if (m) return m[2] + ' ' + m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    m = t.match(/\b(20\d{2})\s*(Fall|Spring|Summer|Winter)\b/i);
    if (m) return m[1] + ' ' + m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase();
    return '';
  }

  function codeFromTitle(text) {
    const m = clean(text).toUpperCase().match(/\b([A-Z]{2,5})[\s*-]?(\d{4}[A-Z]?)\b/);
    return m ? m[1] + ' ' + m[2] : '';
  }

  function parseDateRange(text) {
    const m = clean(text).match(/(\d{1,2})\/(\d{1,2})\/(20\d{2})\s*(?:-|to|–|—)\s*(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
    if (!m) return null;
    const start = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]), 0, 0, 0, 0);
    const end = new Date(Number(m[6]), Number(m[4]) - 1, Number(m[5]), 23, 59, 59, 999);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    return { start, end };
  }

  function isFutureTerm(termStr, now = new Date()) {
    const m = String(termStr || '').match(/\b(20\d{2})\s*(Fall|Spring|Summer|Winter)\b/i);
    if (!m) return false;
    const yr = Number(m[1]);
    const s = m[2].toLowerCase();
    const approxStart = s === 'winter'
      ? new Date(yr, 0, 1)
      : s === 'spring'
        ? new Date(yr, 1, 1)
        : s === 'summer'
          ? new Date(yr, 5, 1)
          : new Date(yr, 7, 15);
    return now < approxStart;
  }

  function classifyByDateRange(range, termStr, now = new Date()) {
    if (range) {
      if (now < range.start) return 'REGISTERED_NOT_STARTED';
      if (now >= range.start && now <= range.end) return 'IN_PROGRESS';
      return 'IN_PROGRESS';
    }
    return isFutureTerm(termStr, now) ? 'REGISTERED_NOT_STARTED' : 'IN_PROGRESS';
  }

  function addCourse(found, code, term, grade, state, fromTimeline = false) {
    if (!code) return;
    const normState = grade ? 'COMPLETED' : (state || 'IN_PROGRESS');
    const key = (term || '') + '|' + code;
    const prev = found.get(key);
    if (!prev) {
      found.set(key, { code, term: term || '', grade: grade || '', state: normState });
      return;
    }
    if (!prev.grade && grade) {
      prev.grade = grade;
      prev.state = 'COMPLETED';
      return;
    }
    if (fromTimeline) return;
    if (!prev.grade && normState) {
      const prevPri = STATE_PRIORITY[prev.state] || 0;
      const nextPri = STATE_PRIORITY[normState] || 0;
      if (nextPri > prevPri) prev.state = normState;
    }
  }

  /* ---------- Plan & Schedule tab ---------- */
  function readBannerLabel(card) {
    const direct = card.querySelector('span[id^="status-banner-"]');
    if (direct && clean(direct.textContent)) return clean(direct.textContent);
    const banner = card.querySelector('div[data-bind*="courseBannerStyle"] span.esg-icon__label, [class*="sectionbanner"] span.esg-icon__label');
    if (banner && clean(banner.textContent)) return clean(banner.textContent);
    return '';
  }

  function cardStatus(card, termStr, now = new Date()) {
    const classes = [];
    card.querySelectorAll('[class*="schedule-listitem-"]').forEach(el => {
      String(el.className || '').split(/\s+/).forEach(c => {
        const m = c.match(/^schedule-listitem-([a-z]+?)section(banner)?$/i);
        if (m) classes.push(m[1].toLowerCase());
      });
    });
    const label = readBannerLabel(card);

    if (/^(dropped|withdrawn|cancel)/i.test(label) || classes.some(c => /drop|withdraw|cancel/.test(c))) {
      return 'dropped';
    }
    if (/^waitlist/i.test(label) || classes.some(c => /waitlist/.test(c))) {
      return 'PLANNED';
    }
    if (/^(planned|not registered)/i.test(label) || classes.some(c => /planned|notregistered/.test(c))) {
      return 'PLANNED';
    }
    if (card.querySelector('input[id^="register-section-"], [id^="removecourse-"]')) {
      return 'PLANNED';
    }
    if (/registered\s*,\s*but\s*not\s*started/i.test(label) || /not\s*started/i.test(label)) {
      return 'REGISTERED_NOT_STARTED';
    }
    if (/^completed/i.test(label) || classes.some(c => /completed/.test(c))) {
      return 'COMPLETED';
    }
    if (/^(registered|enrolled|in progress)/i.test(label) || classes.some(c => /registered|enrolled|taken|inprogress/.test(c))) {
      const range = parseDateRange(card.textContent);
      return classifyByDateRange(range, termStr, now);
    }
    return 'unknown';
  }

  function scheduleTermFor(card) {
    const holder = card.closest('[id^="plan-list"]');
    const t = holder ? termFromCode(holder.id) : '';
    if (t) return t;
    const creditSpan = document.querySelector('span[id$="-enrolled-credits-ceus"], span[id$="-planned-credits-ceus"]');
    if (creditSpan) {
      const ct = termFromCode(creditSpan.id);
      if (ct) return ct;
    }
    const label = document.querySelector('#schedule-activeterm-text, [id*="activeterm" i], .schedule-term-title');
    return label ? termFromText(label.textContent) : '';
  }

  function readSchedule(found, now = new Date()) {
    const cards = document.querySelectorAll('li.schedule-listitem');
    let currentTerm = '';
    cards.forEach(card => {
      const term = scheduleTermFor(card);
      const status = cardStatus(card, term, now);
      if (status !== 'IN_PROGRESS' && status !== 'REGISTERED_NOT_STARTED' && status !== 'PLANNED' && status !== 'COMPLETED') return;
      const title = card.querySelector('.schedule-listitem-header-title');
      const code = codeFromTitle(title ? title.textContent : '');
      if (!code) return;
      addCourse(found, code, term, '', status, false);
      if (status === 'IN_PROGRESS' && term && !currentTerm) currentTerm = term;
    });
    return { cards: cards.length, currentTerm };
  }

  /* ---------- Grades page ---------- */
  function gradeTableHeaderText(table) {
    const labelledBy = table.getAttribute('aria-labelledby');
    if (labelledBy) {
      const txt = clean(document.getElementById(labelledBy)?.textContent);
      if (txt) return txt;
    }
    const li = table.closest('li[id^="Print_"]');
    if (li) {
      const titleSpan = li.querySelector('.esg-collapsible-group__title-text span, button.esg-collapsible-group__toggle');
      if (titleSpan && clean(titleSpan.textContent)) return clean(titleSpan.textContent);
      return clean(li.id.replace(/^Print_/, ''));
    }
    const cap = table.querySelector('caption');
    if (cap && clean(cap.textContent)) return clean(cap.textContent);
    let cur = table;
    for (let depth = 0; cur && depth < 8; depth++, cur = cur.parentElement) {
      let prev = cur.previousElementSibling;
      for (let s = 0; prev && s < 3; s++, prev = prev.previousElementSibling) {
        const txt = clean(prev.textContent);
        if (txt && txt.length <= 160 && termFromText(txt)) return txt;
      }
      const head = cur.querySelector(':scope > button, :scope > h2, :scope > h3, :scope > h4, :scope > summary, :scope > [class*="header" i]');
      if (head && !head.contains(table) && termFromText(head.textContent)) return clean(head.textContent);
    }
    return '';
  }

  function readGrades(found, now = new Date()) {
    const tables = document.querySelectorAll('table.student-grade-table, table[id^="student-grade-table"]');
    let rows = 0;
    let currentTerm = '';
    tables.forEach(table => {
      const headers = Array.from(table.querySelectorAll('thead th')).map(th => clean(th.textContent));
      const fgIdx = headers.findIndex(h => /final\s*grade/i.test(h));
      const headerTxt = gradeTableHeaderText(table);
      const term = termFromText(headerTxt);
      const termRange = parseDateRange(headerTxt);
      table.querySelectorAll('tbody tr').forEach(tr => {
        const tds = tr.querySelectorAll('td');
        if (!tds.length) return;
        const nameCell = tr.querySelector('td.student-grades-course-name') || tds[0];
        const code = codeFromTitle(nameCell.querySelector('p')?.textContent || nameCell.textContent);
        if (!code) return;
        const fgCell = tr.querySelector('td[class*="final" i], td[headers^="FinalGrade" i], td[headers^="CourseFinalGrade" i]') || (fgIdx >= 0 ? tds[fgIdx] : null);
        const g = clean(fgCell?.textContent).toUpperCase();
        const grade = FINAL_GRADE_RE.test(g) && g !== 'IP' && g !== 'I' ? g : '';
        const rowRange = parseDateRange(nameCell.textContent) || termRange;
        const state = grade ? 'COMPLETED' : classifyByDateRange(rowRange, term, now);
        addCourse(found, code, term, grade, state, false);
        rows++;
        if (state === 'IN_PROGRESS' && term && rowRange && now >= rowRange.start && now <= rowRange.end) {
          currentTerm = term;
        }
      });
    });
    return { tables: tables.length, rows, currentTerm };
  }

  /* ---------- Timeline tab (distinguishes registered ✓ vs waitlisted/planned accurately) ---------- */
  function readTimeline(found, now = new Date()) {
    const terms = document.querySelectorAll('li.dp-termouter');
    let count = 0;
    let currentTerm = '';
    terms.forEach(li => {
      const anchor = li.querySelector('a[id]');
      const term = termFromCode(anchor ? anchor.id : '') || termFromText(li.querySelector('.dp-termheader')?.textContent);
      li.querySelectorAll('.dp-coursebubble-complete, .dp-coursebubble-planned, [class*="dp-coursebubble"]').forEach(bubble => {
        const link = bubble.querySelector('.dp-planneditemlink, a[id^="timeline-schedule-listitem-header-"]');
        const code = codeFromTitle(link ? link.textContent : '');
        if (!code) return;

        const gradeDisplay = clean(bubble.querySelector('.dp-gradedisplay, span[id^="display-grade-"]')?.textContent);
        const gradeUpper = gradeDisplay.toUpperCase();
        const warningTxt = clean(bubble.querySelector('.dp-warning-bubble, [class*="warning"]')?.textContent);
        const isWaitlisted = /waitlist/i.test(warningTxt) || /\bwaitlisted\b/i.test(clean(bubble.textContent));

        // 1. Final grade posted -> COMPLETED
        if (FINAL_GRADE_RE.test(gradeUpper) && gradeUpper !== 'IP' && gradeUpper !== 'I') {
          addCourse(found, code, term, gradeUpper, 'COMPLETED', true);
          count++;
          return;
        }
        // 2. Waitlisted -> PLANNED
        if (isWaitlisted) {
          addCourse(found, code, term, '', 'PLANNED', true);
          count++;
          return;
        }
        // 3. Registered (Timeline shows checkmark "✓" or .dp-coursebubble-complete)
        const hasCheckmark = /[✓✔]/.test(gradeDisplay) || bubble.classList.contains('dp-coursebubble-complete');
        if (hasCheckmark) {
          const state = isFutureTerm(term, now) ? 'REGISTERED_NOT_STARTED' : 'IN_PROGRESS';
          addCourse(found, code, term, '', state, true);
          if (state === 'IN_PROGRESS' && term && !currentTerm) currentTerm = term;
          count++;
          return;
        }
        // 4. Planned only -> PLANNED
        addCourse(found, code, term, '', 'PLANNED', true);
        count++;
      });
    });
    return { terms: terms.length, count, currentTerm };
  }

  function extractUSRegisteredCourses(now = new Date()) {
    const found = new Map();
    const schedule = readSchedule(found, now);
    const grades = readGrades(found, now);
    const timeline = readTimeline(found, now);
    const recognized = schedule.cards > 0 || grades.tables > 0 || timeline.terms > 0;
    const courses = Array.from(found.values());
    const currentTerm = schedule.currentTerm || grades.currentTerm || timeline.currentTerm || '';
    const counts = {
      completed: courses.filter(c => c.state === 'COMPLETED').length,
      inProgress: courses.filter(c => c.state === 'IN_PROGRESS').length,
      notStarted: courses.filter(c => c.state === 'REGISTERED_NOT_STARTED').length,
      planned: courses.filter(c => c.state === 'PLANNED').length
    };
    return {
      mode: 'US',
      recognized,
      currentTerm,
      counts,
      stats: { schedule, grades, timeline },
      courses
    };
  }

  function extractChinaCourses() {
    return { mode: 'CHINA', recognized: false, currentTerm: '', counts: {}, stats: {}, courses: [] };
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'KEANWISE_EXTRACT') {
        try {
          const isWkuChina = /wku\.edu\.cn/i.test(location.hostname);
          sendResponse({ ok: true, data: isWkuChina ? extractChinaCourses() : extractUSRegisteredCourses() });
        } catch (err) {
          sendResponse({ ok: false, error: String(err?.message || err) });
        }
        return true;
      }
    });
  }

  if (typeof window !== 'undefined') window.__gpawayExtractUS = extractUSRegisteredCourses;
})();
