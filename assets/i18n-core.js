(() => {
  'use strict';

  const COOKIE_NAME = 'gpaway_lang';
  const STORAGE_KEY = 'gpaway_lang';
  const SMALL_WORDS = new Set(['of', 'in', 'and', 'to', 'for', 'the', 'a', 'an', 'on', 'with', 'from', 'by', 'at', 'or', 'as', 'vs', 'vs.']);
  const ROMAN = new Set(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']);
  const ACRONYMS = new Set([
    'ESL', 'GPA', 'AI', 'IT', 'GIS', 'CPA', 'CAD', '3D', '2D', 'US', 'U.S.', 'PR', 'HR',
    'UX', 'UI', 'SQL', 'HTML', 'CSS', 'JS', 'TV', 'STEM', 'MBA', 'PR', 'VR', 'AR', 'API',
    'PDF', 'WKU', 'USA', 'UN', 'EU', 'CNCC', 'MATH', 'FIN', 'ACCT', 'ECON', 'CPS', 'PSY',
    'B2B', 'B2C', 'NGO', 'GDP', 'ESG', 'SEO', 'ERP', 'CRM', 'IoT', 'ML', 'NLP', 'AWS',
    'DNA', 'RNA', 'PCR', 'NMR', 'GIS', 'BIM', 'CFD', 'CNC', 'LAN', 'WAN', 'TCP', 'IP'
  ]);

  function normalizeLang(v) {
    if (!v) return null;
    const s = String(v).trim().toLowerCase();
    if (s === 'en' || s.startsWith('en-')) return 'en';
    if (s === 'zh' || s.startsWith('zh-')) return 'zh';
    return null;
  }

  function readCookie(name) {
    try {
      const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : null;
    } catch {
      return null;
    }
  }

  function writeCookie(name, value) {
    try {
      const host = location.hostname || '';
      const isProd = host === 'gpaway.cn' || host.endsWith('.gpaway.cn');
      const base = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
      document.cookie = isProd ? `${base}; Domain=.gpaway.cn; Secure` : base;
    } catch { /* ignore cookie restrictions */ }
  }

  function detectInitialLang() {
    let fromUrl = null;
    let cleanUrl = false;
    try {
      const url = new URL(location.href);
      const q = normalizeLang(url.searchParams.get('lang'));
      const pathMatch = url.pathname.match(/^\/(en|zh)(?:\/|$)/i);
      if (q) {
        fromUrl = q;
        url.searchParams.delete('lang');
        cleanUrl = true;
      } else if (pathMatch) {
        fromUrl = pathMatch[1].toLowerCase();
        url.pathname = url.pathname.replace(/^\/(?:en|zh)(?=\/|$)/i, '') || '/';
        cleanUrl = true;
      }
      if (fromUrl && cleanUrl) {
        writeCookie(COOKIE_NAME, fromUrl);
        try { localStorage.setItem(STORAGE_KEY, fromUrl); } catch {}
        try {
          const next = url.pathname + url.search + url.hash;
          history.replaceState(history.state, '', next);
        } catch {}
      }
    } catch { /* ignore */ }

    if (fromUrl) return fromUrl;
    const fromCookie = normalizeLang(readCookie(COOKIE_NAME));
    if (fromCookie) return fromCookie;
    try {
      const fromStore = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (fromStore) return fromStore;
    } catch {}
    return 'zh';
  }

  let currentLang = 'zh';
  if (typeof document !== 'undefined' && typeof location !== 'undefined') {
    currentLang = detectInitialLang();
    document.documentElement.dataset.lang = currentLang;
    document.documentElement.lang = currentLang === 'en' ? 'en' : 'zh-CN';
  }

  function toTitleCaseCourse(str) {
    if (!str) return '';
    return String(str)
      .split(/(\s+|[-:/&()])/)
      .map((tok, idx, arr) => {
        if (!tok || /^[\s\-:/&()]+$/.test(tok)) return tok;
        const upper = tok.toUpperCase();
        if (ROMAN.has(upper) || ACRONYMS.has(upper)) return upper;
        const lower = tok.toLowerCase();
        const isFirst = idx === 0;
        const prevSep = idx > 0 ? arr[idx - 1] : '';
        const afterMajorSep = prevSep === ':' || prevSep === '-' || prevSep === '/' || prevSep === '(';
        if (!isFirst && !afterMajorSep && SMALL_WORDS.has(lower)) return lower;
        if (/^[a-zA-Z]{1,4}\d+[a-zA-Z]?$/.test(tok)) return upper;
        return tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
      })
      .join('');
  }

  function cleanEnTitle(raw) {
    if (!raw) return '';
    let s = String(raw).trim();
    // Drop accidental trailing/unclosed Chinese notes or typos in catalog overrides (e.g. ACCT 4245)
    s = s.replace(/\s*[（(][^）)]*(?:blan\s*ket|[\u4e00-\u9fff])[^）)]*[）)]?\s*$/i, '').trim();
    s = s.replace(/\s*[（(][^）)]*$/g, m => (/[\u4e00-\u9fff]|blan\s*ket/i.test(m) ? '' : m)).trim();
    // Strip stray full-width spaces
    s = s.replace(/\u3000/g, ' ').replace(/\s{2,}/g, ' ').trim();
    // Normalize ALL-CAPS Kean catalog titles to clean Title Case
    if (/[A-Z]{4,}/.test(s) && s === s.toUpperCase()) {
      s = toTitleCaseCourse(s);
    }
    return s;
  }

  function setLang(nextLang, opts = {}) {
    const lang = normalizeLang(nextLang) || 'zh';
    currentLang = lang;
    if (typeof location !== 'undefined') {
      writeCookie(COOKIE_NAME, lang);
    }
    try { localStorage.setItem(STORAGE_KEY, lang); } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.lang = lang;
      document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('gpaway:langchange', { detail: { lang } }));
    }
    if (opts && opts.reload && typeof location !== 'undefined') {
      location.reload();
    }
    return lang;
  }

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  function toggleLang(opts = {}) {
    return setLang(currentLang === 'en' ? 'zh' : 'en', opts);
  }

  const api = { getLang, setLang, toggleLang, isEn, toTitleCaseCourse, cleanEnTitle, normalizeLang };
  if (typeof window !== 'undefined') {
    window.GPAwayI18n = Object.assign(window.GPAwayI18n || {}, api);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
