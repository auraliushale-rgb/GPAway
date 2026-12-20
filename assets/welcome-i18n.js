(() => {
  'use strict';

  const i18n = window.GPAwayI18n;
  if (!i18n) return;

  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
  const savedHtml = new Map();
  const savedText = new Map();
  const savedAttrs = new Map();

  function captureHtml(el) {
    if (el && !savedHtml.has(el)) savedHtml.set(el, el.innerHTML);
  }
  function captureText(el) {
    if (el && !savedText.has(el)) savedText.set(el, el.textContent);
  }
  function captureAttr(el, attr) {
    if (!el) return;
    let map = savedAttrs.get(el);
    if (!map) { map = {}; savedAttrs.set(el, map); }
    if (!(attr in map)) map[attr] = el.getAttribute(attr);
  }
  function setHtml(el, html) {
    if (!el) return;
    captureHtml(el);
    el.innerHTML = html;
  }
  function setText(el, text) {
    if (!el) return;
    captureText(el);
    el.textContent = text;
  }
  function setAttr(el, attr, val) {
    if (!el) return;
    captureAttr(el, attr);
    el.setAttribute(attr, val);
  }
  function restoreAll() {
    for (const [el, html] of savedHtml) el.innerHTML = html;
    for (const [el, txt] of savedText) el.textContent = txt;
    for (const [el, attrs] of savedAttrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null) el.removeAttribute(k);
        else el.setAttribute(k, v);
      }
    }
  }

  let origTitle = document.title;

  function applyEnglish() {
    document.title = 'GPAway — Academic Planning & GPA Tracker for Wenzhou-Kean';

    // Header navigation & controls
    const hLinks = qsa('header.site-header .header-nav a');
    const hLabels = ['Courses', 'Minors', 'Sync', 'GPA', 'AI', 'Privacy'];
    hLinks.forEach((a, i) => { if (hLabels[i]) setText(a, hLabels[i]); });
    setAttr(qs('header.site-header .header-nav'), 'aria-label', 'Primary Navigation');
    setText(qs('header.site-header .header-link'), 'Privacy Portal');
    setText(qs('header.site-header .pill'), 'Get Started');

    // Floating dock
    const dock = qs('#floating-dock');
    if (dock) setAttr(dock, 'aria-label', 'Quick Navigation');
    const dockFull = ['Courses', 'Minors', 'Sync', 'GPA', 'AI', 'Privacy'];
    const dockShort = ['Courses', 'Minors', 'Sync', 'GPA', 'AI', 'Privacy'];
    qsa('#floating-dock a[href^="#"]').forEach((a, i) => {
      if (!dockFull[i]) return;
      setAttr(a, 'aria-label', dockFull[i]);
      setText(qs('.dock-full', a), dockFull[i]);
      setText(qs('.dock-short', a), dockShort[i]);
    });
    setText(qs('#floating-dock .dock-cta'), 'Start');

    // Hero section
    const heroSpans = qsa('.hero-headline > span');
    setText(heroSpans[0], 'Four Years of Courses, GPA & Grad Prep');
    setText(heroSpans[1], 'All in One Place');
    setText(qs('.hero-cta-primary'), 'Get Started');
    setText(qs('.hero-cta-secondary'), 'Explore Features');
    setText(qs('.hero-note'), 'Currently available at Wenzhou-Kean University — coming to more universities soon.');

    // Intro (#features) — preserve see-beyond-cn.svg calligraphy untouched!
    setHtml(
      qs('#features > p'),
      'Built for Wenzhou-Kean University students to plan four years of coursework and track GPA<sup class="fn"><a href="#fn-1" aria-label="Note 1">1</a></sup>. Degree plans, dual-campus courses, minors, automatic extension sync, what-if GPA forecasts, and GPAway AI — all in one workspace.'
    );
    const metrics = qsa('#features .metric');
    if (metrics[0]) {
      setText(qs('span', metrics[0]), 'Majors & Tracks');
      setHtml(qs('small', metrics[0]), '4-year plans & official PDFs<sup class="fn"><a href="#fn-2" aria-label="Note 2">2</a></sup>');
    }
    if (metrics[1]) {
      setText(qs('span', metrics[1]), 'Dual-Campus Minors');
      setText(qs('small', metrics[1]), 'WKU 20 · Kean USA 54');
    }
    if (metrics[2]) {
      setText(qs('span', metrics[2]), 'U.S. Course Codes');
      setText(qs('small', metrics[2]), 'Wenzhou 471 · Union 4,551');
    }
    if (metrics[3]) {
      setText(qs('span', metrics[3]), 'Chinese-Side Courses');
      setText(qs('small', metrics[3]), 'Gen Studies 20 · PE 19 · Arts 29');
    }

    // Section 01: Course Guide (#courses) — official English course titles from catalog
    setText(qs('#courses .eyebrow'), '01  Course Guide');
    setHtml(qs('#courses h2'), 'What comes before your<br>next Finance course?');
    setText(
      qs('#courses .copy-col > p'),
      'Search by course code or keyword to check prerequisites, corequisites, and recent term offerings. Expand any course below to see how the sequence connects.'
    );
    const cList = qsa('#courses .feature-list li');
    if (cList[0]) {
      setText(qs('strong', cList[0]), 'Cross-Campus View');
      setText(qs('span', cList[0]), 'Compare the same course code across Wenzhou-Kean and Kean USA — credits, prerequisites, and term history — before planning an exchange semester.');
    }
    if (cList[1]) {
      setText(qs('strong', cList[1]), 'ESL & Track Grouping');
      setText(qs('span', cList[1]), 'U.S. courses are organized by level with non-credit ESL clearly separated. Chinese-side courses are sorted by General Studies, PE, and Arts with international student notes.');
    }
    setAttr(qs('#courses figure'), 'aria-label', 'WKU Finance prerequisite example');
    const finDetails = qsa('#courses details');
    const finData = [
      ['Corporate Finance I', '3 cr', '3 credits · Prerequisites: Principles of Economics I & II, Principles of Accounting I (ACCT 2200), and MATH 1044 or MATH 1054.'],
      ['Corporate Finance II', '3 cr', '3 credits · Prerequisite: FIN 3310. Unlocks Investments (FIN 4300).'],
      ['Investments', '3 cr', '3 credits · Prerequisite: FIN 3311, or permission of instructor, Finance Coordinator, or Executive Director.'],
      ['Financial Institutions & Markets', '3 cr', '3 credits · Prerequisite: FIN 3310. Shares the same prerequisite foundation as Corporate Finance II.']
    ];
    finDetails.forEach((d, i) => {
      if (!finData[i]) return;
      setText(qs('.course-title', d), finData[i][0]);
      setText(qs('.course-credit', d), finData[i][1]);
      setText(qs('p', d), finData[i][2]);
    });

    // Section 02: Curriculum & Minors (#minor)
    setAttr(qs('#minor figure'), 'aria-label', 'Math minor credit breakdown');
    setText(qs('#ring-caption'), 'Total Minor Credits');
    const legendBtns = qsa('#minor .legend-btn');
    if (legendBtns[0]) {
      const dot = qs('.legend-dot', legendBtns[0]);
      captureHtml(legendBtns[0]);
      legendBtns[0].replaceChildren(dot, document.createTextNode('Required 8 cr'));
    }
    if (legendBtns[1]) {
      const dot = qs('.legend-dot', legendBtns[1]);
      captureHtml(legendBtns[1]);
      legendBtns[1].replaceChildren(dot, document.createTextNode('Electives 12 cr'));
    }
    setText(qs('#minor .eyebrow'), '02  Plans & Minors');
    setHtml(qs('#minor h2'), 'How does a Math minor<br>allocate credits?');
    setText(
      qs('#minor .copy-col > p'),
      'The WKU Math minor requires 20 credits: 2 required calculus courses (8 cr) plus 12 credits of electives (MATH 2000+ level, with at least 6 credits at the 3000+ level). Open any major or minor plan to see credits earned and courses still remaining.'
    );
    const mList = qsa('#minor .feature-list li');
    if (mList[0]) {
      setText(qs('strong', mList[0]), 'Three-State Tracking');
      setText(qs('span', mList[0]), 'Separates completed, in-progress, and planned coursework across both U.S. and Chinese tracks to prevent missed prerequisites or double-counting.');
    }
    if (mList[1]) {
      setText(qs('strong', mList[1]), 'Official Degree Plans');
      setText(qs('span', mList[1]), 'Covers 21 undergraduate majors, 20 WKU minors, and 54 Kean USA minors alongside the Gen Ed list and original PDFs for quick catalog verification.');
    }

    // Section 03: Course Sync (#sync)
    setText(qs('#sync .eyebrow'), '03  Course Sync');
    setHtml(qs('#sync h2'), 'One browser extension,<br>automatic schedule sync');
    setHtml(
      qs('#sync .copy-col > p'),
      'No manual entry or copy-pasting text. Install the companion browser extension from Settings → Course Sync<sup class="fn"><a href="#fn-3" aria-label="Note 3">3</a></sup>, open KeanWISE or the WKU portal, and click the icon to detect new enrollments, posted grades, and drops — then check to sync.'
    );
    const sList = qsa('#sync .feature-list li');
    if (sList[0]) {
      setText(qs('strong', sList[0]), 'Smart Status Matching');
      setText(qs('span', sList[0]), 'Uses your entry year and active term to tell in-progress, upcoming registered, graded, and dropped courses apart — surfacing only what changed.');
    }
    if (sList[1]) {
      setText(qs('strong', sList[1]), 'No Password Shared');
      setText(qs('span', sList[1]), 'One extension supports Chrome, Edge, and Firefox. It reads only the currently open portal tab when you click — never asking for your school credentials.');
    }
    setAttr(qs('#sync figure'), 'aria-label', 'Course sync extension preview');
    setAttr(qs('#sync .sync-tabs'), 'aria-label', 'Switch sync preview');
    const syncTabs = qsa('#sync .sync-tab');
    setText(syncTabs[0], 'KeanWISE (U.S.)');
    setText(syncTabs[1], 'WKU Portal (CN)');
    setText(qs('#sync-status'), '3 updates detected');

    const syncUsRows = qsa('#sync-us .sync-row');
    const usData = [
      ['Corporate Finance II', '2026 Fall · In Progress', 'Added'],
      ['Financial Institutions & Markets', '2026 Spring · A', 'Grade Updated'],
      ['General Psychology', '2026 Spring · A', 'Up to Date']
    ];
    syncUsRows.forEach((r, i) => {
      if (!usData[i]) return;
      setText(qs('.sync-row-name', r), usData[i][0]);
      setText(qs('.sync-row-meta', r), usData[i][1]);
      setText(qs('.sync-tag', r), usData[i][2]);
    });
    const syncCnRows = qsa('#sync-china .sync-row');
    const cnData = [
      ['Arguing and Thinking', 'General Studies · Grade A', 'Grade Updated'],
      ['Situation and Policies', 'General Studies · In Progress', 'Added'],
      ['Social Concerns', 'General Studies · Completed', 'Up to Date']
    ];
    syncCnRows.forEach((r, i) => {
      if (!cnData[i]) return;
      setText(qs('.sync-row-name', r), cnData[i][0]);
      setText(qs('.sync-row-meta', r), cnData[i][1]);
      setText(qs('.sync-tag', r), cnData[i][2]);
    });
    const syncFoot = qs('#sync .sync-foot') || qs('#sync figure .lg-body > :last-child');
    if (syncFoot && syncFoot.children.length >= 2) {
      setHtml(syncFoot.children[0], 'Automatic detection · No text pasting<sup class="fn"><a href="#fn-8" aria-label="Note 8">8</a></sup>');
      setText(syncFoot.children[1], 'Review & sync to cloud');
    }

    // Section 04: Grades & GPA (#calculator)
    setText(qs('#calculator .eyebrow'), '04  Grades & GPA');
    setHtml(qs('#calculator h2'), 'How much does one grade<br>move your GPA?');
    setText(qs('#calculator .copy-col > p'), 'Try changing Corporate Finance II from B to A to see the instant lift on this sample semester.');
    const gList = qsa('#calculator .feature-list li');
    if (gList[0]) {
      setText(qs('strong', gList[0]), 'Dual-Track & Retakes');
      setText(qs('span', gList[0]), 'Supports U.S. 4.0 and Chinese weighted GPAs, retake grade replacement, and custom grade-point scales with live term and cumulative totals.');
    }
    if (gList[1]) {
      setText(qs('strong', gList[1]), 'What-If Forecasts');
      setHtml(qs('span', gList[1]), 'Built-in U.S. and Chinese what-if grades<sup class="fn"><a href="#fn-4" aria-label="Note 4">4</a></sup> let you preview hypothetical outcomes without ever overwriting your official transcript.');
    }
    setText(qs('#calculator .total-meta > span:first-child'), 'Sample Term GPA');
    const gradeRows = qsa('#calculator .grade');
    const gNames = [
      ['Corporate Finance II', 'FIN 3311 · 3 cr'],
      ['Financial Institutions & Markets', 'FIN 4310 · 3 cr'],
      ['General Psychology', 'PSY 1000 · 3 cr']
    ];
    gradeRows.forEach((r, i) => {
      if (!gNames[i]) return;
      setText(qs('.grade-name', r), gNames[i][0]);
      setText(qs('.grade-sub', r), gNames[i][1]);
      const btn = qs('button', r);
      const letter = qs('b', r)?.textContent || '';
      if (btn) setAttr(btn, 'aria-label', `${gNames[i][0]} · 3 credits, grade ${letter}`);
    });
    setText(qs('#calculator .calc-foot small'), 'Forecasts never modify official records.');
    setText(qs('#reset-gpa'), 'Reset Sample');

    // Section 05: GPAway AI (#ai)
    setAttr(qs('#ai figure'), 'aria-label', 'GPAway AI sample conversations');
    setAttr(qs('#ai .ai-tabs'), 'aria-label', 'Switch AI example scenario');
    const aiTabs = qsa('#ai .ai-tab');
    setText(aiTabs[0], 'Credits & GPA');
    setText(aiTabs[1], 'Major & Minor');
    setText(aiTabs[2], 'Grad Prereqs');
    setText(qs('#ai .ai-bar .gpa-delta'), 'Powered by DeepSeek');

    const aiCopy = {
      '#ai-progress': {
        q: 'Check my U.S. academic progress and show how this semester’s what-if grades shift my GPA.',
        a: 'Your current U.S. cumulative GPA is 3.67 with 72 credits earned, 15 in progress, and 33 remaining in your Finance plan. With 3 hypothetical grades applied (isolated from official records), your projected cumulative GPA rises to 3.74.',
        tags: ['Server Academic Snapshot', 'Isolated What-Ifs', 'DeepSeek V4.1 Flash']
      },
      '#ai-minor': {
        q: 'I’m a Finance major considering a WKU Math minor. Which required courses am I still missing?',
        a: 'Cross-checking your Finance plan against the WKU Math minor (20 cr): Calculus I is already in your major plan. You still need Calculus II plus 12 credits of MATH 2000+ electives (at least 6 cr at the 3000+ level). Confirm double-counting rules with your department.',
        tags: ['WKU Math Minor Plan', 'Dual-Campus Catalog', 'DeepSeek V4.1 Flash']
      },
      '#ai-grad': {
        q: 'I’m targeting a Master’s in Finance or Data Science. What WKU courses should I take to cover prerequisites?',
        a: 'Based on your completed and in-progress courses, prioritize calculus, linear algebra, probability & statistics, econometrics, and programming coursework to cover common quantitative prerequisites. Enable web search to check specific program admission thresholds.',
        tags: ['Grad Prereq Mapping', 'Public Web Search', 'DeepSeek V4 Pro']
      }
    };
    for (const [sel, d] of Object.entries(aiCopy)) {
      const p = qs(sel);
      if (!p) continue;
      setText(qs('.ai-q .ai-role', p), 'Question');
      setText(qs('.ai-q p', p), d.q);
      setText(qs('.ai-a .ai-role', p), 'GPAway AI');
      setText(qs('.ai-a p', p), d.a);
      qsa('.ai-tag', p).forEach((t, i) => { if (d.tags[i]) setText(t, d.tags[i]); });
    }
    const aiFoot = qs('#ai .calc-foot') || qs('#ai figure .lg-body > :last-child');
    if (aiFoot) {
      const smalls = qsa('small, span', aiFoot);
      if (smalls[0]) setText(smalls[0], '4 reasoning levels, web search & offline screenshot OCR.');
      if (smalls[1]) setText(smalls[1], 'Scoped to your account only');
    }

    setText(qs('#ai .eyebrow'), '05  GPAway AI');
    setHtml(qs('#ai .copy-col h2'), 'Powered by DeepSeek,<br>built around your degree');
    setHtml(
      qs('#ai .copy-col > p'),
      'GPAway AI runs on DeepSeek V4.1 Flash and DeepSeek V4 Pro<sup class="fn"><a href="#fn-5" aria-label="Note 5">5</a></sup> (both with four reasoning levels) plus optional public web search. Grounded in your degree plan, transcript, course catalog, and minors, it checks credit gaps, compares majors and minors, and maps graduate-program prerequisites to WKU courses<sup class="fn"><a href="#fn-6" aria-label="Note 6">6</a></sup>.'
    );
    const aList = qsa('#ai .feature-list li');
    if (aList[0]) {
      setText(qs('strong', aList[0]), 'Grounded Facts & Grad Prep');
      setText(qs('span', aList[0]), 'GPA and credit figures come strictly from your server-side academic snapshot and site catalog, clearly separating official grades from what-if simulations.');
    }
    if (aList[1]) {
      setText(qs('strong', aList[1]), 'Privacy Isolation');
      setText(qs('span', aList[1]), 'Analyzes only the signed-in account and refuses lookups by name or student ID. Transcript screenshots are OCR-parsed locally in the browser/server pipeline — raw images are never sent to the model.');
    }

    // Section 06: Cloud Sync & Privacy (#privacy)
    setText(qs('#privacy .eyebrow'), '06  Cloud Sync & Privacy');
    setHtml(qs('#privacy h2'), 'Privacy first —<br>your data stays yours');
    setText(
      qs('#privacy .trust-head > p'),
      'From sign-in to storage, GPAway minimizes data collection, enforces strict access isolation, and keeps viewing, exporting, and permanently deleting your records in your hands.'
    );
    const tCards = qsa('#privacy .trust-card');
    if (tCards[0]) {
      setText(qs('h3', tCards[0]), 'Cloud Sync & JSON Backup');
      setHtml(qs('p', tCards[0]), 'Once signed in<sup class="fn"><a href="#fn-8" aria-label="Note 8">8</a></sup>, schedules, grades, and term settings stay synced across desktop, tablet, and mobile. Export standard JSON backups anytime for offline archives or migration.');
    }
    if (tCards[1]) {
      setText(qs('h3', tCards[1]), 'Flexible Sign-In & TOTP 2FA');
      setText(qs('p', tCards[1]), 'Sign in with email, Google, or Microsoft. Standard TOTP two-factor authentication works seamlessly with Okta Verify, Google Authenticator, and Microsoft Authenticator.');
    }
    if (tCards[2]) {
      setText(qs('h3', tCards[2]), 'AI Training Boundary');
      setHtml(qs('p', tCards[2]), 'GPAway AI is completely optional. Unless you explicitly consent and enable analysis, your academic records and chat data are never used to train AI models<sup class="fn"><a href="#fn-7" aria-label="Note 7">7</a></sup>. When enabled, only minimized keywords and summaries are sent.');
    }
    if (tCards[3]) {
      setText(qs('h3', tCards[3]), 'Dedicated Privacy Portal');
      setHtml(qs('p', tCards[3]), 'Visit the <a href="https://privacy.gpaway.cn/">Privacy Portal</a> anytime to request a cloud data export, track export history, review recent sign-in logs, or permanently delete your account.');
    }

    // End CTA & Footer
    setText(qs('.end h2'), 'Start planning today');
    setText(qs('.end .pill'), 'Get Started');
    const fLinks = qsa('footer nav a');
    setText(fLinks[0], 'Terms of Service');
    setText(fLinks[1], 'Privacy Policy');

    // Footnotes (natural, clear English legal notes)
    setAttr(qs('#footnotes'), 'aria-label', 'Page notes and disclosures');
    setText(qs('.footnotes-eyebrow'), 'Notes');
    const fnTexts = [
      'GPAway is independently built and maintained by Wenzhou-Kean University students and is not affiliated with, endorsed by, or sponsored by Wenzhou-Kean University or Kean University. Figures and forecasts are for personal planning only; always confirm official registration, minor declarations, credits, and graduation audits with university systems.',
      'Degree plans, dual-campus minor requirements, 4,553 U.S. course codes, and 68 Chinese-side courses reflect the currently archived catalog snapshot. Applicable plans by entry year, actual term offerings, prerequisites, and seat availability may change — verify against current official catalogs before registering.',
      'The course sync extension is under continuous refinement and supports desktop Chrome, Edge, and Firefox. Because school portal layouts or endpoints can change periodically, please review each detected item before syncing and keep a JSON backup beforehand.',
      'What-if grades and homepage calculator examples are strictly for simulation and never overwrite official grade records. Default U.S. 4.0 and Chinese GPA scales can be customized in the main app; official transcripts govern special marks, retakes, and transfer credits.',
      'GPAway AI currently enables DeepSeek V4.1 Flash (with four reasoning levels) by default for signed-in users. DeepSeek V4 Pro is rolling out gradually in testing; available models, web search, and daily quotas reflect what is shown live in the app.',
      'Course recommendations, major/minor checks, and graduate-program prerequisite mapping in GPAway AI are continuously evolving and may contain omissions or inaccuracies. Always verify admission prerequisites, deadlines, and policies on official graduate admissions sites.',
      'GPAway AI is strictly optional; no academic data is sent to any AI provider when disabled. Only after you opt in and submit a question are minimized keywords, necessary academic summaries, and locally OCR-parsed course/grade pairs sent to DeepSeek. See our <a href="/legal/privacy">Privacy Policy</a> and DeepSeek platform docs for details.',
      'All courses, credit breakdowns, extension sync states, sample GPAs, and AI conversations on this page are illustrative examples and do not represent real student records. Cloud sync, GPAway AI, TOTP 2FA, and the Privacy Portal require a signed-in account.'
    ];
    fnTexts.forEach((html, i) => {
      const li = qs(`#fn-${i + 1} > span:last-child`);
      if (li) setHtml(li, html);
    });
  }

  function updateToggleLabel() {
    const btn = qs('#lang-toggle');
    if (!btn) return;
    if (i18n.isEn()) {
      btn.textContent = '中文';
      btn.setAttribute('aria-label', '切换为中文');
    } else {
      btn.textContent = 'EN';
      btn.setAttribute('aria-label', 'Switch to English');
    }
  }

  function render() {
    if (i18n.isEn()) {
      applyEnglish();
    } else {
      restoreAll();
      document.title = origTitle;
    }
    updateToggleLabel();
    window.dispatchEvent(new Event('resize'));
  }

  const toggle = qs('#lang-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => i18n.toggleLang());
  }
  window.addEventListener('gpaway:langchange', render);
  render();
})();
