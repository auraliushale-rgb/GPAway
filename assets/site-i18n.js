(() => {
  'use strict';

  const i18n = window.GPAwayI18n;
  if (!i18n) return;

  const isEn = () => i18n.isEn();
  const isZhHant = () => i18n.isZhHant?.() || i18n.getLang?.() === 'zh-Hant';
  const toTC = text => (i18n.toTraditional ? i18n.toTraditional(text) : text);

  const dict = i18n.DICT_EN || {};
  const EXTRA_EXACT = {
    'GPAway 协议中心 · 公开文档': 'GPAway Legal Center · Public Documents',
    'GPAway 服务条款': 'GPAway Terms of Service',
    'GPAway 隐私权政策': 'GPAway Privacy Policy',
    'GPAway 隐私门户 · 个人数据权利中心': 'GPAway Privacy Portal · Personal Data Center',
    '欢迎访问 GPAway隐私门户': 'Welcome to the GPAway Privacy Portal',
    '欢迎访问 GPAway 隐私门户': 'Welcome to the GPAway Privacy Portal',
    '个人数据权利中心': 'Personal Data Center',
    '公开文档': 'Public Documents',
    '返回 GPAway': 'Back to GPAway',
    'GPAway 是由温州肯恩大学学生构建、面向本校学生的独立学业规划平台，非学校官方系统。': 'GPAway is an independent academic planning platform built by Wenzhou-Kean University students for students, and is not an official university system.',
    'GPAway 是由温州肯恩大学学生构建、面向本校学生的独立学业规划平台，非学校官方系统。如您无法访问账号，可前往': 'GPAway is an independent academic planning platform built by Wenzhou-Kean University students for students, and is not an official university system. If you cannot access your account, visit the ',
    '和': ' and ',
    '简体中文': '简体中文',
    '繁體中文': '繁體中文'
  };
  const EXACT = Object.assign({}, dict.EXACT || {}, EXTRA_EXACT);
  const PATTERNS = [...(dict.PATTERNS || []), [/(\d[\d,]*(?:\.\d+)?)\s*元/g, '$1 CNY']];
  // Guard against single-character fragment replacements corrupting words like "门户" -> "courses户".
  const FRAGMENTS = (dict.FRAGMENTS || []).filter(([zh]) => zh && zh.length > 1);
  const CHINA_MAP = i18n.CHINA_TITLE_EN || {};
  const PLACEHOLDER_MAP = i18n.PLACEHOLDER_EN || {};
  const COLLEGE_MAP = i18n.COLLEGE_EN || {};
  const CATEGORY_MAP = i18n.CATEGORY_EN || {};
  const TEXT_MAP = i18n.TEXT_MAP_EN || {};
  const MAJOR_NAME_MAP = i18n.MAJOR_EN || {};

  const CJK_RE = /[\u4e00-\u9fff]/;
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'data-label'];

  function translateTextEn(raw) {
    if (!raw) return raw;
    if (/^[。；，、：]+$/.test(raw.trim())) {
      const trimmed = raw.trim();
      if (trimmed === '。') return '.';
      if (trimmed === '，') return ', ';
      if (trimmed === '：') return ': ';
      if (trimmed === '；') return '; ';
      if (trimmed === '、') return ', ';
    }
    if (!CJK_RE.test(raw)) return raw;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    const core = raw.trim();
    if (!core) return raw;

    if (EXACT[core]) return lead + EXACT[core] + trail;
    if (CHINA_MAP[core]) return lead + CHINA_MAP[core] + trail;
    if (PLACEHOLDER_MAP[core]) return lead + PLACEHOLDER_MAP[core] + trail;
    if (COLLEGE_MAP[core]) return lead + COLLEGE_MAP[core] + trail;
    if (CATEGORY_MAP[core]) return lead + CATEGORY_MAP[core] + trail;
    if (TEXT_MAP[core]) return lead + TEXT_MAP[core] + trail;
    if (MAJOR_NAME_MAP[core]) return lead + MAJOR_NAME_MAP[core] + trail;

    for (const [re, rep] of PATTERNS) {
      if (re.test(core)) {
        const replaced = core.replace(re, rep);
        if (!CJK_RE.test(replaced)) return lead + replaced + trail;
        let s = replaced;
        for (const [zh, en] of FRAGMENTS) {
          if (s.includes(zh)) s = s.split(zh).join(en);
        }
        return lead + cleanPunctuation(s) + trail;
      }
    }

    let s = core;
    let changed = false;
    for (const [zh, en] of FRAGMENTS) {
      if (s.includes(zh)) {
        s = s.split(zh).join(en);
        changed = true;
      }
    }
    if (changed) {
      s = cleanPunctuation(s);
      return lead + s + trail;
    }

    return raw;
  }

  function translateText(raw) {
    if (isEn()) return translateTextEn(raw);
    if (isZhHant()) return toTC(raw);
    return raw;
  }

  function cleanPunctuation(s) {
    if (CJK_RE.test(s)) return s;
    return s
      .replace(/：/g, ': ')
      .replace(/，/g, ', ')
      .replace(/。/g, '. ')
      .replace(/、/g, ', ')
      .replace(/；/g, '; ')
      .replace(/（/g, ' (')
      .replace(/）/g, ')')
      .replace(/「/g, '"')
      .replace(/」/g, '"')
      .replace(/《/g, '')
      .replace(/》/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:)])/g, '$1')
      .trim();
  }

  function shouldSkip(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') return true;
    if (el.closest?.('[data-i18n-skip], .intro-calligraphy, .gp-lang-wrap, .gp-lang-switch')) return true;
    return false;
  }

  const visitedText = new WeakMap();
  const visitedAttrs = new WeakMap();

  function translateAuthProviderLabels(root) {
    if (!root || root.nodeType !== 1) return;
    const nodes = root.matches?.('.auth-provider-label')
      ? [root]
      : [...(root.querySelectorAll?.('.auth-provider-label') || [])];
    for (const el of nodes) {
      const text = el.textContent.replace(/\s+/g, ' ').trim();
      if (isEn()) {
        if (/^使用\s*Google\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text) || /^Continue with Google\s+Continue$/i.test(text)) {
          el.textContent = 'Continue with Google';
        } else if (/^使用\s*Microsoft\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text) || /^Continue with Microsoft\s+Continue$/i.test(text)) {
          el.textContent = 'Continue with Microsoft';
        }
      } else if (isZhHant()) {
        if (/^使用\s*Google\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text)) {
          el.textContent = '使用 Google 繼續';
        } else if (/^使用\s*Microsoft\s*(?:继续|繼續|Continue|登录|登入)?$/i.test(text)) {
          el.textContent = '使用 Microsoft 繼續';
        }
      }
    }
  }

  function normalizeEnglishFootnotes(root) {
    if (!isEn() || !root || root.nodeType !== 1) return;
    const targets = root.matches?.('.auth-footnote, .m-cta-terms, .subpage-footer')
      ? [root]
      : [...(root.querySelectorAll?.('.auth-footnote, .m-cta-terms, .subpage-footer') || [])];
    for (const el of targets) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue === 'and') n.nodeValue = ' and ';
        else if (n.nodeValue === '。') n.nodeValue = '.';
        else if (/Serviceand/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace('Serviceand', 'Service and ');
      }
    }
  }

  function translateAttrs(el) {
    if (!el || el.nodeType !== 1 || shouldSkip(el)) return;
    let cache = visitedAttrs.get(el);
    if (!cache) { cache = {}; visitedAttrs.set(el, cache); }

    for (const attr of ATTRS) {
      const av = el.getAttribute?.(attr);
      if (!av || cache[attr] === av || !CJK_RE.test(av)) continue;
      const next = translateText(av);
      if (next !== av) {
        cache[attr] = next;
        el.setAttribute(attr, next);
      } else {
        cache[attr] = av;
      }
    }

    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit')) {
      const val = el.value;
      if (val && cache.value !== val && CJK_RE.test(val)) {
        const next = translateText(val);
        if (next !== val) {
          cache.value = next;
          el.value = next;
        } else {
          cache.value = val;
        }
      }
    }
  }

  function translateTextNode(node) {
    if (shouldSkip(node)) return;
    const val = node.nodeValue;
    if (!val || visitedText.get(node) === val) return;
    if (!CJK_RE.test(val) && !(isEn() && val.trim() === '。')) return;
    const next = translateText(val);
    if (next !== val) {
      visitedText.set(node, next);
      node.nodeValue = next;
    } else {
      visitedText.set(node, val);
    }
  }

  function processElement(root) {
    if (!root || (!isEn() && !isZhHant())) return;
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1 || shouldSkip(root)) return;

    translateAuthProviderLabels(root);
    translateAttrs(root);

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) translateTextNode(node);
      else if (node.nodeType === 1) translateAttrs(node);
    }
    normalizeEnglishFootnotes(root);
  }

  function translateTitle() {
    if (isEn()) {
      const next = translateTextEn(document.title)
        .replace('GPAway 隐私门户', 'GPAway Privacy Portal')
        .replace('服务条款', 'Terms of Service')
        .replace('隐私权政策', 'Privacy Policy')
        .replace('隐私政策', 'Privacy Policy')
        .replace('协议中心', 'Legal Center')
        .replace('账号已暂停', 'Account Suspended')
        .replace('您的账号已暂停', 'Account Suspended')
        .replace('账号申诉', 'Account Appeal');
      if (next !== document.title) document.title = next;
    } else if (isZhHant()) {
      const next = toTC(document.title);
      if (next !== document.title) document.title = next;
    }
  }

  function wrapNativeDialogs() {
    if (window.__gpawayI18nDialogsWrapped) return;
    window.__gpawayI18nDialogsWrapped = true;
    const origAlert = window.alert?.bind(window);
    const origConfirm = window.confirm?.bind(window);
    if (origAlert) {
      window.alert = msg => origAlert((isEn() || isZhHant()) ? translateText(String(msg ?? '')) : msg);
    }
    if (origConfirm) {
      window.confirm = msg => origConfirm((isEn() || isZhHant()) ? translateText(String(msg ?? '')) : msg);
    }
  }

  function wrapAnalysisFetch() {
    if (window.__gpawayI18nFetchWrapped || typeof window.fetch !== 'function') return;
    window.__gpawayI18nFetchWrapped = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const activeLang = i18n.getLang?.() || 'zh';
      if (activeLang !== 'zh' && init && init.method === 'POST' && typeof init.body === 'string') {
        try {
          const url = typeof input === 'string' ? input : (input?.url || '');
          if (url.includes('/api/account-status') && url.includes('action=analysis')) {
            const parsed = JSON.parse(init.body);
            if (parsed && typeof parsed === 'object' && !parsed.feedbackId && !parsed.lang) {
              parsed.lang = activeLang;
              return origFetch(input, Object.assign({}, init, { body: JSON.stringify(parsed) }));
            }
          }
        } catch {}
      }
      return origFetch.apply(window, arguments);
    };
  }

  const LANG_OPTIONS = [
    ['zh', '简体中文', '简'],
    ['zh-Hant', '繁體中文', '繁'],
    ['en', 'English', 'EN']
  ];

  function mountSwitchButton() {
    if (document.querySelector('.gp-lang-wrap')) return;
    const cur = i18n.getLang?.() || 'zh';
    const curOpt = LANG_OPTIONS.find(([id]) => id === cur) || LANG_OPTIONS[0];

    const wrap = document.createElement('div');
    wrap.className = 'gp-lang-wrap gp-lang-switch-fixed';
    wrap.setAttribute('data-i18n-skip', 'true');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gp-lang-switch';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', cur === 'en' ? 'Switch language' : (cur === 'zh-Hant' ? '切換語言' : '切换语言'));
    btn.textContent = curOpt[2];

    const menu = document.createElement('div');
    menu.className = 'gp-lang-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;

    for (const [code, label] of LANG_OPTIONS) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(code === cur));
      item.className = 'gp-lang-item' + (code === cur ? ' is-active' : '');
      item.textContent = label;
      item.addEventListener('click', () => {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        if (code !== i18n.getLang()) i18n.setLang(code, { reload: true });
      });
      menu.appendChild(item);
    }

    const closeMenu = () => {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    };

    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (!menu.hidden && !wrap.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !menu.hidden) { closeMenu(); btn.focus(); }
    });

    wrap.appendChild(menu);
    wrap.appendChild(btn);
    document.body.appendChild(wrap);
  }

  function boot() {
    mountSwitchButton();
    if (!isEn() && !isZhHant()) return;

    wrapNativeDialogs();
    wrapAnalysisFetch();
    translateTitle();
    processElement(document.body);

    const titleEl = document.querySelector('title');
    if (titleEl) {
      new MutationObserver(translateTitle).observe(titleEl, { childList: true, characterData: true, subtree: true });
    }

    let pending = new Set();
    let queued = false;
    const flush = () => {
      queued = false;
      const batch = [...pending];
      pending.clear();
      for (const node of batch) {
        if (node && node.isConnected) processElement(node);
      }
    };
    const schedule = node => {
      if (!node) return;
      pending.add(node);
      if (!queued) {
        queued = true;
        queueMicrotask(flush);
      }
    };

    const obs = new MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          schedule(m.target);
        } else if (m.type === 'attributes') {
          if (m.target?.nodeType === 1 && !shouldSkip(m.target)) translateAttrs(m.target);
        } else if (m.type === 'childList') {
          for (const n of m.addedNodes) schedule(n);
        }
      }
    });
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  window.GPAwayI18n.translateText = translateText;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
