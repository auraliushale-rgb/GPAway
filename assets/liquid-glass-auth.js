(() => {
    'use strict';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduceTransp = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const SESSION_KEY = 'gpaway.session.v1';
    const ACCOUNTS_KEY = 'gpaway.accounts.v1';

    function readAccounts() {
      try {
        const raw = localStorage.getItem(ACCOUNTS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch { return {}; }
    }
    function saveAccounts(accounts) { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); }

    /* ========================================================================
       Authentic leonardseo/liquid-glass-react Optical Engine (Vanilla Runtime)
       - Snell's-law convex squircle bezel refraction (maps.ts / GlassFilter.tsx)
       - Angle-dependent -135deg DPR specular rim + bezel-masked clear-rim tint
       - Works across Desktop (Blink SVG refraction), iPadOS & iOS Safari (0ms scroll cost)
       ======================================================================== */
    const LGR = (() => {
      const SVG_NS = 'http://www.w3.org/2000/svg';
      const ua = navigator.userAgent || '';
      const supportsSvg = !reduceTransp.matches && /Chrome\/\d+/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
      const SAMPLES = 256;
      const CACHE_LIMIT = 64;
      const mapCache = new Map();
      let filterSeq = 0;

      function profileHeight(t) {
        t = Math.min(1, Math.max(0, t));
        return Math.pow(1 - Math.pow(1 - t, 4), 0.25);
      }

      function refractionProfile(bezel, thickness, ior) {
        const out = new Float32Array(SAMPLES);
        const eta = 1 / ior;
        const h = 1e-3;
        for (let i = 0; i < SAMPLES; i++) {
          const t = (i + 0.5) / SAMPLES;
          const z = profileHeight(t) * thickness;
          const slope = ((profileHeight(t + h) - profileHeight(t - h)) / (2 * h)) * (thickness / bezel);
          const inv = 1 / Math.hypot(slope, 1);
          const nx = -slope * inv;
          const nz = inv;
          const k = 1 - eta * eta * (1 - nz * nz);
          if (k < 0) { out[i] = 0; continue; }
          const f = eta * nz - Math.sqrt(k);
          const tx = f * nx;
          const tz = -eta + f * nz;
          out[i] = (tx / -tz) * z;
        }
        return out;
      }

      function roundedRectField(px, py, w, h, r, f) {
        const hw = w / 2, hh = h / 2;
        const dx = px - hw, dy = py - hh;
        const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
        const qx = Math.abs(dx) - (hw - r);
        const qy = Math.abs(dy) - (hh - r);
        if (qx > 0 && qy > 0) {
          const len = Math.hypot(qx, qy) || 1e-4;
          f.dist = r - len;
          f.nx = (sx * qx) / len;
          f.ny = (sy * qy) / len;
        } else if (qx > qy) {
          f.dist = r - qx; f.nx = sx; f.ny = 0;
        } else {
          f.dist = r - qy; f.nx = 0; f.ny = sy;
        }
      }

      function imageDataToUrl(w, h, rgba) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return '';
        const img = ctx.createImageData(w, h);
        img.data.set(rgba);
        ctx.putImageData(img, 0, 0);
        return c.toDataURL('image/png');
      }

      function buildDisplacementMap(width, height, radius, bezel, thickness, ior) {
        const step = (width * height > 110000) ? 0.5 : 1;
        const W = Math.max(8, Math.round(width * step));
        const H = Math.max(8, Math.round(height * step));
        const R = Math.min(radius * step, W / 2, H / 2);
        const B = Math.max(1, Math.min(bezel * step, W / 2, H / 2));
        const prof = refractionProfile(bezel, thickness, ior);
        let max = 0;
        for (let i = 0; i < prof.length; i++) max = Math.max(max, Math.abs(prof[i]));
        max = max || 1;

        const data = new Uint8ClampedArray(W * H * 4);
        const f = { dist: 0, nx: 0, ny: 0 };
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const o = (y * W + x) * 4;
            roundedRectField(x + 0.5, y + 0.5, W, H, R, f);
            let vx = 0, vy = 0;
            if (f.dist >= 0 && f.dist < B) {
              const s = prof[Math.min(SAMPLES - 1, Math.floor((f.dist / B) * SAMPLES))] / max;
              vx = -f.nx * s;
              vy = -f.ny * s;
            }
            data[o] = 128 + vx * 127;
            data[o + 1] = 128 + vy * 127;
            data[o + 2] = 128;
            data[o + 3] = 255;
          }
        }
        return { url: imageDataToUrl(W, H, data), scale: max * 2, width, height };
      }

      function buildSpecularMap(width, height, radius, bezel, angleDeg, dpr) {
        const W = Math.max(4, Math.round(width * dpr));
        const H = Math.max(4, Math.round(height * dpr));
        const data = new Uint8ClampedArray(W * H * 4);
        const rimWidth = 1.25;
        const glowWidth = Math.min(20, Math.max(5, bezel * 0.62));
        const cutoff = Math.max(rimWidth * 6, glowWidth * 3.4);
        const lx = Math.cos((angleDeg * Math.PI) / 180);
        const ly = Math.sin((angleDeg * Math.PI) / 180);
        const f = { dist: 0, nx: 0, ny: 0 };
        const R = Math.max(cutoff, radius) * dpr;
        const skipY0 = cutoff * dpr;
        const skipY1 = H - cutoff * dpr;
        for (let y = 0; y < H; y++) {
          const rowSkip = y > skipY0 && y < skipY1;
          for (let x = 0; x < W; x++) {
            if (rowSkip && x > R && x < W - R) {
              x = Math.floor(W - R);
              continue;
            }
            roundedRectField((x + 0.5) / dpr, (y + 0.5) / dpr, width, height, radius, f);
            if (f.dist < 0 || f.dist > cutoff) continue;
            const facing = f.nx * lx + f.ny * ly;
            const lit = Math.pow(Math.abs(facing), 1.55);
            const directional = facing < 0 ? lit : lit * 0.72;
            const ambient = 0.32;
            const line = Math.exp(-Math.pow(f.dist / rimWidth, 2));
            const inner = Math.exp(-Math.pow((f.dist - rimWidth * 2.2) / rimWidth, 2)) * 0.36;
            const glow = Math.exp(-f.dist / glowWidth) * (0.07 + 0.30 * directional);
            const aa = Math.min(1, f.dist * dpr + 0.5);
            const a = ((line + inner) * (ambient + directional * 0.72) + glow) * aa;
            const o = (y * W + x) * 4;
            data[o] = data[o + 1] = data[o + 2] = 255;
            data[o + 3] = Math.min(255, a * 255);
          }
        }
        return imageDataToUrl(W, H, data);
      }

      function buildInteriorMask(width, height, radius, bezel) {
        const scale = (width * height > 90000) ? 0.5 : 1;
        const W = Math.max(4, Math.round(width * scale));
        const H = Math.max(4, Math.round(height * scale));
        const R = Math.min(radius * scale, W / 2, H / 2);
        const B = Math.max(1, Math.min(bezel * scale, W / 2, H / 2));
        const data = new Uint8ClampedArray(W * H * 4);
        const f = { dist: 0, nx: 0, ny: 0 };
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            roundedRectField(x + 0.5, y + 0.5, W, H, R, f);
            const t = Math.min(1, Math.max(0, f.dist / B));
            const s = t * t * (3 - 2 * t);
            const o = (y * W + x) * 4;
            data[o] = data[o + 1] = data[o + 2] = 255;
            data[o + 3] = Math.round((0.22 + 0.78 * s) * 255);
          }
        }
        return imageDataToUrl(W, H, data);
      }

      function getGlassMaps(rawW, rawH, rawR, variant) {
        const width = Math.max(16, Math.round(rawW / 2) * 2);
        const height = Math.max(16, Math.round(rawH / 2) * 2);
        const radius = Math.min(Math.max(4, Math.round(rawR)), width / 2, height / 2);
        const dpr = 1;
        const key = `${width}|${height}|${radius}|${variant}|${dpr}|${supportsSvg ? 1 : 0}`;
        const hit = mapCache.get(key);
        if (hit) return hit;

        const minSide = Math.min(width, height);
        const isClear = (variant === 'clear');
        const bezel = isClear
          ? Math.max(8, Math.min(Math.min(minSide * 0.24, 44), Math.min(radius, minSide / 2)))
          : Math.max(6, Math.min(Math.min(minSide * 0.14, 28), Math.min(radius, minSide / 2)));
        const thickness = bezel * (isClear ? 1.55 : 1.85);
        const refraction = isClear ? 1.35 : 1.55;

        const disp = supportsSvg ? buildDisplacementMap(width, height, radius, bezel, thickness, 1.5) : null;
        const specular = buildSpecularMap(width, height, radius, bezel, -135, dpr);
        const mask = buildInteriorMask(width, height, radius, bezel);
        const res = {
          displacement: disp ? disp.url : '',
          scale: disp ? disp.scale * refraction : 0,
          specular,
          mask,
          width,
          height
        };
        mapCache.set(key, res);
        if (mapCache.size > CACHE_LIMIT) mapCache.delete(mapCache.keys().next().value);
        return res;
      }

      function svgEl(tag, attrs) {
        const el = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
        return el;
      }

      function getFilterBank() {
        let bank = document.getElementById('lg-svg-defs-bank');
        if (!bank) {
          bank = svgEl('svg', {
            id: 'lg-svg-defs-bank',
            class: 'lg__defs',
            'aria-hidden': 'true',
            focusable: 'false',
            width: '0',
            height: '0'
          });
          bank.appendChild(svgEl('defs'));
          document.body.appendChild(bank);
        }
        return bank.firstChild;
      }

      function upsertSvgFilter(filterId, maps) {
        if (!supportsSvg || !maps.displacement) return;
        const defs = getFilterBank();
        let filter = document.getElementById(filterId);
        if (!filter) {
          filter = svgEl('filter', {
            id: filterId,
            filterUnits: 'userSpaceOnUse',
            primitiveUnits: 'userSpaceOnUse',
            'color-interpolation-filters': 'sRGB'
          });
          defs.appendChild(filter);
        }
        filter.setAttribute('x', '0');
        filter.setAttribute('y', '0');
        filter.setAttribute('width', String(maps.width));
        filter.setAttribute('height', String(maps.height));
        filter.textContent = '';

        filter.appendChild(svgEl('feImage', {
          href: maps.displacement,
          x: '0', y: '0',
          width: String(maps.width),
          height: String(maps.height),
          preserveAspectRatio: 'none',
          result: 'map'
        }));

        filter.appendChild(svgEl('feDisplacementMap', {
          in: 'SourceGraphic', in2: 'map',
          scale: maps.scale.toFixed(2),
          xChannelSelector: 'R', yChannelSelector: 'G'
        }));
      }

      const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => {
        entries.forEach(ent => scheduleSync(ent.target));
      }) : null;
      let syncPending = false;
      function scheduleSync(el) {
        if (syncPending) return;
        syncPending = true;
        const sync = () => {
          syncPending = false;
          syncSurface(el);
        };
        if (window.requestIdleCallback) requestIdleCallback(sync);
        else setTimeout(sync, 250);
      }

      function syncSurface(el) {
        if (!el || !el.isConnected || reduceTransp.matches) return;
        const width = el.offsetWidth;
        const height = el.offsetHeight;
        if (width < 20 || height < 20) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const rad = parseFloat(cs.borderTopLeftRadius) || 24;
        const variant = el.dataset.lgVariant || 'regular';
        const key = [width, height, rad, window.devicePixelRatio].join(':');
        if (el.dataset.lgSize === key) return;
        el.dataset.lgSize = key;
        const maps = getGlassMaps(width, height, rad, variant);

        const blurVar = 'var(--lg-blur, var(--lg-preset-blur))';
        const toneVars = 'saturate(var(--lg-saturation, var(--lg-preset-saturation))) brightness(var(--lg-brightness, var(--lg-preset-brightness)))';
        let backdrop;
        if (supportsSvg && maps.displacement) {
          const fid = el.dataset.lgFilterId;
          upsertSvgFilter(fid, maps);
          backdrop = `blur(${blurVar}) url(#${fid}) ${toneVars}`;
        } else {
          backdrop = `blur(${blurVar}) ${toneVars}`;
        }
        el.style.backdropFilter = `var(--lg-backdrop-override, ${backdrop})`;
        el.style.webkitBackdropFilter = `var(--lg-backdrop-override, ${backdrop})`;

        if (el.tagName === 'DETAILS') {
          el.style.setProperty('--lg-spec-url', `url("${maps.specular}")`);
        } else {
          const tintEl = el.querySelector(':scope > .lg__tint');
          const specEl = el.querySelector(':scope > .lg__specular');
          if (tintEl) {
            tintEl.style.maskImage = `url("${maps.mask}")`;
            tintEl.style.webkitMaskImage = `url("${maps.mask}")`;
          }
          if (specEl) {
            specEl.style.backgroundImage = `url("${maps.specular}")`;
          }
        }
      }

      function mountSurface(el, variant = 'regular') {
        if (!el || el.dataset.lgMounted === '1') return;
        el.dataset.lgMounted = '1';
        el.dataset.lgVariant = variant;
        el.dataset.lgFilterId = 'lg-f-' + (++filterSeq);
        el.classList.add('lg-surface', 'lg--' + variant);
        if (!supportsSvg) el.classList.add('lg--fallback');

        if (el.tagName !== 'DETAILS' && el.tagName !== 'INPUT') {
          const tint = document.createElement('span');
          tint.className = 'lg__tint';
          tint.setAttribute('aria-hidden', 'true');
          const spec = document.createElement('span');
          spec.className = 'lg__specular';
          spec.setAttribute('aria-hidden', 'true');
          el.appendChild(tint);
          el.appendChild(spec);
        } else if (el.tagName === 'DETAILS') {
          el.classList.add('lg--details');
          el.addEventListener('toggle', () => scheduleSync(el));
        }

        if (resizeObs) resizeObs.observe(el);
        scheduleSync(el);
      }

      function mountAll() {
        mountSurface(document.querySelector('.masthead'), 'clear');
      }

      function bindInteractions() {
        const targets = '.masthead, .auth-card, .card, .overview-card, .start-card, dialog[open]:not(.lg-dialog), .mobile-dock:not([data-glisse-enhanced]), .mobile-courses-nav:not(:has([data-glisse-enhanced])), .term-picker-menu';
        const pillSelector = '.doc-download-pill, .settings-back-btn, .overview-card .manage-courses';
        const glows = new WeakMap();
        const movingPills = new Set();
        let surface = null;
        let pointer = null;
        let frame = 0;

        function clearLight() {
          surface?.style.setProperty('--lg-glow-op', '0');
          surface = null;
        }

        function resetPill(pill) {
          pill.style.removeProperty('--lg-pill-x');
          pill.style.removeProperty('--lg-pill-y');
          movingPills.delete(pill);
        }

        function resetPointer() {
          pointer = null;
          clearLight();
          movingPills.forEach(resetPill);
        }

        function drawLight() {
          frame = 0;
          if (!pointer) return;
          const glass = pointer.target?.closest?.(targets);
          const next = glass?.matches('details:not([open])') ? glass.querySelector(':scope > summary') : glass;
          if (next !== surface) clearLight();
          if (next?.isConnected && !next.closest('[hidden], [data-closing]')) {
            const rect = next.getBoundingClientRect();
            if (rect.width && rect.height) {
              if (!glows.get(next)?.isConnected) {
                const glow = document.createElement('span');
                glow.className = 'lg__glow';
                glow.setAttribute('aria-hidden', 'true');
                next.append(glow);
                glows.set(next, glow);
              }
              const x = (pointer.clientX - rect.left) / rect.width * 100;
              const y = (pointer.clientY - rect.top) / rect.height * 100;
              next.style.setProperty('--lg-px', x.toFixed(1) + '%');
              next.style.setProperty('--lg-py', y.toFixed(1) + '%');
              next.style.setProperty('--lg-glow-op', '0.85');
              surface = next;
            }
          }

          const adjustments = [];
          for (const pill of document.querySelectorAll(pillSelector)) {
            const r = pill.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const x = parseFloat(pill.style.getPropertyValue('--lg-pill-x')) || 0;
            const y = parseFloat(pill.style.getPropertyValue('--lg-pill-y')) || 0;
            const dx = pointer.clientX - (r.left - x + r.width / 2);
            const dy = pointer.clientY - (r.top - y + r.height / 2);
            const distance = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
            if (distance < 110) adjustments.push([pill, dx * .008 * (1 - distance / 110), dy * .008 * (1 - distance / 110)]);
          }
          const active = new Set(adjustments.map(([pill]) => pill));
          movingPills.forEach(pill => { if (!active.has(pill)) resetPill(pill); });
          for (const [pill, x, y] of adjustments) {
            pill.style.setProperty('--lg-pill-x', x.toFixed(2) + 'px');
            pill.style.setProperty('--lg-pill-y', y.toFixed(2) + 'px');
            pill.classList.add('lgr-elastic-pill');
            movingPills.add(pill);
          }
        }

        window.addEventListener('pointermove', event => {
          if (event.pointerType !== 'mouse' || reduceMotion.matches || reduceTransp.matches) return;
          pointer = event;
          if (!frame) frame = requestAnimationFrame(drawLight);
        }, { passive: true });

        document.addEventListener('pointerout', event => {
          if (event.pointerType !== 'mouse') return;
          if (!event.relatedTarget) resetPointer();
          else if (surface && !surface.contains(event.relatedTarget)) {
            pointer = null;
            clearLight();
          }
        }, { passive: true });
        window.addEventListener('blur', resetPointer);
        document.addEventListener('close', resetPointer, true);
        reduceMotion.addEventListener('change', resetPointer);
        reduceTransp.addEventListener('change', resetPointer);
      }

      function syncAllVisible() {
        document.querySelectorAll('.lg-surface').forEach(el => scheduleSync(el));
      }

      return {
        init() {
          mountAll();
          bindInteractions();
          window.addEventListener('resize', syncAllVisible, { passive: true });
        },
        mountAll() {
          mountAll();
          syncAllVisible();
        },
        syncSurface
      };
    })();
    window.__gpawayLGR = LGR;

    /* Standalone Auth Page Controller */
    const authPage = document.getElementById('auth-page');
    const appShell = document.getElementById('app-shell');
    const form = document.getElementById('auth-form');
    const cardTitle = document.getElementById('auth-card-title');
    const cardSubtitle = document.getElementById('auth-card-subtitle');
    const tabsWrap = document.getElementById('auth-tabs');
    const tabButtons = Array.from(document.querySelectorAll('[data-auth-mode]'));
    const userInput = document.getElementById('auth-user');
    const stepNextBtn = document.getElementById('auth-step-next');
    const passReveal = document.getElementById('auth-pass-reveal');
    const passInput = document.getElementById('auth-pass');
    const confirmReveal = document.getElementById('auth-confirm-reveal');
    const confirmInput = document.getElementById('auth-confirm');
    const togglePass = document.getElementById('auth-toggle-pass');
    const errorEl = document.getElementById('auth-error');
    const submitBtn = document.getElementById('auth-submit');
    const lockBtn = document.getElementById('lock-system');
    const accountLabel = document.getElementById('settings-account-name');
    const logoutForm = document.getElementById('logout-form');
    const logoutDialog = document.getElementById('logout-dialog');
    const openChangePwBtn = document.getElementById('open-change-password');
    const cpDialog = document.getElementById('change-password-dialog');
    const cpForm = document.getElementById('change-password-form');
    const cpCurrent = document.getElementById('cp-current');
    const cpNext = document.getElementById('cp-next');
    const cpConfirm = document.getElementById('cp-confirm');
    const cpError = document.getElementById('cp-error');
    const openDeleteAcctBtn = document.getElementById('open-delete-account');
    const delAcctDialog = document.getElementById('delete-account-dialog');
    const delAcctForm = document.getElementById('delete-account-form');
    const delAcctLabel = document.getElementById('delete-account-label');
    const delAcctError = document.getElementById('delete-account-error');
    const userReveal = document.getElementById('auth-user-reveal');
    const agreeReveal = document.getElementById('auth-agree-reveal');
    const agreeCheck = document.getElementById('auth-agree-check');
    const openAgreeBtn = document.getElementById('open-agreement-btn');
    const agreeStatus = document.getElementById('auth-agree-status');
    const agreeDialog = document.getElementById('agreement-dialog');
    const agreeForm = document.getElementById('agreement-form');
    const agreeConfirmBtn = document.getElementById('agreement-confirm-btn');
    const agreementCheckbox = document.getElementById('agreement-modal-check');
    const agreementConsentRow = document.getElementById('agreement-modal-consent-row');

    const settingsRootView = document.getElementById('settings-root-view');
    const settingsPageHead = document.querySelector('#settings-page > .page-heading');
    const settingsSubpages = Array.from(document.querySelectorAll('.settings-subpage'));
    const profileForm = document.getElementById('profile-form');
    const profileDisplayInput = document.getElementById('profile-display-name');
    const profileDisplayValue = document.getElementById('profile-display-value');
    const profileEditNameBtn = document.getElementById('profile-edit-name-btn');
    const profileCancelNameBtn = document.getElementById('profile-cancel-name-btn');
    const profileUserLabel = document.getElementById('profile-username-label');
    const profileAvatarPreview = document.getElementById('profile-avatar-preview');
    const settingsAvatarPreview = document.getElementById('settings-avatar-preview');
    const settingsDisplayName = document.getElementById('settings-display-name');
    const profileAvatarFile = document.getElementById('profile-avatar-file');
    const profileAvatarUpload = document.getElementById('profile-avatar-upload');
    const profileAvatarReset = document.getElementById('profile-avatar-reset');
    const openProfileAgreeBtn = document.getElementById('open-profile-agreement');
    const agreeRegisterActions = document.getElementById('agreement-register-actions');
    const agreeReviewActions = document.getElementById('agreement-review-actions');
    const agreeObjectDeleteBtn = document.getElementById('agreement-object-delete');

    const onboardingDialog = document.getElementById('onboarding-dialog');
    const onboardingForm = document.getElementById('onboarding-form');
    const onboardingYear = document.getElementById('onboarding-year');
    const onboardingSeason = document.getElementById('onboarding-season');

    const cropDialog = document.getElementById('avatar-crop-dialog');
    const cropForm = document.getElementById('avatar-crop-form');
    const cropStage = document.getElementById('avatar-crop-stage');
    const cropCanvas = document.getElementById('avatar-crop-canvas');
    const cropZoom = document.getElementById('avatar-crop-zoom');
    const DEFAULT_LOGO_URL = document.querySelector('.auth-topbar-logo')?.getAttribute('src') || '';

    let mode = 'login';
    let passStepOpen = false;
    let transitioning = false;
    let agreementReadDone = false;
    let agreementConfirmed = false;
    let agreementTimer = 0;
    let agreementSecondsLeft = 15;
    let pendingAvatarDataUrl = '';

    function profileKey(acct) { return 'gpaway.profile.v1:' + (acct?.keyId || 'guest'); }
    function readProfile(acct) {
      if (!acct) return { displayName: '', avatar: '' };
      try {
        const raw = localStorage.getItem(profileKey(acct));
        const p = raw ? JSON.parse(raw) : {};
        return { displayName: String(p.displayName || ''), avatar: String(p.avatar || '') };
      } catch { return { displayName: '', avatar: '' }; }
    }
    function saveProfile(acct, prof) {
      if (!acct) return;
      try { localStorage.setItem(profileKey(acct), JSON.stringify(prof)); } catch {}
      if (acct.cloud) window.__gpawayCloud?.saveProfile({
        displayName: prof.displayName || '', avatar: prof.avatar || ''
      });
    }
    function renderAvatarCircle(el, avatarUrl) {
      if (!el) return;
      if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarUrl)) {
        el.classList.remove('is-default-logo');
        const image = document.createElement('img');
        image.alt = '头像';
        image.src = avatarUrl;
        el.replaceChildren(image);
      } else {
        el.classList.add('is-default-logo');
        el.innerHTML = DEFAULT_LOGO_URL
          ? `<img src="${DEFAULT_LOGO_URL}" alt="GPAway" class="avatar-default-logo">`
          : 'GPAway';
      }
    }

    function syncAccountBadge() {
      const acct = window.__gpawayActiveAccount;
      if (accountLabel) accountLabel.textContent = acct ? acct.username : '';
      const prof = readProfile(acct);
      const shownName = prof.displayName || (acct ? acct.username : '用户信息');
      if (settingsDisplayName) settingsDisplayName.textContent = shownName;
      renderAvatarCircle(settingsAvatarPreview, prof.avatar);
    }

    function bindMajorSelectors(college, major, excluded = () => '') {
      const colleges = [...new Set(Object.values(GPAwayMajors).map(plan => plan.college))];
      college.replaceChildren(new Option('请选择学院', ''), ...colleges.map(name => new Option(name, name)));
      const update = () => {
        const options = Object.entries(GPAwayMajors).filter(([id, plan]) =>
          plan.college === college.value && id !== excluded());
        major.replaceChildren(new Option('请选择专业', ''), ...options.map(([id, plan]) => new Option(plan.name, id)));
        major.disabled = !college.value;
      };
      college.addEventListener('change', update);
      return () => { college.value = ''; update(); };
    }
    const resetOnboardingMajor = bindMajorSelectors(
      document.getElementById('onboarding-college'), document.getElementById('onboarding-major'));
    const majorSwitchDialog = document.getElementById('major-switch-dialog');
    const majorSwitchForm = document.getElementById('major-switch-form');
    const switchMajor = document.getElementById('switch-major');
    const switchError = document.getElementById('major-switch-error');
    const resetSwitchMajor = bindMajorSelectors(document.getElementById('switch-college'), switchMajor,
      () => window.__gpawayGetMajor());
    const clearSwitchError = () => { switchError.hidden = true; switchError.textContent = ''; };
    const majorOptions = document.getElementById('settings-major-options');
    const majorActions = document.getElementById('settings-major-actions');
    function closeMajorOptions() {
      majorOptions.setAttribute('aria-expanded', 'false');
    }
    majorOptions.addEventListener('click', () => {
      const expanded = majorOptions.getAttribute('aria-expanded') === 'true';
      majorOptions.setAttribute('aria-expanded', String(!expanded));
      if (!expanded) window.__gpawayRevealPanel(majorActions, 4);
    });
    document.getElementById('open-major-switch').addEventListener('click', () => {
      majorSwitchForm.reset();
      resetSwitchMajor();
      clearSwitchError();
      document.getElementById('major-switch-current').textContent = '当前专业：' +
        GPAwayMajors[window.__gpawayGetMajor()].name;
      window.__gpawayOpenDialog(majorSwitchDialog);
    });
    bindSensitiveEmail(majorSwitchForm, majorSwitchDialog, 'major-switch', switchError, async code => {
      const major = switchMajor.value;
      if (!Object.hasOwn(GPAwayMajors, major) || major === window.__gpawayGetMajor()) {
        throw new Error('请选择不同的专业。');
      }
      const result = await window.__gpawayChangeMajor(major, code);
      await window.__gpawayCloseDialog(majorSwitchDialog);
      if (result === 'suspended') {
        leaveToAuthPage();
        setTimeout(openSuspensionNotice, (reduceMotion.matches ? 0 : 140) + 25);
        return;
      }
      window.__gpawayAnnounce('专业已更换，原有注册课程及成绩已保留。');
    }, () => {
      const major = switchMajor.value;
      if (!Object.hasOwn(GPAwayMajors, major) || major === window.__gpawayGetMajor()) {
        throw new Error('请先选择要更换的专业。');
      }
      return window.__gpawayCloud.sendMajorChangeCode(major);
    });

    /* 15-Second Mandatory User Agreement Reading Gate */
    function resetAgreementState() {
      agreementConfirmed = false;
      clearInterval(agreementTimer);
      agreementTimer = 0;
      agreementReadDone = false;
      agreementSecondsLeft = 15;
      if (agreeCheck) agreeCheck.checked = false;
    }

    function updateAgreementControls() {
      if (!agreeConfirmBtn) return;
      if (agreementCheckbox) agreementCheckbox.disabled = !agreementReadDone;
      agreeConfirmBtn.disabled = !agreementReadDone || (agreementCheckbox && !agreementCheckbox.checked);
      agreeConfirmBtn.textContent = !agreementReadDone
        ? '请先阅读协议（剩余 ' + agreementSecondsLeft + ' 秒）'
        : agreeConfirmBtn.disabled ? '请先勾选同意框' : '确认同意并继续';
    }

    function openAgreementModal(modeOpt = false) {
      clearInterval(agreementTimer);
      const isPublicView = modeOpt === 'public-view';
      const isReview = Boolean(modeOpt);
      if (agreeRegisterActions) agreeRegisterActions.hidden = isReview;
      if (agreeReviewActions) agreeReviewActions.hidden = !isReview;
      if (agreementConsentRow) agreementConsentRow.hidden = isReview;
      if (agreeObjectDeleteBtn) agreeObjectDeleteBtn.hidden = isPublicView || !window.__gpawayActiveAccount;
      if (!isReview) {
        if (agreementCheckbox) agreementCheckbox.checked = false;
        if (!agreementReadDone) {
          agreementSecondsLeft = 15;
          agreementTimer = setInterval(() => {
            if (--agreementSecondsLeft <= 0) {
              clearInterval(agreementTimer);
              agreementTimer = 0;
              agreementReadDone = true;
            }
            updateAgreementControls();
          }, 1000);
        }
        updateAgreementControls();
      }
      if (window.__gpawayOpenDialog) window.__gpawayOpenDialog(agreeDialog);
      else if (agreeDialog && !agreeDialog.open) agreeDialog.showModal();
    }

    agreementCheckbox?.addEventListener('change', updateAgreementControls);

    const agreeBox = document.getElementById('auth-agree-box');
    agreeBox?.addEventListener('click', (e) => {
      if (e.target === openAgreeBtn || openAgreeBtn?.contains(e.target)) return;
      if (!agreementReadDone) {
        e.preventDefault();
        if (agreeCheck) agreeCheck.checked = false;
        openAgreementModal(false);
      } else if (e.target === agreeBox && agreeCheck) {
        agreeCheck.checked = !agreeCheck.checked;
      }
    });
    agreeCheck?.addEventListener('click', (e) => {
      if (!agreementReadDone) {
        e.preventDefault();
        agreeCheck.checked = false;
        openAgreementModal(false);
      }
    });
    openAgreeBtn?.addEventListener('click', () => openAgreementModal(false));
    openProfileAgreeBtn?.addEventListener('click', () => openAgreementModal(true));
    agreeObjectDeleteBtn?.addEventListener('click', async () => {
      if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(agreeDialog);
      else if (agreeDialog.open) agreeDialog.close();
      openDeleteAcctBtn?.click();
    });
    agreeDialog?.addEventListener('close', () => {
      if (!agreementReadDone) {
        clearInterval(agreementTimer);
        agreementTimer = 0;
      }
    });
    agreeForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!agreementReadDone || (agreementCheckbox && !agreementCheckbox.checked)) return;
      agreementConfirmed = true;
      if (agreeCheck) agreeCheck.checked = true;
      showError('');
      if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(agreeDialog);
      else if (agreeDialog.open) agreeDialog.close();
    });

    /* Native Settings Subpage Push/Pop Navigation (NOT popups!) */
    const settingsPageEl = document.getElementById('settings-page');
    settingsRootView.prepend(settingsPageHead);
    const settingsPanels = [settingsRootView, ...settingsSubpages];
    const settingsDetails = new Map();
    for (const [id, parent] of [
      ['rules-dialog', 'rules'], ['export-dialog', 'backup'], ['import-dialog', 'backup'],
      ['keanwise-dialog', 'sync'], ['plugin-download-dialog', 'sync'], ['change-password-dialog', 'profile']
    ]) {
      const dialog = document.getElementById(id);
      const panel = document.createElement('section');
      panel.className = 'settings-subpage settings-detail-page';
      panel.hidden = true;
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'settings-back-btn';
      back.textContent = '‹ 返回';
      back.addEventListener('click', () => window.__gpawayCloseDialog(dialog));
      panel.append(back);
      settingsPageEl.append(panel);
      settingsPanels.push(panel);
      const anchor = document.createComment(id);
      dialog.before(anchor);
      settingsDetails.set(dialog, { panel, parent, back, anchor });
    }
    let activeDetail;
    let activeSettingsPanel = settingsRootView;
    function switchSettingsPanel(next, scroll = 0) {
      activeSettingsPanel = next;
      for (const panel of settingsPanels) {
        panel.hidden = panel !== next;
        panel.inert = panel !== next;
      }
      if (!settingsPageEl.hidden) {
        window.scrollTo(0, scroll);
        window.__gpawayRevealPanel(next);
      }
    }
    window.__gpawayOpenSettingsDetail = dialog => {
      const detail = settingsDetails.get(dialog);
      if (!detail || settingsPageEl.hidden || activeSettingsPanel.id !== 'settings-sub-' + detail.parent) return false;
      if (dialog.open) return true;
      activeDetail = { dialog, previous: activeSettingsPanel, trigger: document.activeElement, scroll: window.scrollY };
      detail.panel.hidden = false;
      detail.panel.inert = false;
      detail.panel.append(dialog);
      dialog.show();
      switchSettingsPanel(detail.panel);
      detail.back.focus({ preventScroll: true });
      return true;
    };
    window.__gpawayCloseSettingsDetail = dialog => {
      const detail = activeDetail;
      if (detail?.dialog !== dialog) return;
      if (detail.closing) return detail.closing;
      const { panel, anchor } = settingsDetails.get(dialog);
      const finish = () => {
        if (activeDetail !== detail) return;
        activeDetail = undefined;
        switchSettingsPanel(detail.previous, detail.scroll);
        dialog.close();
        anchor.after(dialog);
        delete dialog.dataset.closing;
        detail.trigger?.focus({ preventScroll: true });
      };
      const animation = window.__gpawayExitPanel(panel);
      if (!animation) {
        finish();
        return true;
      }
      dialog.dataset.closing = 'true';
      detail.animation = animation;
      detail.closing = animation.finished.catch(() => {}).then(() => {
        finish();
        animation.cancel();
      });
      return detail.closing;
    };
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !activeDetail || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      window.__gpawayCloseSettingsDetail(activeDetail.dialog);
    });

    function showSettingsRoot() {
      if (activeDetail) {
        const detail = activeDetail;
        activeDetail = undefined;
        detail.animation?.cancel();
        detail.dialog.close();
        settingsDetails.get(detail.dialog).anchor.after(detail.dialog);
        delete detail.dialog.dataset.closing;
      }
      if (activeSettingsPanel === settingsRootView) return;
      const returnTarget = activeSettingsPanel.id.replace('settings-sub-', '');
      switchSettingsPanel(settingsRootView);
      if (!settingsPageEl.hidden) settingsRootView.querySelector(`[data-settings-open="${returnTarget}"]`)?.focus({preventScroll:true});
    }

    function openSettingsSubpage(name) {
      const target = document.getElementById('settings-sub-' + name);
      if (!target) return;
      if (name === 'profile') {
        const acct = window.__gpawayActiveAccount;
        const prof = readProfile(acct);
        pendingAvatarDataUrl = prof.avatar || '';
        const shown = prof.displayName || (acct ? acct.username : '');
        if (profileDisplayInput) profileDisplayInput.value = prof.displayName || '';
        if (profileDisplayValue) profileDisplayValue.textContent = shown;
        if (profileNameSlot) profileNameSlot.classList.remove('is-editing');
        const profileEmailSlotEl = document.getElementById('profile-email-slot');
        const profileEmailValEl = document.getElementById('profile-email-value');
        const profileEmailInpEl = document.getElementById('profile-email-input');
        const accountsMap = readAccounts();
        const savedEmail = acct?.cloud ? acct.username : (prof.email || (acct && accountsMap[acct.username]?.email) || '').trim();
        if (profileEmailValEl) profileEmailValEl.textContent = savedEmail || '未设置';
        if (profileEmailInpEl) profileEmailInpEl.value = savedEmail;
        if (profileEmailSlotEl) profileEmailSlotEl.classList.remove('is-editing');
        if (profileUserLabel) profileUserLabel.textContent = acct ? '@' + acct.username : '';
        renderAvatarCircle(profileAvatarPreview, pendingAvatarDataUrl);
      }
      switchSettingsPanel(target);
      target.querySelector('[data-settings-back]')?.focus({preventScroll:true});
    }

    document.querySelectorAll('[data-settings-open]').forEach(btn => {
      btn.addEventListener('click', () => openSettingsSubpage(btn.dataset.settingsOpen));
    });
    document.querySelectorAll('[data-settings-back]').forEach(btn => {
      btn.addEventListener('click', showSettingsRoot);
    });
    /* Clicking "设置当前学期" from Overview jumps straight into Settings -> 学期设置 */
    document.addEventListener('click', (e) => {
      const link = e.target?.closest?.('.inline-link[data-page="settings"]');
      if (link && !settingsPageEl.hidden) openSettingsSubpage('term');
    });
    if (settingsPageEl) {
      new MutationObserver(() => {
        if (settingsPageEl.hidden) {
          closeMajorOptions();
          showSettingsRoot();
        }
      }).observe(settingsPageEl, { attributes: true, attributeFilter: ['hidden'] });
    }

    /* Interactive Circular Avatar Cropper (Drag + Zoom) */
    let cropImg = null;
    let cropScale = 1;
    let cropOffX = 0;
    let cropOffY = 0;
    let cropDragging = false;
    let cropStartX = 0;
    let cropStartY = 0;

    function drawCropCanvas() {
      if (!cropCanvas || !cropImg) return;
      const ctx = cropCanvas.getContext('2d');
      const S = cropCanvas.width;
      ctx.clearRect(0, 0, S, S);
      const baseScale = Math.max(S / cropImg.width, S / cropImg.height);
      const drawW = cropImg.width * baseScale * cropScale;
      const drawH = cropImg.height * baseScale * cropScale;
      const maxX = Math.max(0, (drawW - S) / 2);
      const maxY = Math.max(0, (drawH - S) / 2);
      cropOffX = Math.max(-maxX, Math.min(maxX, cropOffX));
      cropOffY = Math.max(-maxY, Math.min(maxY, cropOffY));
      const dx = (S - drawW) / 2 + cropOffX;
      const dy = (S - drawH) / 2 + cropOffY;
      ctx.drawImage(cropImg, dx, dy, drawW, drawH);
    }

    cropZoom?.addEventListener('input', () => {
      cropScale = parseFloat(cropZoom.value) || 1;
      drawCropCanvas();
    });
    cropStage?.addEventListener('pointerdown', (e) => {
      if (!cropImg) return;
      cropDragging = true;
      cropStartX = e.clientX - cropOffX;
      cropStartY = e.clientY - cropOffY;
      try { cropStage.setPointerCapture(e.pointerId); } catch {}
    });
    cropStage?.addEventListener('pointermove', (e) => {
      if (!cropDragging) return;
      cropOffX = e.clientX - cropStartX;
      cropOffY = e.clientY - cropStartY;
      drawCropCanvas();
    });
    const endCropDrag = () => { cropDragging = false; };
    cropStage?.addEventListener('pointerup', endCropDrag);
    cropStage?.addEventListener('pointercancel', endCropDrag);

    const avatarActionDialog = document.getElementById('avatar-action-dialog');
    const avatarActionPreview = document.getElementById('avatar-action-preview');
    profileAvatarPreview?.addEventListener('click', () => {
      const acct = window.__gpawayActiveAccount;
      const curAvatar = acct ? (readProfile(acct).avatar || '') : pendingAvatarDataUrl;
      renderAvatarCircle(avatarActionPreview, curAvatar);
      if (profileAvatarReset) profileAvatarReset.disabled = !curAvatar;
      window.__gpawayOpenDialog?.(avatarActionDialog);
    });
    profileAvatarUpload?.addEventListener('click', () => {
      profileAvatarFile?.click();
      if (avatarActionDialog?.open) {
        if (window.__gpawayCloseDialog) window.__gpawayCloseDialog(avatarActionDialog);
        else avatarActionDialog.close();
      }
    });
    profileAvatarFile?.addEventListener('change', () => {
      const file = profileAvatarFile.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          cropImg = img;
          cropScale = 1;
          cropOffX = 0;
          cropOffY = 0;
          if (cropZoom) cropZoom.value = '1';
          drawCropCanvas();
          window.__gpawayOpenDialog?.(cropDialog);
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      profileAvatarFile.value = '';
    });

    cropForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!cropCanvas || !cropImg) return;
      const out = document.createElement('canvas');
      out.width = 256; out.height = 256;
      const octx = out.getContext('2d');
      octx.drawImage(cropCanvas, 0, 0, 256, 256);
      pendingAvatarDataUrl = out.toDataURL('image/jpeg', 0.88);
      renderAvatarCircle(profileAvatarPreview, pendingAvatarDataUrl);
      const acct = window.__gpawayActiveAccount;
      if (acct) {
        const cur = readProfile(acct);
        saveProfile(acct, { displayName: (profileDisplayInput?.value || cur.displayName || '').trim(), avatar: pendingAvatarDataUrl });
        syncAccountBadge();
      }
      if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(cropDialog);
      else cropDialog.close();
      window.__gpawayAnnounce?.('头像已更新');
    });

    profileAvatarReset?.addEventListener('click', async () => {
      pendingAvatarDataUrl = '';
      renderAvatarCircle(profileAvatarPreview, '');
      renderAvatarCircle(avatarActionPreview, '');
      const acct = window.__gpawayActiveAccount;
      if (acct) {
        const cur = readProfile(acct);
        saveProfile(acct, { ...cur, avatar: '' });
        syncAccountBadge();
      }
      if (avatarActionDialog?.open) {
        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(avatarActionDialog);
        else avatarActionDialog.close();
      }
      window.__gpawayAnnounce?.('已恢复默认头像');
    });

    const profileNameSlot = document.getElementById('profile-name-slot');
    function setNameEditing(editing) {
      if (!profileNameSlot) return;
      if (profileForm) profileForm.hidden = false;
      profileNameSlot.classList.toggle('is-editing', Boolean(editing));
      if (editing) {
        const acct = window.__gpawayActiveAccount;
        const cur = readProfile(acct);
        if (profileDisplayInput) {
          profileDisplayInput.value = cur.displayName || '';
          setTimeout(() => window.__gpawaySafeFocus?.(profileDisplayInput), 80);
        }
      }
    }
    /* Mobile Centered Liquid Glass Modal for Editing Display Name / Email */
    const pfDialog = document.getElementById('profile-field-dialog');
    const pfForm = document.getElementById('profile-field-form');
    const pfTitle = document.getElementById('profile-field-title');
    const pfLabel = document.getElementById('profile-field-label');
    const pfInput = document.getElementById('profile-field-input');
    const pfError = document.getElementById('profile-field-error');
    let activeProfileField = 'name';

    function openProfileFieldModal(field) {
      const acct = window.__gpawayActiveAccount;
      if (!acct || !pfDialog) return;
      activeProfileField = field;
      const cur = readProfile(acct);
      const accountsMap = readAccounts();
      const pfSubhint = document.getElementById('profile-field-subhint');
      if (pfError) pfError.textContent = '';
      if (field === 'email') {
        if (pfTitle) pfTitle.textContent = '编辑电子邮件';
        if (pfLabel) pfLabel.textContent = '电子邮件';
        if (pfSubhint) { pfSubhint.textContent = '用于找回密码验证'; pfSubhint.hidden = false; }
        if (pfInput) {
          pfInput.type = 'email';
          pfInput.inputMode = 'email';
          pfInput.maxLength = 64;
          pfInput.placeholder = '请输入电子邮箱';
          pfInput.value = (cur.email || accountsMap[acct.username]?.email || '').trim();
        }
      } else {
        if (pfTitle) pfTitle.textContent = '编辑自定义用户名';
        if (pfLabel) pfLabel.textContent = '自定义用户名';
        if (pfSubhint) { pfSubhint.textContent = ''; pfSubhint.hidden = true; }
        if (pfInput) {
          pfInput.type = 'text';
          pfInput.inputMode = 'text';
          pfInput.maxLength = 24;
          pfInput.placeholder = '请输入自定义用户名';
          pfInput.value = cur.displayName || '';
        }
      }
      window.__gpawayOpenDialog?.(pfDialog);
    }
    pfDialog?.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.__gpawayCloseDialog) window.__gpawayCloseDialog(pfDialog);
        else pfDialog.close();
      });
    });
    pfInput?.addEventListener('input', () => { if (pfError) pfError.textContent = ''; });
    pfForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const acct = window.__gpawayActiveAccount;
      if (!acct) return;
      const val = (pfInput?.value || '').trim();
      const cur = readProfile(acct);
      if (activeProfileField === 'email') {
        if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          if (pfError) pfError.textContent = '请输入有效的电子邮箱地址。';
          return;
        }
        saveProfile(acct, { ...cur, email: val });
        try {
          const accounts = readAccounts();
          if (Object.hasOwn(accounts, acct.username)) {
            accounts[acct.username].email = val;
            saveAccounts(accounts);
          }
        } catch {}
        if (profileEmailValue) profileEmailValue.textContent = val || '未设置';
        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(pfDialog);
        else pfDialog.close();
        window.__gpawayAnnounce?.(val ? '电子邮件已保存' : '已清除电子邮件');
      } else {
        saveProfile(acct, { ...cur, displayName: val, avatar: pendingAvatarDataUrl || cur.avatar || '' });
        if (profileDisplayValue) profileDisplayValue.textContent = val || acct.username;
        syncAccountBadge();
        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(pfDialog);
        else pfDialog.close();
        window.__gpawayAnnounce?.('自定义用户名已保存');
      }
    });

    profileEditNameBtn?.addEventListener('click', () => {
      if (window.__gpawayIsMobile?.()) openProfileFieldModal('name');
      else setNameEditing(true);
    });
    profileCancelNameBtn?.addEventListener('click', () => setNameEditing(false));
    profileDisplayInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); setNameEditing(false); }
    });

    profileForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const acct = window.__gpawayActiveAccount;
      if (!acct) return;
      const cur = readProfile(acct);
      const displayName = (profileDisplayInput?.value || '').trim();
      saveProfile(acct, { ...cur, displayName, avatar: pendingAvatarDataUrl || cur.avatar || '' });
      if (profileDisplayValue) profileDisplayValue.textContent = displayName || acct.username;
      setNameEditing(false);
      syncAccountBadge();
      window.__gpawayAnnounce?.('自定义用户名已保存');
    });

    /* Settings -> Profile Email Inline Editor */
    const profileEmailSlot = document.getElementById('profile-email-slot');
    const profileEmailValue = document.getElementById('profile-email-value');
    const profileEmailForm = document.getElementById('profile-email-form');
    const profileEmailInput = document.getElementById('profile-email-input');
    const profileEditEmailBtn = document.getElementById('profile-edit-email-btn');
    const profileCancelEmailBtn = document.getElementById('profile-cancel-email-btn');
    function setEmailEditing(editing) {
      if (!profileEmailSlot) return;
      if (profileEmailForm) profileEmailForm.hidden = false;
      profileEmailSlot.classList.toggle('is-editing', Boolean(editing));
      if (editing) {
        const acct = window.__gpawayActiveAccount;
        const cur = readProfile(acct);
        const accountsMap = readAccounts();
        const curEmail = (cur.email || (acct && accountsMap[acct.username]?.email) || '').trim();
        if (profileEmailInput) {
          profileEmailInput.value = curEmail;
          setTimeout(() => window.__gpawaySafeFocus?.(profileEmailInput), 80);
        }
      }
    }
    function emailResendCooldown(button) {
      let deadline = 0;
      let timer;
      function render() {
        const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        button.disabled = seconds > 0;
        button.textContent = seconds > 0 ? `${seconds} 秒后可重发` : '重新发送验证码';
        if (seconds > 0) timer = setTimeout(render, 1000);
      }
      return {
        start(until = Date.now() + 60_000) {
          clearTimeout(timer);
          deadline = until;
          render();
        },
        reset() {
          clearTimeout(timer);
          deadline = 0;
          render();
        }
      };
    }

    function bindSensitiveEmail(form, dialog, id, errorMessage, confirm, sendCode = () => window.__gpawayCloud.sendSensitiveEmail()) {
      const send = document.getElementById(id + '-send');
      const code = document.getElementById(id + '-code');
      const submit = form.querySelector('button[type="submit"]');
      const cooldown = emailResendCooldown(send);
      let busy = false;
      let generation = 0;

      function message(text) {
        errorMessage.textContent = text;
        errorMessage.hidden = !text;
      }

      function reset() {
        generation++;
        cooldown.reset();
        showButtonSpinner(send);
        send.textContent = '发送验证码';
        code.value = '';
        code.parentElement.hidden = true;
        submit.disabled = true;
        message('');
      }
      reset();
      dialog.addEventListener('close', reset);

      send.addEventListener('click', async () => {
        if (busy) return;
        const requestGeneration = generation;
        busy = true;
        send.disabled = true;
        showButtonSpinner(send, '正在发送验证码');
        submit.disabled = true;
        message('');
        try {
          await sendCode();
          if (generation !== requestGeneration) return;
          code.value = '';
          if (code.parentElement.hidden) {
            code.parentElement.hidden = false;
            window.__gpawayRevealPanel?.(code.parentElement);
          }
          cooldown.start();
          window.__gpawaySafeFocus?.(code, { preventScroll: true });
        } catch (error) {
          if (generation !== requestGeneration) return;
          if (error?.status === 429) cooldown.start();
          else send.disabled = false;
          message(error.message || '验证码暂时无法发送，请稍后重试。');
        } finally {
          busy = false;
          if (generation === requestGeneration) {
            showButtonSpinner(send);
            submit.disabled = code.parentElement.hidden;
          }
        }
      });

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || submit.disabled || dialog.dataset.closing) return;
        const token = code.value.trim();
        if (!/^\d{6}$/.test(token)) {
          message('请输入当前邮箱收到的 6 位数字验证码。');
          return;
        }
        busy = true;
        submit.disabled = true;
        message('');
        try {
          await confirm(token);
        } catch (error) {
          message(error.message || '操作未完成，请重试。');
        } finally {
          busy = false;
          submit.disabled = code.parentElement.hidden;
        }
      });
    }

    const emailChangeDialog = document.getElementById('cloud-email-change');
    const emailChangeForm = document.getElementById('cloud-email-change-form');
    const emailChangeNew = document.getElementById('cloud-email-new');
    const emailChangeOldCode = document.getElementById('cloud-email-old-code');
    const emailChangeNewCode = document.getElementById('cloud-email-new-code');
    const emailChangeCodes = document.getElementById('cloud-email-change-codes');
    const emailChangeStatus = document.getElementById('cloud-email-change-status');
    const emailChangeSubmit = emailChangeForm.querySelector('.dialog-actions button[type=submit]');
    const emailChangeResend = document.getElementById('cloud-email-resend');
    const emailChangeCooldown = emailResendCooldown(emailChangeResend);
    let emailChange;
    function showPendingEmailChange(change, animate = false) {
      emailChangeNew.value = change.requested;
      emailChangeNew.readOnly = true;
      emailChangeOldCode.readOnly = change.oldVerified;
      emailChangeOldCode.placeholder = change.oldVerified ? '已验证' : '';
      document.getElementById('cloud-email-old-label').textContent = `原邮箱验证码（${change.original}）`;
      document.getElementById('cloud-email-new-label').textContent = `新邮箱验证码（${change.requested}）`;
      emailChangeCodes.hidden = false;
      if (animate) window.__gpawayRevealPanel?.(emailChangeCodes);
      emailChangeSubmit.textContent = '验证并更换';
      emailChangeCooldown.start(change.retryAt);
    }

    profileEditEmailBtn?.addEventListener('click', async () => {
      const account = window.__gpawayActiveAccount;
      if (!account?.cloud || emailChangeDialog.open) return;
      const progressKey = 'gpaway.email-change.v1:' + account.keyId;
      const change = { original: account.username, requested: null, retryAt: 0, oldVerified: false, progressKey };
      emailChange = change;
      emailChangeForm.reset();
      emailChangeNew.readOnly = false;
      emailChangeOldCode.readOnly = false;
      emailChangeCodes.hidden = true;
      emailChangeStatus.textContent = '';
      emailChangeSubmit.textContent = '发送验证码';
      emailChangeSubmit.disabled = true;
      window.__gpawayOpenDialog(emailChangeDialog);
      try {
        const pending = await window.__gpawayCloud.pendingEmailChange();
        if (emailChange !== change || !pending) return;
        change.original = pending.original;
        change.retryAt = pending.sentAt + 60_000;
        if (Date.now() >= pending.sentAt + 300_000) {
          emailChangeStatus.textContent = '上次验证码已过期，请输入新邮箱并重新发送。';
          sessionStorage.removeItem(progressKey);
          return;
        }
        change.pending = pending;
        emailChangeStatus.textContent = '重新输入上次的新邮箱可继续验证，也可以填入其他地址。';
      } catch {
        if (emailChange === change) emailChangeStatus.textContent = '暂时无法查看上次的发信记录。';
      } finally {
        if (emailChange === change) emailChangeSubmit.disabled = false;
      }
    });
    emailChangeNew.addEventListener('input', () => {
      const pending = emailChange?.pending;
      if (!emailChange || emailChange.requested) return;
      const canResume = pending && Date.now() < pending.sentAt + 300_000 &&
        emailChangeNew.value.trim().toLowerCase() === pending.requested.toLowerCase();
      emailChangeSubmit.textContent = canResume ? '继续验证' : '发送验证码';
    });
    emailChangeDialog.addEventListener('close', () => {
      emailChange = undefined;
      emailChangeCooldown.reset();
      showButtonSpinner(emailChangeSubmit);
      showButtonSpinner(emailChangeResend);
    });
    async function submitEmailChangeForm(event) {
      event.preventDefault();
      const change = emailChange;
      const resending = event.currentTarget === emailChangeResend;
      if (!change || emailChangeSubmit.disabled || (resending && (!change.requested || emailChangeResend.disabled))) return;
      emailChangeStatus.textContent = '';
      emailChangeSubmit.disabled = true;
      const sendButton = resending ? emailChangeResend : emailChangeSubmit;
      try {
        if (!change.requested || resending) {
          const next = emailChangeNew.value.trim();
          if (!emailChangeNew.validity.valid || next.toLowerCase() === change.original.toLowerCase()) {
            emailChangeStatus.textContent = '请输入不同于当前邮箱的有效地址。';
            return;
          }
          const pending = change.pending;
          if (!resending && pending && Date.now() < pending.sentAt + 300_000 &&
              next.toLowerCase() === pending.requested.toLowerCase()) {
            change.requested = pending.requested;
            change.sentAt = pending.sentAt;
            change.oldVerified = sessionStorage.getItem(change.progressKey) === String(pending.sentAt);
            showPendingEmailChange(change, true);
            emailChangeStatus.textContent = '请继续使用已发送的验证码。';
            return;
          }
          const remaining = Math.ceil((change.retryAt - Date.now()) / 1000);
          if (remaining > 0) {
            emailChangeStatus.textContent = `请等待 ${remaining} 秒后再发送验证码。`;
            return;
          }
          showButtonSpinner(sendButton, '正在发送验证码');
          const sentAt = await window.__gpawayCloud.requestEmailChange(next);
          if (emailChange !== change) return;
          change.requested = next;
          change.sentAt = sentAt;
          change.retryAt = sentAt + 60_000;
          sessionStorage.removeItem(change.progressKey);
          change.oldVerified = false;
          emailChangeOldCode.readOnly = false;
          emailChangeOldCode.value = '';
          emailChangeNewCode.value = '';
          showPendingEmailChange(change, emailChangeCodes.hidden);
          emailChangeStatus.textContent = '请查收原邮箱和新邮箱中的验证码。';
          return;
        }
        const oldCode = emailChangeOldCode.value.trim();
        const newCode = emailChangeNewCode.value.trim();
        if ((!change.oldVerified && !/^\d{6}$/.test(oldCode)) || !/^\d{6}$/.test(newCode)) {
          emailChangeStatus.textContent = '请输入原邮箱和新邮箱各自的 6 位数字验证码。';
          return;
        }
        if (!change.oldVerified) {
          await window.__gpawayCloud.verifyEmailChange(change.original, oldCode);
          change.oldVerified = true;
          sessionStorage.setItem(change.progressKey, String(change.sentAt));
          emailChangeOldCode.value = '';
          emailChangeOldCode.readOnly = true;
          emailChangeOldCode.placeholder = '已验证';
        }
        await window.__gpawayCloud.verifyEmailChange(change.requested, newCode);
        const confirmed = await window.__gpawayCloud.currentEmail();
        if (confirmed?.toLowerCase() !== change.requested.toLowerCase()) throw new Error('Email change is incomplete');
        sessionStorage.removeItem(change.progressKey);
        window.__gpawayActiveAccount.username = confirmed;
        if (profileEmailValue) profileEmailValue.textContent = confirmed;
        syncAccountBadge();
        if (emailChange === change && emailChangeDialog.open) await window.__gpawayCloseDialog(emailChangeDialog);
        window.__gpawayAnnounce?.('电子邮件已更换。');
      } catch (error) {
        if (emailChange === change) {
          if (error?.status === 429) {
            change.retryAt = Date.now() + 60_000;
            if (change.requested) emailChangeCooldown.start(change.retryAt);
            emailChangeStatus.textContent = '请求过于频繁，请稍后重试。已收到的验证码仍可使用。';
          } else {
            emailChangeStatus.textContent = !change.requested || resending
              ? '验证码发送失败，请稍后重试。'
              : '验证未完成，请检查验证码或在到期后重发。';
          }
        }
      } finally {
        if (emailChange === change) {
          showButtonSpinner(sendButton);
          emailChangeSubmit.disabled = false;
        }
      }
    }
    emailChangeForm.addEventListener('submit', submitEmailChangeForm);
    emailChangeResend.addEventListener('click', submitEmailChangeForm);
    profileCancelEmailBtn?.addEventListener('click', () => setEmailEditing(false));
    profileEmailInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); setEmailEditing(false); }
    });
    profileEmailForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const acct = window.__gpawayActiveAccount;
      if (!acct) return;
      const email = (profileEmailInput?.value || '').trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        window.__gpawayAnnounce?.('请输入有效的电子邮箱地址');
        return;
      }
      const cur = readProfile(acct);
      saveProfile(acct, { ...cur, email });
      try {
        const accounts = readAccounts();
        if (Object.hasOwn(accounts, acct.username)) {
          accounts[acct.username].email = email;
          saveAccounts(accounts);
        }
      } catch {}
      if (profileEmailValue) profileEmailValue.textContent = email || '未设置';
      setEmailEditing(false);
      window.__gpawayAnnounce?.(email ? '电子邮件已保存' : '已清除电子邮件');
    });

    /* Always-on Semester Detection & Onboarding Dialog (Grade + Semester) */
    let termCheckTimer = 0;
    function checkCurrentTermPrompt(delayMs = 160) {
      clearTimeout(termCheckTimer);
      termCheckTimer = setTimeout(() => {
        if (!window.__gpawayActiveAccount || appShell.hidden) return;
        if (!onboardingDialog || onboardingDialog.open) return;
        if (window.__gpawayGetCurrentTerm?.()) return;
        if (document.querySelector('dialog[open]')) return;
        const majorFields = document.getElementById('onboarding-major-fields');
        majorFields.hidden = !window.__gpawayNeedsMajor();
        if (!majorFields.hidden) resetOnboardingMajor();
        document.getElementById('onboarding-error').hidden = true;
        window.__gpawayOpenDialog?.(onboardingDialog);
      }, delayMs);
    }
    window.__gpawayCheckCurrentTerm = checkCurrentTermPrompt;
    document.querySelectorAll('dialog').forEach((dlg) => {
      if (dlg === onboardingDialog) return;
      dlg.addEventListener('close', () => checkCurrentTermPrompt(180));
    });
    onboardingDialog?.addEventListener('cancel', (e) => e.preventDefault());
    onboardingForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const yr = onboardingYear?.value ?? '0';
      const sn = onboardingSeason?.value ?? '秋季';
      const termKey = yr + '-' + sn;
      const major = window.__gpawayNeedsMajor()
        ? document.getElementById('onboarding-major').value : window.__gpawayGetMajor();
      try {
        window.__gpawayCompleteSetup(termKey, major);
      } catch (error) {
        const feedback = document.getElementById('onboarding-error');
        feedback.textContent = error.message;
        feedback.hidden = false;
        return;
      }
      try {
        const acct = window.__gpawayActiveAccount;
        if (acct) {
          const cur = readProfile(acct);
          saveProfile(acct, { ...cur, onboardingDone: true });
        }
      } catch {}
      try {
        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(onboardingDialog);
        else onboardingDialog.close();
      } catch {
        try { onboardingDialog.close(); } catch {}
      }
      window.__gpawayAnnounce?.('学业计划已设置');
    });

    function leaveToAuthPage() {
      const exitMs = reduceMotion.matches ? 0 : 140;
      appShell.classList.add('is-exiting');
      setTimeout(() => {
        try { sessionStorage.removeItem(SESSION_KEY); } catch {}
        window.__gpawayActiveAccount = null;
        syncAccountBadge();
        appShell.hidden = true;
        appShell.classList.remove('is-exiting');

        userInput.value = '';
        passInput.value = '';
        confirmInput.value = '';
        setMaskedInput(passInput, true);
        setMaskedInput(confirmInput, true);
        togglePass.textContent = '显示';
        setMode('login');

        authPage.hidden = false;
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          window.__gpawaySafeFocus?.(userInput);
          transitioning = false;
        });
      }, exitMs);
    }

    function openSuspensionNotice() {
      window.__gpawayOpenDialog(document.getElementById('account-suspended-dialog'));
    }
    window.__gpawayShowSuspension = openSuspensionNotice;

    function showError(msg) {
      errorEl.textContent = msg;
      errorEl.classList.toggle('is-visible', Boolean(msg));
    }

    function triggerShake() {
      if (reduceMotion.matches) return;
      form.classList.remove('is-shaking');
      void form.offsetWidth;
      form.classList.add('is-shaking');
    }
    form.addEventListener('animationend', (e) => {
      if (e.animationName === 'auth-shake') form.classList.remove('is-shaking');
    });

    function openPasswordStep() {
      if (!userInput.validity.valid) {
        showError('请输入有效的电子邮件地址。');
        userInput.focus();
        return;
      }
      showError('');
      passStepOpen = true;
      setAuthReveal(forgotRow, mode === 'login');
      setAuthReveal(passReveal, true);
      setAuthReveal(confirmReveal, mode === 'register');
      stepNextBtn.classList.add('is-done');
      stepNextBtn.tabIndex = -1;
      submitBtn.textContent = mode === 'register' ? '继续验证邮箱' : '登录';
      cardSubtitle.textContent = mode === 'register' ? '请设置密码，再验证邮箱。' : '请输入电子邮件对应的密码。';
      passInput.focus({ preventScroll: true });
    }

    const forgotRow = document.getElementById('auth-forgot-row');
    const authTerms = form.querySelector('.auth-footnote-reveal');

    function setAuthReveal(field, open) {
      field.inert = !open;
      field.classList.toggle('is-collapsed', !open);
    }

    function setMode(nextMode) {
      const changed = mode !== nextMode;
      const mobile = window.matchMedia('(max-width: 760px)').matches;
      mode = nextMode;
      tabsWrap.dataset.mode = mode;
      tabButtons.forEach(btn => btn.setAttribute('aria-selected', String(btn.dataset.authMode === mode)));
      const registering = mode === 'register';
      showError('');
      if (changed) userInput.value = '';
      passInput.value = '';
      confirmInput.value = '';
      resetAgreementState();
      userInput.readOnly = false;
      passInput.autocomplete = registering ? 'new-password' : 'current-password';
      passStepOpen = false;
      userReveal.classList.remove('is-collapsed');
      setAuthReveal(forgotRow, false);
      setAuthReveal(passReveal, passStepOpen);
      setAuthReveal(confirmReveal, false);
      setAuthReveal(agreeReveal, false);
      setAuthReveal(authTerms, !registering);
      stepNextBtn.classList.toggle('is-done', passStepOpen);
      stepNextBtn.tabIndex = passStepOpen ? -1 : 0;
      cardTitle.textContent = registering ? '创建账号' : '账号登录';
      cardSubtitle.textContent = registering ? '请输入电子邮件地址以创建账号。' : '请输入电子邮件地址以继续。';
      submitBtn.textContent = '继续';
      if (!form.contains(document.activeElement)) window.__gpawaySafeFocus?.(userInput, { preventScroll: true });
    }

    tabButtons.forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.authMode)));

    const mobileAuthLayout = window.matchMedia('(max-width: 760px)');
    const mOpenLoginBtn = document.getElementById('m-open-login');
    const mAuthCloseBtn = document.getElementById('mobile-auth-close');

    function currentAuthRoute() {
      if (location.hash === '#login') return 'login';
      if (location.hash === '#register') return 'register';
      return '';
    }

    const authStage = authPage.querySelector('.auth-stage');
    let routeMotion;
    function syncMobileAuthRoute(animate = false) {
      const route = mobileAuthLayout.matches && !window.__gpawayActiveAccount ? currentAuthRoute() : '';
      const previous = authPage.dataset.mobileRoute;
      if ((previous || '') === route) {
        if (!animate) routeMotion?.cancel();
        return;
      }
      routeMotion?.cancel();
      const moving = animate && mobileAuthLayout.matches && !reduceMotion.matches && !authPage.hidden;
      const direction = route ? 1 : -1;
      authPage.setAttribute('aria-labelledby', route ? 'auth-card-title' : 'auth-heading');
      if (route) {
        setMode(route);
        authPage.dataset.mobileRoute = route;
        mAuthCloseBtn.focus({ preventScroll: true });
      } else {
        delete authPage.dataset.mobileRoute;
        if (form.contains(document.activeElement)) document.activeElement.blur();
        if (mobileAuthLayout.matches && !authPage.hidden) {
          mOpenLoginBtn.focus({ preventScroll: true });
        }
      }
      window.scrollTo(0, 0);
      if (moving) {
        routeMotion = authStage.animate([
          { opacity: .76, translate: `${direction * 20}px 0` },
          { opacity: 1, translate: '0 0' }
        ], {duration: 230, easing: 'cubic-bezier(.18,.79,.23,1)'});
      }
    }

    function openMobilePasswordPage() {
      if (!mobileAuthLayout.matches || currentAuthRoute()) return;
      history.pushState({ gpawayAuth: true }, '', '#login');
      syncMobileAuthRoute(true);
    }

    function returnToWelcome() {
      if (history.state?.gpawayAuth) history.back();
      else {
        history.replaceState(null, '', location.pathname + location.search);
        syncMobileAuthRoute(true);
      }
    }

    window.addEventListener('hashchange', () => syncMobileAuthRoute(true));
    mobileAuthLayout.addEventListener('change', () => syncMobileAuthRoute());
    mOpenLoginBtn.addEventListener('click', openMobilePasswordPage);
    const emailDialog = document.getElementById('auth-email-dialog');
    const emailForm = document.getElementById('auth-email-form');
    const emailAddress = document.getElementById('auth-email-address');
    const emailError = document.getElementById('auth-email-error');
    const emailSubmit = document.getElementById('auth-email-submit');

    function showButtonSpinner(button, label = '') {
      button.toggleAttribute('data-login-spinner', Boolean(label));
      if (label) {
        button.setAttribute('aria-busy', 'true');
        button.setAttribute('aria-label', label);
      } else {
        button.removeAttribute('aria-busy');
        button.removeAttribute('aria-label');
      }
    }

    let providerButton;
    let providerResetTimer;
    function resetProviderButton(button = providerButton) {
      if (!button || providerButton !== button) return;
      clearTimeout(providerResetTimer);
      button.disabled = false;
      showButtonSpinner(button);
      providerButton = undefined;
    }
    window.addEventListener('pageshow', () => resetProviderButton());

    async function loginWithProvider(button, provider) {
      if (providerButton) return;
      providerButton = button;
      button.disabled = true;
      showError('');
      showButtonSpinner(button, provider === 'microsoft' ? '正在前往 Microsoft' : '正在登录');
      providerResetTimer = setTimeout(() => {
        resetProviderButton(button);
        showError('登录暂未跳转，请重试。');
        window.__gpawayAnnounce?.('登录暂未跳转，请重试。');
      }, 15000);
      try {
        const url = await (provider === 'google'
          ? window.__gpawayCloud.googleLoginUrl()
          : window.__gpawayCloud.socialLoginUrl(provider === 'microsoft' ? 'azure' : provider));
        if (providerButton === button) location.assign(url);
      } catch (error) {
        if (providerButton !== button) return;
        resetProviderButton(button);
        const message = error?.code === 'provider_disabled'
          ? (provider === 'apple' ? 'Apple 登录暂未开放。' : 'Microsoft 登录暂未开放。')
          : '登录暂未完成，请稍后重试。';
        showError(message);
        window.__gpawayAnnounce?.(message);
      }
    }

    const emailCodeFields = document.getElementById('auth-email-code-fields');
    const emailCode = document.getElementById('auth-email-code');
    const emailCodeHelp = document.getElementById('auth-email-code-help');
    const emailResend = document.getElementById('auth-email-resend');
    const emailCooldown = emailResendCooldown(emailResend);
    let emailRequest;
    let sentAddress;
    let emailPurpose = 'login';
    let pendingResetEmail;
    const emailTitle = document.getElementById('auth-email-title');
    const emailPasswordFields = document.getElementById('auth-email-password-fields');
    const emailNewPassword = document.getElementById('auth-email-new-password');
    const emailConfirmPassword = document.getElementById('auth-email-confirm-password');

    function resetEmailCode() {
      emailCooldown.reset();
      sentAddress = undefined;
      emailCode.value = '';
      emailCodeFields.hidden = true;
      emailPasswordFields.hidden = true;
      emailNewPassword.value = '';
      emailConfirmPassword.value = '';
      emailSubmit.textContent = '发送验证码';
      emailError.hidden = true;
    }

    function openEmailVerification(purpose) {
      if (!window.__gpawayCloud) {
        showError('云端账号暂不可用，请刷新后重试。');
        return;
      }
      emailPurpose = purpose;
      resetEmailCode();
      emailAddress.value = userInput.value.trim();
      emailAddress.readOnly = purpose === 'register';
      emailTitle.textContent = { login: '通过电子邮件验证码登录', register: '验证注册邮箱', reset: '通过邮箱找回密码' }[purpose];
      window.__gpawayOpenDialog(emailDialog);
      window.__gpawaySafeFocus?.(emailAddress, { preventScroll: true });
    }

    emailDialog.addEventListener('close', () => {
      emailRequest = undefined;
      if (pendingResetEmail) void window.__gpawayCloud.discardPending().catch(() => {});
      pendingResetEmail = undefined;
      emailSubmit.disabled = false;
      showButtonSpinner(emailSubmit);
      showButtonSpinner(emailResend);
      emailAddress.readOnly = false;
      resetEmailCode();
    });
    emailAddress.addEventListener('input', resetEmailCode);
    async function submitEmailForm(event) {
      event.preventDefault();
      const resending = event.currentTarget === emailResend;
      if (emailRequest || (resending && (emailResend.disabled || pendingResetEmail))) return;
      emailError.hidden = true;
      const address = emailAddress.value.trim();
      const token = emailCode.value.trim();
      const verifying = !resending && address === sentAddress;
      if (!emailAddress.validity.valid || (verifying && !pendingResetEmail && !/^\d{6}$/.test(token))) {
        emailError.textContent = emailAddress.validity.valid ? '请输入邮件中的 6 位数字验证码。' : '请输入有效的电子邮件地址。';
        emailError.hidden = false;
        return;
      }
      if (pendingResetEmail && (!emailNewPassword.validity.valid || emailNewPassword.value !== emailConfirmPassword.value)) {
        emailError.textContent = '新密码至少需要 8 个字符，且两次输入须一致。';
        emailError.hidden = false;
        return;
      }
      const request = {};
      const purpose = emailPurpose;
      emailRequest = request;
      emailAddress.readOnly = true;
      emailSubmit.disabled = true;
      const actionButton = resending ? emailResend : emailSubmit;
      showButtonSpinner(actionButton, verifying ? '正在验证' : '正在发送验证码');
      try {
        if (!verifying) {
          if (purpose === 'reset') {
            await window.__gpawayCloud.sendRecoveryCode(address);
          } else if (purpose === 'register') {
            if (resending) await window.__gpawayCloud.resendRegistrationCode(address);
            else await window.__gpawayCloud.sendRegistrationCode(address, passInput.value);
          } else {
            await window.__gpawayCloud.sendEmailCode(address);
          }
          if (emailRequest !== request || !emailDialog.open) return;
          sentAddress = address;
          if (emailCodeFields.hidden) {
            emailCodeFields.hidden = false;
            window.__gpawayRevealPanel?.(emailCodeFields);
          }
          emailCode.value = '';
          emailCooldown.start();
          emailCodeHelp.textContent = purpose === 'register'
            ? '如该邮箱可用于注册，你会收到验证码。已有账号请返回登录。'
            : '验证码已发送，请查看邮箱。';
          emailSubmit.textContent = purpose === 'login' ? '验证并登录' : '验证邮箱';
          window.__gpawaySafeFocus?.(emailCode, { preventScroll: true });
          return;
        }
        if (!pendingResetEmail) {
          if (purpose === 'reset') {
            await window.__gpawayCloud.verifyEmailCode(address, token, 'recovery');
          } else if (purpose === 'register') {
            await window.__gpawayCloud.verifyEmailCode(address, token, 'signup');
          } else {
            await window.__gpawayCloud.verifyEmailCode(address, token);
          }
          if (emailRequest !== request || !emailDialog.open) {
            await window.__gpawayCloud.discardPending();
            return;
          }
        }
        if (purpose === 'reset' && !pendingResetEmail) {
          pendingResetEmail = address;
          emailCodeFields.hidden = true;
          emailPasswordFields.hidden = false;
          emailSubmit.textContent = '保存新密码';
          window.__gpawaySafeFocus?.(emailNewPassword, { preventScroll: true });
          return;
        }
        if (purpose === 'reset') {
          await window.__gpawayCloud.setVerifiedPassword(emailNewPassword.value);
          pendingResetEmail = undefined;
          await window.__gpawayCloud.discardPending();
          await window.__gpawayCloseDialog(emailDialog);
          window.__gpawayAnnounce?.('密码已重置，请使用新密码登录。');
        } else {
          if (purpose === 'register') {
            passInput.value = '';
            confirmInput.value = '';
          }
          await window.__gpawayCloseDialog(emailDialog);
          try {
            await window.__gpawayCloud.finishEmailLogin();
          } catch {
            await window.__gpawayCloud.discardPending().catch(() => {});
            window.__gpawayAnnounce?.('登录未完成，请重新获取验证码后重试。');
          }
        }
      } catch (error) {
        if (emailRequest !== request || !emailDialog.open) return;
        if (error?.code === 'user_banned') {
          await window.__gpawayCloseDialog(emailDialog);
          openSuspensionNotice();
          return;
        }
        if (resending && error?.status === 429) emailCooldown.start();
        emailError.textContent = error?.status === 429
          ? '验证码请求过于频繁，请稍等一分钟再试。'
          : (verifying ? '验证或保存失败。请核对验证码，或重新获取后再试。' : '验证码发送失败，请稍后重试。');
        emailError.hidden = false;
      } finally {
        if (emailRequest === request) {
          emailRequest = undefined;
          emailAddress.readOnly = purpose === 'register' || Boolean(pendingResetEmail);
          emailSubmit.disabled = false;
          showButtonSpinner(actionButton);
        }
      }
    }
    emailForm.addEventListener('submit', submitEmailForm);
    emailResend.addEventListener('click', submitEmailForm);

    authPage.querySelectorAll('[data-auth-provider]').forEach(button => {
      button.addEventListener('click', () => {
        const provider = button.dataset.authProvider;
        void loginWithProvider(button, provider);
      });
    });
    mAuthCloseBtn.addEventListener('click', returnToWelcome);

    stepNextBtn.addEventListener('click', openPasswordStep);
    userInput.addEventListener('input', () => {
      if (!passStepOpen) return;
      passStepOpen = false;
      passInput.value = '';
      setAuthReveal(passReveal, false);
      setAuthReveal(forgotRow, false);
      stepNextBtn.classList.remove('is-done');
      stepNextBtn.tabIndex = 0;
      submitBtn.textContent = '继续';
    });

    /* Anti-Strong-Password masking for iOS Safari (-webkit-text-security: disc on type="text") */
    const supportsTextSecurity = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('-webkit-text-security', 'disc');
    function setMaskedInput(el, masked) {
      if (!el) return;
      if (supportsTextSecurity) {
        el.type = 'text';
        el.classList.toggle('is-masked', Boolean(masked));
      } else {
        el.type = masked ? 'password' : 'text';
      }
    }
    document.getElementById('auth-forgot-btn').addEventListener('click', () => openEmailVerification('reset'));
    document.getElementById('auth-use-code').addEventListener('click', () => openEmailVerification('login'));
    [passInput, confirmInput, cpCurrent, cpNext, cpConfirm].forEach(el => setMaskedInput(el, true));

    /* Lock pinch-to-zoom on iOS Safari */
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => {
      document.addEventListener(ev, e => e.preventDefault(), { passive: false });
    });

    togglePass.addEventListener('click', () => {
      const currentlyMasked = supportsTextSecurity ? passInput.classList.contains('is-masked') : passInput.type === 'password';
      setMaskedInput(passInput, !currentlyMasked);
      if (mode === 'register') setMaskedInput(confirmInput, !currentlyMasked);
      togglePass.textContent = currentlyMasked ? '隐藏' : '显示';
      window.__gpawaySafeFocus?.(passInput);
    });

    [userInput, passInput, confirmInput].forEach(el => el.addEventListener('input', () => showError('')));

    /* Zero-Overlap Standalone Page Route Transition (#auth-page -> #app-shell) */
    function enterAppRoute(session, isNewAccount = false) {
      if (form.contains(document.activeElement)) document.activeElement.blur();
      transitioning = true;
      window.__gpawayActiveAccount = session;
      try {
        if (session.cloud) sessionStorage.removeItem(SESSION_KEY);
        else sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } catch {}
      syncAccountBadge();
      showError('');
      submitBtn.disabled = true;

      const exitMs = reduceMotion.matches ? 0 : 140;
      authPage.classList.add('is-exiting');

      setTimeout(() => {
        authPage.hidden = true;
        if (currentAuthRoute()) history.replaceState(null, '', location.pathname + location.search);
        syncMobileAuthRoute();
        authPage.classList.remove('is-exiting');
        submitBtn.disabled = false;
        window.__gpawayReloadAccount?.();
        appShell.hidden = false;
        if (!reduceMotion.matches) {
          appShell.classList.add('is-entering');
          setTimeout(() => appShell.classList.remove('is-entering'), 210);
        }
        transitioning = false;
        checkCurrentTermPrompt(280);
      }, exitMs);
    }

    window.__gpawayReadCloudAgreement = () => new Promise(resolve => {
      resetAgreementState();
      openAgreementModal(false);
      agreeDialog.addEventListener('close', () => resolve(agreementConfirmed), { once: true });
    });
    window.__gpawayEnterCloud = enterAppRoute;

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (transitioning || submitBtn.disabled) return;
      if (!passStepOpen) { openPasswordStep(); return; }
      if (!window.__gpawayCloud || !userInput.validity.valid || !passInput.value) {
        showError('请输入有效的电子邮件地址和密码。');
        return;
      }
      if (mode === 'register' && (passInput.value.length < 8 || passInput.value !== confirmInput.value)) {
        showError('密码至少需要 8 个字符，且两次输入须一致。');
        return;
      }
      showError('');
      submitBtn.disabled = true;
      try {
        if (mode === 'register') {
          openEmailVerification('register');
        } else {
          await window.__gpawayCloud.passwordLogin(userInput.value.trim(), passInput.value);
        }
      } catch (error) {
        if (error?.code === 'user_banned') {
          openSuspensionNotice();
          return;
        }
        showError(mode === 'register' ? '暂时无法创建账号，请重试。' : '电子邮件或密码不正确，或登录暂不可用。');
        triggerShake();
      } finally {
        if (!transitioning) submitBtn.disabled = false;
      }
    });

    lockBtn?.addEventListener('click', () => window.__gpawayOpenLogoutDialog?.());

    logoutForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (transitioning) return;
      transitioning = true;
      try {
        if (window.__gpawayActiveAccount?.cloud) await window.__gpawayCloud.logout();
      } catch {
        transitioning = false;
        window.__gpawayAnnounce?.('退出失败，请再试一次。');
        return;
      }
      if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(logoutDialog);
      else logoutDialog.close();
      leaveToAuthPage();
    });

    openChangePwBtn?.addEventListener('click', () => {
      cpForm.reset();
      cpError.textContent = '';
      window.__gpawayOpenDialog?.(cpDialog);
    });
    cpForm?.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = cpForm.querySelector('button[type=submit]');
      if (submit.disabled) return;
      if (!cpCurrent.value || cpNext.value.length < 8 || cpNext.value !== cpConfirm.value) {
        cpError.textContent = '请输入当前密码，并确认两次新密码相同且至少 8 个字符。';
        return;
      }
      submit.disabled = true;
      cpError.textContent = '';
      try {
        await window.__gpawayCloud.changePassword(cpCurrent.value, cpNext.value);
        cpForm.reset();
        await window.__gpawayCloseDialog(cpDialog);
        window.__gpawayAnnounce?.('密码已更新。');
      } catch {
        cpError.textContent = '更改失败，请检查当前密码，或退出后通过邮箱找回密码。';
      } finally {
        submit.disabled = false;
      }
    });

    openDeleteAcctBtn?.addEventListener('click', () => {
      const account = window.__gpawayActiveAccount;
      if (!account?.cloud) return;
      delAcctForm.reset();
      delAcctLabel.textContent = account.username;
      window.__gpawayOpenDialog(delAcctDialog);
    });
    bindSensitiveEmail(delAcctForm, delAcctDialog, 'delete-account', delAcctError, async code => {
      await window.__gpawayCloud.deleteAccount(code);
      await window.__gpawayCloseDialog(delAcctDialog);
      leaveToAuthPage();
    });

    if (window.__gpawayActiveAccount) {
      syncAccountBadge();
      checkCurrentTermPrompt(260);
    } else {
      requestAnimationFrame(() => window.__gpawaySafeFocus?.(userInput));
    }

    /* ========================================================================
       Unhurried Multi-Stroke Living Rough-Ink Claude-Orange Sketch Engine
       - Graceful multi-stroke editorial illustration (NOT rushed, NOT tangled):
         1) Arching botanical branch & unfurling leaves with delicate veins
         2) Soft flowing breeze ribbon
         3) Clean, unmistakably graceful soaring swallow in flight
         4) Hand-sketched Claude warm terracotta sun-starburst & floating petals
       - Calm unhurried drawing cadence (~4.4s) + serene living rhythm (~3.4s)
       - Tactile rough dry-brush paper grain + continuous thick-to-thin width
         pulsation & gentle 6fps hand-drawn boil even after drawing finishes
       ======================================================================== */
    const sceneSketch = document.getElementById('auth-scene-sketch');
    const scenePreview = document.getElementById('auth-scene-preview');
    const sketchCanvas = document.getElementById('auth-sketch-canvas');
    let sceneTimer = 0;
    let sketchRaf = 0;

    function prng(n) {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    }

    function sampleStroke(segs, startMs, durMs, widthScale, seedBase) {
      const raw = [];
      for (let s = 0; s < segs.length; s++) {
        const [x0, y0, x1, y1, x2, y2, x3, y3] = segs[s];
        const approxLen = Math.hypot(x1-x0, y1-y0) + Math.hypot(x2-x1, y2-y1) + Math.hypot(x3-x2, y3-y2);
        const steps = Math.max(12, Math.ceil(approxLen * 0.9));
        for (let i = (s === 0 ? 0 : 1); i <= steps; i++) {
          const t = i / steps, mt = 1 - t;
          raw.push({
            x: mt*mt*mt*x0 + 3*mt*mt*t*x1 + 3*mt*t*t*x2 + t*t*t*x3,
            y: mt*mt*mt*y0 + 3*mt*mt*t*y1 + 3*mt*t*t*y2 + t*t*t*y3
          });
        }
      }
      const cum = [0];
      for (let i = 1; i < raw.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
      }
      const totalLen = Math.max(1, cum[cum.length - 1]);
      const count = mobileAuthLayout.matches ? 48 : 72;
      const pts = [];
      let j = 0;
      for (let k = 0; k <= count; k++) {
        const d = (k / count) * totalLen;
        while (j < cum.length - 2 && cum[j + 1] < d) j++;
        const span = Math.max(1e-5, cum[j + 1] - cum[j]);
        const frac = (d - cum[j]) / span;
        pts.push({
          x: raw[j].x + (raw[j + 1].x - raw[j].x) * frac,
          y: raw[j].y + (raw[j + 1].y - raw[j].y) * frac,
          u: k / count,
          r1: prng(seedBase + k * 1.7 + 3) - 0.5,
          r2: prng(seedBase + k * 2.9 + 11) - 0.5,
          grain: prng(seedBase + k * 5.3 + 19)
        });
      }

      const nibX = Math.cos(-0.62), nibY = Math.sin(-0.62);
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 2)];
        const next = pts[Math.min(pts.length - 1, i + 2)];
        const dx = next.x - prev.x, dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const tx = dx / len, ty = dy / len;
        pts[i].nx = -ty;
        pts[i].ny = tx;

        const nibCross = Math.abs(tx * nibY - ty * nibX);
        const organic = 0.5 + 0.5 * Math.sin(pts[i].u * Math.PI * 5.5 + seedBase);
        let w = (0.95 + nibCross * 2.75 + organic * 0.45 + pts[i].r1 * 0.4) * widthScale;

        if (pts[i].u < 0.08) w *= (0.18 + 0.82 * (pts[i].u / 0.08));
        if (pts[i].u > 0.90) w *= (0.16 + 0.84 * ((1 - pts[i].u) / 0.10));
        pts[i].w = Math.max(0.42, w);
      }

      for (let pass = 0; pass < 2; pass++) {
        const copy = pts.map(p => p.w);
        for (let i = 2; i < pts.length - 2; i++) {
          pts[i].w = (copy[i-2] + copy[i-1]*2 + copy[i]*3 + copy[i+1]*2 + copy[i+2]) / 9;
        }
      }
      return { pts, startMs, durMs, seedBase };
    }

    /* ========================================================================
       Act 1 -> True Geometric Swirl Morph -> Act 2 (GPAway Logo)
       - 10 paired strokes (73 uniform points each) for 1-to-1 point morphing
       - Multi-nib orchestral drawing: 3-4 glowing nibs paint flower, leaves,
         branch, wind ribbon & soaring swallow simultaneously!
       - Seamless curved vortex morph + sparkling terracotta ink-dust trail
         sculpts the exact botanical strokes directly into "GPAway" + arc!
       ======================================================================== */
    const sketchStrokes = [
      /* 0 (Nib A, 0.00s): Sweeping botanical branch -> morphs into GPAway underline arc */
      sampleStroke([
        [ 32, 164,  88, 152, 154, 134, 212, 114],
        [212, 114, 238, 105, 256,  98, 270,  94]
      ], 0, 1250, 1.16, 11),

      /* 1 (Nib B, 0.25s, parallel!): Blooming Flower — Left & Upper Petals -> morphs into 'G' */
      sampleStroke([
        [134, 106, 112,  98,  96,  76, 106,  58],
        [106,  58, 118,  42, 136,  54, 138,  84],
        [138,  84, 138,  52, 156,  38, 170,  54],
        [170,  54, 180,  68, 166,  92, 146, 104]
      ], 250, 1200, 1.04, 73),

      /* 2 (Nib C, 0.38s, parallel!): Blooming Flower — Outer Side & Lower Petals -> morphs into 'P' stem */
      sampleStroke([
        [132, 106, 104, 114,  82, 104,  82,  86],
        [ 82,  86,  84,  70, 104,  76, 130,  96]
      ], 380, 980, 0.96, 141),

      /* 3 (Nib D, 0.52s, parallel!): Blooming Flower — Right Petal & Inner Crown -> morphs into 'P' bowl */
      sampleStroke([
        [146, 102, 174, 104, 194,  90, 190,  72],
        [190,  72, 184,  58, 164,  68, 146,  92],
        [146,  92, 138,  82, 130,  86, 126,  96]
      ], 520, 1050, 0.96, 209),

      /* 4 (Nib B, 0.85s, parallel!): Sprouting Lower-Left Leaf -> morphs into 'A' legs */
      sampleStroke([
        [ 84, 150,  68, 130,  70, 106,  86,  98],
        [ 86,  98, 102, 112, 100, 134,  88, 148]
      ], 850, 880, 0.94, 277),

      /* 5 (Nib C, 1.05s, parallel!): Sprouting Lower-Right Leaf -> morphs into 'A' crossbar */
      sampleStroke([
        [168, 128, 186, 136, 204, 148, 212, 164],
        [212, 164, 190, 166, 170, 152, 164, 132]
      ], 1050, 820, 0.92, 349),

      /* 6 (Nib A, 1.25s, parallel!): Flowing Wind Ribbon curling upward -> morphs into 'w' */
      sampleStroke([
        [218, 118, 254, 128, 286, 114, 314,  96],
        [314,  96, 336,  82, 358,  80, 382,  86]
      ], 1250, 960, 0.78, 419),

      /* 7 (Nib D, 1.55s, parallel!): Soaring Swallow — sweeping front wing & back -> morphs into 'a' */
      sampleStroke([
        [284,  84, 300,  48, 322,  22, 348,  16],
        [348,  16, 350,  40, 340,  58, 328,  68],
        [328,  68, 350,  56, 372,  52, 398,  58]
      ], 1550, 1020, 1.06, 503),

      /* 8 (Nib B, 1.85s, parallel!): Soaring Swallow — far lifted wing -> morphs into 'y' cup */
      sampleStroke([
        [332,  58, 348,  36, 364,  22, 380,  20],
        [380,  20, 376,  38, 366,  50, 354,  58]
      ], 1850, 760, 0.88, 593),

      /* 9 (Nib C, 1.95s, parallel!): Soaring Swallow — chest & forked tail -> morphs into 'y' descender */
      sampleStroke([
        [396,  58, 378,  66, 360,  76, 338,  84],
        [338,  84, 310,  94, 282,  98, 258, 104],
        [258, 104, 286,  92, 304,  86, 318,  84]
      ], 1950, 880, 0.96, 683)
    ];

    /* 10 paired target strokes forming italic "GPAway" + signature sweeping crescent arc */
    const logoStrokes = [
      /* 0 <- Branch: Signature GPAway upward-sweeping crescent underline */
      sampleStroke([
        [ 86, 158, 162, 143, 258, 141, 354, 152],
        [354, 152, 372, 154, 388, 157, 402, 161]
      ], 0, 1, 1.18, 11),

      /* 1 <- Flower main petals: 'G' */
      sampleStroke([
        [133,  74, 126,  60, 106,  58,  92,  70],
        [ 92,  70,  76,  84,  72, 114,  84, 129],
        [ 84, 129,  96, 141, 118, 138, 127, 124],
        [127, 124, 130, 114, 131, 105, 132,  99],
        [132,  99, 123,  99, 115,  99, 107,  99]
      ], 0, 1, 1.32, 73),

      /* 2 <- Flower side petal: 'P' stem */
      sampleStroke([
        [144, 136, 149, 112, 155,  86, 161,  62]
      ], 0, 1, 1.34, 141),

      /* 3 <- Flower right petal: 'P' bowl */
      sampleStroke([
        [161,  62, 184,  60, 196,  70, 192,  84],
        [192,  84, 188,  98, 171, 102, 152, 102]
      ], 0, 1, 1.24, 209),

      /* 4 <- Leaf 1: 'A' legs */
      sampleStroke([
        [191, 136, 203, 108, 215,  82, 227,  62],
        [227,  62, 232,  86, 237, 112, 242, 136]
      ], 0, 1, 1.30, 277),

      /* 5 <- Leaf 2: 'A' crossbar */
      sampleStroke([
        [203, 112, 215, 111, 227, 111, 237, 111]
      ], 0, 1, 1.12, 349),

      /* 6 <- Wind ribbon: 'w' */
      sampleStroke([
        [255,  88, 258, 106, 261, 124, 265, 135],
        [265, 135, 272, 118, 279, 101, 286,  90],
        [286,  90, 289, 108, 292, 124, 296, 135],
        [296, 135, 304, 118, 312, 101, 320,  88]
      ], 0, 1, 1.22, 419),

      /* 7 <- Swallow wing: 'a' */
      sampleStroke([
        [356,  96, 349,  85, 332,  86, 324,  98],
        [324,  98, 316, 112, 319, 131, 332, 136],
        [332, 136, 344, 139, 353, 126, 356, 112],
        [356, 112, 358, 100, 359,  92, 360,  88],
        [360,  88, 356, 106, 353, 124, 354, 136]
      ], 0, 1, 1.20, 503),

      /* 8 <- Swallow back wing: 'y' upper cup */
      sampleStroke([
        [371,  88, 374, 105, 377, 121, 381, 132],
        [381, 132, 389, 118, 397, 102, 405,  88]
      ], 0, 1, 1.18, 593),

      /* 9 <- Swallow tail: 'y' sweeping descender */
      sampleStroke([
        [405,  88, 394, 114, 382, 140, 370, 155],
        [370, 155, 363, 163, 356, 165, 350, 162]
      ], 0, 1, 1.18, 683)
    ];

    const MORPH_START_MS = 4350;
    const MORPH_DUR_MS   = 1850;

    function drawHandSketchedSun(ctx, cx, cy, r, alpha, boilFrame, elapsedMs) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedMs * 0.00024);
      ctx.globalAlpha = alpha;
      const rays = 9;
      for (let i = 0; i < rays; i++) {
        const baseAngle = (i / rays) * Math.PI * 2;
        const jA = (prng(i * 13 + boilFrame * 7) - 0.5) * 0.07;
        const jL = 0.88 + prng(i * 17 + boilFrame * 5) * 0.24;
        const len = (i % 2 === 0 ? r : r * 0.65) * jL;
        const baseW = (i % 2 === 0 ? 2.15 : 1.35) * (0.9 + 0.20 * Math.sin(elapsedMs * 0.0032 + i));
        ctx.save();
        ctx.rotate(baseAngle + jA);
        ctx.beginPath();
        ctx.moveTo(2.8, -baseW * 0.55);
        ctx.quadraticCurveTo(len * 0.48, -baseW * 0.36, len, (prng(i + boilFrame) - 0.5) * 0.75);
        ctx.quadraticCurveTo(len * 0.52,  baseW * 0.36, 2.8,  baseW * 0.55);
        ctx.closePath();
        ctx.fillStyle = '#D97757';
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    function drawFourPointSpark(ctx, x, y, r, alpha) {
      if (alpha <= 0.02 || r <= 0.4) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#E68A62';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r, 0);
      ctx.quadraticCurveTo(r * 0.22,  r * 0.22, 0, r);
      ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r, 0);
      ctx.quadraticCurveTo(-r * 0.22,-r * 0.22, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function easeInOutQuart(t) {
      return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    }

    function renderCalligraphicFrame(elapsedMs) {
      if (!sketchCanvas) return;
      const ctx = sketchCanvas.getContext('2d');
      if (!ctx) return;
      const W = 468, H = 210;
      const isNarrow = window.innerWidth <= 760;
      const dpr = Math.min(isNarrow ? 1.75 : 2.5, window.devicePixelRatio || 2);
      if (sketchCanvas.width !== Math.round(W * dpr) || sketchCanvas.height !== Math.round(H * dpr)) {
        sketchCanvas.width = Math.round(W * dpr);
        sketchCanvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      /* Graceful fade-out over the final 850ms before looping back to the flower */
      const loopFadeOut = reduceMotion.matches ? 0 : Math.max(0, Math.min(1, (elapsedMs - 8900) / 850));
      const loopAlpha = 1 - (loopFadeOut < 0.5 ? 2 * loopFadeOut * loopFadeOut : 1 - Math.pow(-2 * loopFadeOut + 2, 2) / 2);
      if (loopAlpha <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = loopAlpha;

      const boilFrame = reduceMotion.matches ? 0 : Math.floor(elapsedMs / 150);
      const tSec = reduceMotion.matches ? 0 : elapsedMs * 0.001;
      const wavePhase = tSec * 3.1;

      /* Global morph progress: 0 = Flower+Swallow, 0..1 = Curved Vortex Morph, 1 = GPAway Logo */
      const morphGlobal = reduceMotion.matches
        ? 1
        : Math.max(0, Math.min(1, (elapsedMs - MORPH_START_MS) / MORPH_DUR_MS));

      /* Subtle warm light-sweep shimmer across GPAway right as morph finishes */
      const glintT = Math.max(0, Math.min(1, (elapsedMs - (MORPH_START_MS + MORPH_DUR_MS - 180)) / 920));
      const glintX = 50 + glintT * 380;

      const grad = ctx.createLinearGradient(20, 172, 445, 18);
      grad.addColorStop(0,    '#C25A38');
      grad.addColorStop(0.45, '#D97757');
      grad.addColorStop(0.78, '#E48964');
      grad.addColorStop(1,    '#CB623F');

      const activeTips = [];

      function liveBotanicalOffset(sIdx, p, life) {
        if (reduceMotion.matches || life <= 0) return { dx: 0, dy: 0 };
        if (sIdx >= 7) {
          const glideX = Math.sin(tSec * 1.45) * 5.8;
          const glideY = Math.sin(tSec * 2.25) * 6.8;
          const wingArea = Math.max(0, (78 - p.y) / 60);
          const wingFlap = -Math.sin(tSec * 3.8) * 6.4 * wingArea * wingArea;
          return {
            dx: (glideX + Math.cos(tSec * 2.1 + p.u * 3) * 1.6) * life,
            dy: (glideY + wingFlap) * life
          };
        }
        if (sIdx === 6) {
          return {
            dx: Math.sin(tSec * 1.9 + p.u * 2.5) * 4.0 * life,
            dy: Math.sin(p.u * 6.2 - tSec * 3.4) * 5.2 * life
          };
        }
        if (sIdx >= 1 && sIdx <= 3) {
          /* Flower petals bloom gently outward and breathe */
          const bloom = Math.sin(tSec * 2.1 + sIdx * 0.9) * 3.4;
          const ang = Math.atan2(p.y - 84, p.x - 138);
          return {
            dx: Math.cos(ang) * bloom * life,
            dy: (Math.sin(ang) * bloom + Math.cos(tSec * 1.7 + p.u * 2) * 2.0) * life
          };
        }
        if (sIdx === 4 || sIdx === 5) {
          const ph = sIdx * 1.3;
          return {
            dx: Math.sin(tSec * 1.8 + ph) * 3.4 * life,
            dy: Math.cos(tSec * 2.2 + ph + p.u * 2.2) * 4.2 * life
          };
        }
        const reach = 0.22 + 0.78 * p.u;
        return {
          dx: Math.sin(tSec * 1.35 + p.u * 2.4) * 2.6 * reach * life,
          dy: Math.cos(tSec * 1.65 + p.u * 3.0) * 3.6 * reach * life
        };
      }

      function liveLogoOffset(sIdx, p, life) {
        if (reduceMotion.matches || life <= 0) return { dx: 0, dy: 0 };
        if (sIdx === 0) {
          return {
            dx: Math.sin(tSec * 1.85 + p.u * 2.4) * 3.0 * life,
            dy: Math.sin(p.u * 5.6 - tSec * 3.1) * 4.2 * life
          };
        }
        const ph = sIdx * 0.68;
        return {
          dx: Math.sin(tSec * 1.55 + ph + p.u * 1.8) * 2.2 * life,
          dy: Math.cos(tSec * 2.15 + ph + p.u * 2.4) * 3.6 * life
        };
      }

      for (let sIdx = 0; sIdx < sketchStrokes.length; sIdx++) {
        const stA = sketchStrokes[sIdx];
        const stB = logoStrokes[sIdx];
        if (!reduceMotion.matches && elapsedMs < stA.startMs) continue;

        const rawT = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - stA.startMs) / stA.durMs);
        const prog = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const settleMs = Math.max(0, elapsedMs - (stA.startMs + stA.durMs * 0.68));
        const life = reduceMotion.matches ? 0 : Math.min(1, settleMs / 620);

        const ptsA = stA.pts;
        const ptsB = stB.pts;
        const endIdx = Math.max(2, Math.min(ptsA.length - 1, Math.floor(prog * (ptsA.length - 1))));

        /* Build morphed centerline points for this frame */
        const morphed = new Array(endIdx + 1);
        const swirlDir = (sIdx % 2 === 0 ? 1 : -1);
        for (let i = 0; i <= endIdx; i++) {
          const pA = ptsA[i];
          const pB = ptsB[i];

          /* Staggered wave morph per stroke & point */
          const stagger = sIdx * 0.036 + pA.u * 0.14;
          const localRaw = Math.max(0, Math.min(1, (morphGlobal - stagger) / Math.max(0.25, 1 - 0.46)));
          const m = easeInOutQuart(localRaw);

          const oA = m < 1 ? liveBotanicalOffset(sIdx, pA, life) : { dx: 0, dy: 0 };
          const oB = m > 0 ? liveLogoOffset(sIdx, pB, life) : { dx: 0, dy: 0 };
          const ax = pA.x + oA.dx, ay = pA.y + oA.dy;
          const bx = pB.x + oB.dx, by = pB.y + oB.dy;

          /* Curved swirling ribbon lift during mid-morph */
          const ddx = bx - ax, ddy = by - ay;
          const dist = Math.hypot(ddx, ddy) || 1;
          const perpX = -ddy / dist, perpY = ddx / dist;
          const arcEnv = Math.sin(Math.PI * m);
          const swirlAmp = Math.min(54, dist * 0.34 + 14) * swirlDir * Math.sin(pA.u * Math.PI * 0.85 + 0.15);

          const x = ax + ddx * m + perpX * arcEnv * swirlAmp;
          const y = ay + ddy * m + perpY * arcEnv * swirlAmp;
          const baseW = pA.w * (1 - m) + pB.w * m;
          const morphRibbonBoost = 1 + arcEnv * 0.24;

          morphed[i] = {
            x, y,
            w: baseW * morphRibbonBoost,
            u: pA.u,
            r1: pA.r1,
            r2: pA.r2,
            grain: pA.grain,
            m,
            arcEnv
          };
        }

        /* Recompute smooth normals along the morphed centerline */
        for (let i = 0; i <= endIdx; i++) {
          const prev = morphed[Math.max(0, i - 2)];
          const next = morphed[Math.min(endIdx, i + 2)];
          const tx = next.x - prev.x, ty = next.y - prev.y;
          const len = Math.hypot(tx, ty) || 1;
          morphed[i].nx = -ty / len;
          morphed[i].ny = tx / len;
        }

        /* 1) Primary rough-edged calligraphic stroke with living thick-thin pulsation */
        ctx.save();
        ctx.fillStyle = grad;
        ctx.beginPath();
        for (let i = 0; i <= endIdx; i++) {
          const p = morphed[i];
          const dHead = endIdx - i;
          const headTaper = (prog < 0.992 && dHead < 9) ? (dHead === 0 ? 0.85 : 1 + 0.34 * Math.sin(((9 - dHead) / 9) * Math.PI)) : 1;
          const wave = 0.5 + 0.5 * Math.sin(p.u * 7.2 + sIdx * 0.95 - wavePhase);
          const pulse = (1 - life) * 1.0 + life * (0.50 + wave * 1.08);
          const boilShift = (prng(stA.seedBase + i * 3.1 + boilFrame * 17.3) - 0.5) * (0.72 + life * 0.55);
          const hw = Math.max(0.24, p.w * 0.5 * pulse * headTaper) + (p.r1 * 0.78 + boilShift * 0.62) * 0.62;
          const lx = p.x + p.nx * hw, ly = p.y + p.ny * hw;
          if (i === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        for (let i = endIdx; i >= 0; i--) {
          const p = morphed[i];
          const dHead = endIdx - i;
          const headTaper = (prog < 0.992 && dHead < 9) ? (dHead === 0 ? 0.85 : 1 + 0.34 * Math.sin(((9 - dHead) / 9) * Math.PI)) : 1;
          const wave = 0.5 + 0.5 * Math.sin(p.u * 7.2 + sIdx * 0.95 - wavePhase);
          const pulse = (1 - life) * 1.0 + life * (0.50 + wave * 1.08);
          const boilShift = (prng(stA.seedBase + i * 4.7 + boilFrame * 23.1) - 0.5) * (0.72 + life * 0.55);
          const hw = Math.max(0.24, p.w * 0.5 * pulse * headTaper) + (p.r2 * 0.78 + boilShift * 0.62) * 0.62;
          ctx.lineTo(p.x - p.nx * hw, p.y - p.ny * hw);
        }
        ctx.closePath();
        ctx.fill();

        /* 2) Dry-brush fibrous secondary scratch & rough paper grain */
        ctx.strokeStyle = 'rgba(196, 90, 54, 0.36)';
        ctx.lineWidth = 0.9;
        ctx.lineCap = 'round';
        for (let i = 3; i < endIdx - 2; i += 4) {
          const p = morphed[i];
          if (p.grain < 0.34) continue;
          const p2 = morphed[Math.min(endIdx, i + 2)];
          const wave = 0.5 + 0.5 * Math.sin(p.u * 7.2 + sIdx * 0.95 - wavePhase);
          const pulse = (1 - life) * 1.0 + life * (0.50 + wave * 1.08);
          const scratchOff = (p.r2 > 0 ? 1 : -1) * (p.w * 0.46 * pulse + 0.65);
          ctx.beginPath();
          ctx.moveTo(p.x + p.nx * scratchOff, p.y + p.ny * scratchOff);
          ctx.lineTo(p2.x + p2.nx * scratchOff, p2.y + p2.ny * scratchOff);
          ctx.stroke();
        }

        /* 3) Paper-tooth flecks + mid-morph stardust particles shedding off flying curves */
        for (let i = 4; i < endIdx; i += 5) {
          const p = morphed[i];
          if (p.arcEnv > 0.18 && p.grain > 0.56) {
            const drift = (prng(stA.seedBase + i * 11 + boilFrame * 2) - 0.5) * 18 * p.arcEnv;
            const driftY = -10 * p.arcEnv + (prng(stA.seedBase + i * 13 + boilFrame * 3) - 0.5) * 14 * p.arcEnv;
            drawFourPointSpark(ctx, p.x + drift, p.y + driftY, (2.2 + p.grain * 2.4) * p.arcEnv, 0.78 * p.arcEnv);
          } else if (p.w >= 1.65 && p.grain >= 0.44) {
            ctx.fillStyle = 'rgba(217, 119, 87, 0.32)';
            const jx = (prng(stA.seedBase + i * 7 + boilFrame * 3) - 0.5) * 4.4;
            const jy = (prng(stA.seedBase + i * 9 + boilFrame * 5) - 0.5) * 4.4;
            ctx.fillRect(p.x + jx, p.y + jy, 1.25, 1.25);
          }
        }

        /* 4) Subtle warm light-glint ripple across GPAway as it settles */
        if (glintT > 0.01 && glintT < 0.99 && !reduceMotion.matches) {
          for (let i = 2; i < endIdx; i += 3) {
            const p = morphed[i];
            const gd = Math.abs(p.x - glintX);
            if (gd < 30) {
              const ga = (1 - gd / 30) * 0.42 * Math.sin(Math.PI * glintT);
              ctx.fillStyle = 'rgba(255, 244, 232, ' + ga.toFixed(3) + ')';
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.w * 0.55 + 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();

        /* Collect ALL active simultaneous nib tips (multi-nib orchestra!) */
        if (prog > 0.02 && prog < 0.985) {
          activeTips.push({ x: morphed[endIdx].x, y: morphed[endIdx].y, sIdx });
        }
      }

      /* Flower stamen golden-terracotta dots (fade out gracefully as morph begins) */
      const botAlpha = Math.max(0, 1 - morphGlobal * 2.4);
      if (botAlpha > 0.01 && (elapsedMs > 900 || reduceMotion.matches)) {
        const sa = (reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 900) / 360)) * botAlpha;
        const stamens = [[133, 84], [140, 80], [146, 85], [139, 90]];
        ctx.save();
        ctx.fillStyle = 'rgba(194, 88, 52, ' + (sa * 0.85).toFixed(3) + ')';
        for (let k = 0; k < stamens.length; k++) {
          const sx = stamens[k][0] + Math.sin(tSec * 2.2 + k) * 1.4;
          const sy = stamens[k][1] + Math.cos(tSec * 2.5 + k) * 1.4;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.85, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      /* Expressive bird eye dot (fades cleanly as swallow morphs into 'a' & 'y') */
      if (botAlpha > 0.01 && (elapsedMs > 2350 || reduceMotion.matches)) {
        const ea = (reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 2350) / 260)) * botAlpha;
        const bLife = reduceMotion.matches ? 0 : Math.min(1, Math.max(0, elapsedMs - 2400) / 620);
        const eyeOff = liveBotanicalOffset(7, { x: 374, y: 58, u: 0.85 }, bLife);
        ctx.save();
        ctx.fillStyle = 'rgba(194, 88, 52, ' + ea.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(374 + eyeOff.dx, 58 + eyeOff.dy, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      /* No artificial halo dots — active ink head naturally swells slightly bolder along the stroke */

      /* Living Claude sun-starbursts orbiting softly through both acts (fade cleanly with loopAlpha!) */
      if (elapsedMs > 2100 || reduceMotion.matches) {
        const p1 = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 2100) / 620);
        const breathe = 0.82 + 0.28 * Math.sin(tSec * 2.8);
        const sx1 = 424 * (1 - morphGlobal) + 418 * morphGlobal + Math.cos(tSec * 1.2) * 2.4;
        const sy1 =  38 * (1 - morphGlobal) +  54 * morphGlobal + Math.sin(tSec * 1.7) * 3.5;
        drawHandSketchedSun(ctx, sx1, sy1, (15.5 - morphGlobal * 2.0) * p1 * breathe, 0.92 * p1 * loopAlpha, boilFrame, elapsedMs);
      }
      if (elapsedMs > 1250 || reduceMotion.matches) {
        const p2 = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 1250) / 580);
        const breathe2 = 0.78 + 0.30 * Math.sin(tSec * 3.1 + 1.5);
        const sx2 = 248 * (1 - morphGlobal) +  64 * morphGlobal + Math.sin(tSec * 1.4) * 2.8;
        const sy2 =  44 * (1 - morphGlobal) +  52 * morphGlobal + Math.cos(tSec * 2.0) * 3.8;
        drawHandSketchedSun(ctx, sx2, sy2, 8.2 * p2 * breathe2, 0.68 * p2 * loopAlpha, boilFrame + 3, -elapsedMs * 0.7);
      }
      ctx.restore();
    }
    function startCalligraphicDraw() {
      cancelAnimationFrame(sketchRaf);
      if (reduceMotion.matches) {
        renderCalligraphicFrame(5000);
        return;
      }
      const start = performance.now();
      let lastDraw = -Infinity;
      function tick(now) {
        if (authPage.hidden || authPage.dataset.mobileRoute || !sceneSketch.classList.contains('is-active')) return;
        const interval = window.innerWidth <= 760 ? 30 : 15;
        if (!document.hidden && now - lastDraw >= interval) {
          lastDraw = now;
          renderCalligraphicFrame(now - start);
        }
        sketchRaf = requestAnimationFrame(tick);
      }
      sketchRaf = requestAnimationFrame(tick);
    }

    function playAuthScene(name) {
      if (!sceneSketch || !scenePreview) return;
      clearTimeout(sceneTimer);
      cancelAnimationFrame(sketchRaf);
      const isMobileLanding = window.matchMedia('(max-width: 760px)').matches;
      const showSketch = isMobileLanding ? true : (name === 'sketch');
      const editorialEl = document.querySelector('.auth-editorial');
      if (editorialEl) editorialEl.classList.toggle('is-preview-mode', !showSketch);
      sceneSketch.classList.remove('is-active');
      scenePreview.classList.remove('is-active');
      if (authPage.hidden || authPage.dataset.mobileRoute) return;
      const target = showSketch ? sceneSketch : scenePreview;
      void target.offsetWidth;
      target.classList.add('is-active');
      if (showSketch) startCalligraphicDraw();
      if (reduceMotion.matches) return;
      const holdMs = showSketch ? 9800 : 4400;
      sceneTimer = setTimeout(() => {
        if (!authPage.hidden && !document.hidden) {
          playAuthScene(isMobileLanding ? 'sketch' : (showSketch ? 'preview' : 'sketch'));
        }
      }, holdMs);
    }

    function syncWelcomeSketch() {
      if (document.hidden || authPage.hidden || authPage.dataset.mobileRoute || document.querySelector('dialog[open]')) {
        clearTimeout(sceneTimer);
        cancelAnimationFrame(sketchRaf);
      } else {
        playAuthScene('sketch');
      }
    }
    const authObserver = new MutationObserver(syncWelcomeSketch);
    document.addEventListener('visibilitychange', syncWelcomeSketch);
    for (const dialog of document.querySelectorAll('dialog')) {
      authObserver.observe(dialog, {attributes: true, attributeFilter: ['open']});
    }
    syncMobileAuthRoute();
    authObserver.observe(authPage, { attributes: true, attributeFilter: ['hidden', 'data-mobile-route'] });
    if (!authPage.hidden && !authPage.dataset.mobileRoute) playAuthScene('sketch');

    /* ========================================================================
       Course Sync Receiver (Shared Plugin: US KeanWISE & China WKU Campus)
       ======================================================================== */
    const openKwBtn = document.getElementById('open-keanwise-sync');
    const openCnBtn = document.getElementById('open-china-sync');
    const kwExtBadge = document.getElementById('kw-ext-badge');
    const cnExtBadge = document.getElementById('cn-ext-badge');
    const kwDialog = document.getElementById('keanwise-dialog');
    const kwKicker = document.getElementById('kw-kicker');
    const kwSourceLabel = document.getElementById('kw-source-label');
    const kwGuideStep2 = document.getElementById('kw-guide-step2');
    const kwForm = document.getElementById('keanwise-form');
    const kwSource = document.getElementById('kw-source');
    const kwSummary = document.getElementById('kw-summary');
    const kwPreview = document.getElementById('kw-preview');
    const kwError = document.getElementById('kw-error');
    const kwSubmit = document.getElementById('kw-import-submit');

    let kwParsedMatches = [];
    let kwParsedCohort = null;
    let kwDialogMode = 'US';

    function parseSyncPluginText(raw) {
      const text = String(raw || '').trim();
      if (!text) return { valid: true, empty: true, mode: kwDialogMode, cohort: null, matched: [], skipped: [] };
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const header = lines[0];
      const isUS = header === '[GPAWAY-KEANWISE-SYNC]' || header === '[GPAWAY-US-SYNC]';
      const isCN = header === '[GPAWAY-CHINA-SYNC]';
      if (!isUS && !isCN) {
        return { valid: false, empty: false, mode: kwDialogMode, cohort: null, matched: [], skipped: [] };
      }

      let cohort = null;
      if (isCN) {
        const matched = [];
        const skipped = [];
        const usedIds = new Set();
        for (let i = 1; i < lines.length; i++) {
          const cm = lines[i].match(/^COHORT:\s*(20\d{2})$/i);
          if (cm) { cohort = parseInt(cm[1], 10); continue; }
          const parts = lines[i].split('|').map(s => s.trim());
          if (!parts[0]) continue;
          const grade = (parts[1] && parts[1] !== '-') ? parts[1] : '';
          const hit = window.__gpawayChinaLookup?.(parts[0], usedIds);
          if (hit) {
            usedIds.add(hit.id);
            matched.push({ ...hit, grade, term: '' });
          } else {
            skipped.push(parts[0]);
          }
        }
        return { valid: true, empty: false, mode: 'CHINA', cohort, matched, skipped };
      }

      let currentTerm = '';
      const rawItems = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        const cm = line.match(/^COHORT:\s*(20\d{2})$/i);
        if (cm) { cohort = parseInt(cm[1], 10); continue; }
        const tm = line.match(/^TERM:\s*(.+)$/i);
        if (tm) { currentTerm = tm[1].trim(); continue; }
        const parts = line.split('|').map(s => s.trim());
        if (!parts[0]) continue;
        const code = parts[0].toUpperCase().replace(/\s+/g, ' ');
        const grade = (parts[1] && parts[1] !== '-') ? parts[1].toUpperCase() : '';
        rawItems.push({ code, grade, term: currentTerm });
      }

      const matched = [];
      const skipped = [];
      const seenKey = new Set();
      for (const item of rawItems) {
        const hit = window.__gpawayCatalogLookup?.(item.code);
        const uniq = (item.term || '') + '|' + (hit ? (hit.system + ':' + hit.id) : item.code);
        if (hit && !seenKey.has(uniq)) {
          seenKey.add(uniq);
          matched.push({ ...item, ...hit });
        } else if (!hit) {
          skipped.push(item.code);
        }
      }
      return { valid: true, empty: false, mode: 'US', cohort, matched, skipped };
    }

    function renderKwPreview(rawText) {
      kwError.textContent = '';
      kwPreview.innerHTML = '';
      const { valid, empty, mode, cohort, matched, skipped } = parseSyncPluginText(rawText);
      kwParsedMatches = matched;
      kwParsedCohort = cohort;
      if (empty) {
        kwSummary.textContent = kwDialogMode === 'CHINA'
          ? '请先前往温州肯恩大学官网进入 My WKU → WKU Campus，通过同一插件复制中方同步文本后粘贴至此。'
          : '请粘贴由插件在 KeanWISE 页面生成的同步文本，系统将自动读取学期并同步课程编号与最终成绩。';
        kwSubmit.disabled = true;
        return;
      }
      if (!valid) {
        kwSummary.textContent = '';
        kwError.textContent = '格式不匹配：请粘贴由插件生成的同步文本（以 [GPAWAY-KEANWISE-SYNC] 或 [GPAWAY-CHINA-SYNC] 开头）。';
        kwSubmit.disabled = true;
        return;
      }
      if (!matched.length) {
        kwSummary.textContent = skipped.length
          ? ('检测到 ' + skipped.length + ' 门课程（' + skipped.slice(0, 4).join('、') + '），但均不在当前内置培养方案目录中。')
          : '同步文本中未包含可识别的课程。';
        kwSubmit.disabled = true;
        return;
      }
      const skipNote = skipped.length ? ('（另有 ' + skipped.length + ' 门目录外课程已跳过）') : '';
      const sysLabel = mode === 'CHINA' ? '中方' : '美方';
      kwSummary.textContent = '已自动识别 ' + matched.length + ' 门' + sysLabel + '课程' + skipNote + '：';
      for (let i = 0; i < matched.length; i++) {
        const c = matched[i];
        const row = document.createElement('div');
        row.className = 'kw-preview-row';
        const gradeTag = c.grade ? ('最终成绩 ' + c.grade) : '在修（暂无最终成绩）';
        const termTag = c.term ? (' · ' + c.term) : '';
        const titleTxt = c.system === 'China' ? c.name : (c.code + ' · ' + c.name);
        row.innerHTML = `<label><input type="checkbox" checked data-kw-idx="${i}"><span class="kw-preview-info"><b>${titleTxt}</b><small>${gradeTag}${termTag}</small></span></label>`;
        kwPreview.appendChild(row);
      }
      kwSubmit.disabled = false;
    }

    function openSyncDialog(mode) {
      kwDialogMode = mode === 'CHINA' ? 'CHINA' : 'US';
      if (kwDialogMode === 'CHINA') {
        if (kwKicker) kwKicker.textContent = '中方课程同步';
        if (kwSourceLabel) kwSourceLabel.textContent = '插件生成的中方同步文本（自动识别课程与最终成绩）';
        if (kwSource) kwSource.placeholder = '[GPAWAY-CHINA-SYNC]\n辨与思 | 优秀\n形势与政策 | -';
        if (kwGuideStep2) kwGuideStep2.innerHTML = '前往 <code>www.wku.edu.cn</code> 后，先进入 <strong>My WKU → WKU Campus</strong> 打开中方课表或成绩页面，再点击浏览器右上角同一插件图标。';
      } else {
        if (kwKicker) kwKicker.textContent = '美方课程同步';
        if (kwSourceLabel) kwSourceLabel.textContent = '插件生成的美方同步文本（自动识别学期、课程编号与最终成绩）';
        if (kwSource) kwSource.placeholder = '[GPAWAY-KEANWISE-SYNC]\nTERM: 2025 Fall\nENG 1300 | A\nMATH 2400 | A-';
        if (kwGuideStep2) kwGuideStep2.innerHTML = '前往 <code>www.kean.edu</code> 登录 KeanWISE 并进入课表或 Grades 页面，点击浏览器右上角同一插件图标。';
      }
      kwSource.value = '';
      renderKwPreview('');
      window.__gpawayOpenDialog?.(kwDialog);
      setTimeout(() => window.__gpawaySafeFocus?.(kwSource), 60);
    }

    openKwBtn?.addEventListener('click', () => openSyncDialog('US'));
    openCnBtn?.addEventListener('click', () => openSyncDialog('CHINA'));
    kwSource?.addEventListener('input', () => renderKwPreview(kwSource.value));
    kwPreview?.addEventListener('change', () => {
      kwSubmit.disabled = !kwPreview.querySelector('input:checked');
    });

    kwForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const selected = Array.from(kwPreview.querySelectorAll('input:checked'))
        .map(el => kwParsedMatches[Number(el.dataset.kwIdx)])
        .filter(Boolean);
      if (!selected.length) {
        kwError.textContent = '请至少勾选一门要同步的课程。';
        return;
      }
      const imported = window.__gpawaySyncKeanwise?.(selected, kwParsedCohort) || 0;
      if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(kwDialog);
      else kwDialog.close();
      const label = selected[0]?.system === 'China' ? '中方' : '美方';
      window.__gpawayAnnounce?.('已同步 ' + imported + ' 门' + label + '课程');
    });

    /* Browser-aware single-file plugin download (.crx for Chrome/Edge, .xpi for Firefox) */
    const PLUGIN_CRX_B64 = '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';
    const PLUGIN_XPI_B64 = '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';
    const pluginDlDialog = document.getElementById('plugin-download-dialog');
    const pluginDlForm = document.getElementById('plugin-download-form');
    const pluginDlConfirm = document.getElementById('plugin-dl-confirm');
    const browserTip = document.getElementById('browser-install-tip');
    const browserOptions = Array.from(document.querySelectorAll('.browser-option'));

    function detectCurrentBrowser() {
      const ua = navigator.userAgent || '';
      if (/Edg\//i.test(ua)) return 'edge';
      if (/Firefox\//i.test(ua)) return 'firefox';
      if (/Safari\//i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) return 'safari';
      return 'chrome';
    }

    const BROWSER_META = {
      chrome: {
        file: 'GPAway-课程同步插件-Chrome.crx',
        mime: 'application/x-chrome-extension',
        b64: PLUGIN_CRX_B64,
        btn: '下载 Chrome 插件 (.crx)',
        tip: '下载后在地址栏打开 chrome://extensions，开启右上角「开发者模式」，将 GPAway-课程同步插件-Chrome.crx 直接拖入页面即可安装。'
      },
      edge: {
        file: 'GPAway-课程同步插件-Edge.crx',
        mime: 'application/x-chrome-extension',
        b64: PLUGIN_CRX_B64,
        btn: '下载 Edge 插件 (.crx)',
        tip: '下载后在地址栏打开 edge://extensions，开启左侧「开发人员模式」，将 GPAway-课程同步插件-Edge.crx 直接拖入页面即可安装。'
      },
      firefox: {
        file: 'GPAway-课程同步插件-Firefox.xpi',
        mime: 'application/x-xpinstall',
        b64: PLUGIN_XPI_B64,
        btn: '下载 Firefox 插件 (.xpi)',
        tip: '下载后在地址栏打开 about:debugging#/runtime/this-firefox（或 about:addons），选择「临时载入附加组件」并选中 GPAway-课程同步插件-Firefox.xpi 即可使用。'
      },
      safari: {
        file: null,
        mime: null,
        b64: null,
        btn: '改下 Chrome / Edge 插件 (.crx)',
        tip: 'Safari 不支持直接导入本地单文件浏览器插件；建议在 Chrome 或 Edge 中打开 KeanWISE 并加载单文件 .crx 插件生成同步文本，再回到任意浏览器中的 GPAway 粘贴同步。'
      }
    };

    let selectedBrowser = detectCurrentBrowser();

    function selectBrowserOption(name) {
      selectedBrowser = BROWSER_META[name] ? name : 'chrome';
      const meta = BROWSER_META[selectedBrowser];
      browserOptions.forEach(btn => btn.classList.toggle('is-selected', btn.dataset.browser === selectedBrowser));
      browserTip.textContent = meta.tip;
      pluginDlConfirm.textContent = meta.btn;
    }

    function openPluginDownloadDialog() {
      const detected = detectCurrentBrowser();
      browserOptions.forEach(btn => {
        const tag = btn.querySelector('.browser-detect-tag');
        if (tag) tag.hidden = btn.dataset.browser !== detected;
      });
      selectBrowserOption(detected);
      window.__gpawayOpenDialog?.(pluginDlDialog);
    }

    browserOptions.forEach(btn => {
      btn.addEventListener('click', () => selectBrowserOption(btn.dataset.browser));
    });

    document.querySelectorAll('[data-download-plugin]').forEach(btn => {
      btn.addEventListener('click', openPluginDownloadDialog);
    });

    pluginDlForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const target = selectedBrowser === 'safari' ? BROWSER_META.chrome : BROWSER_META[selectedBrowser];
      try {
        const bin = atob(target.b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: target.mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = target.file;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        if (window.__gpawayCloseDialog) await window.__gpawayCloseDialog(pluginDlDialog);
        else pluginDlDialog.close();
        window.__gpawayAnnounce?.('已开始下载 ' + target.file);
      } catch {
        window.__gpawayAnnounce?.('插件包下载失败，请检查浏览器下载权限');
      }
    });

    /* Dedicated iOS 26 Mobile 3-Tab Liquid Glass Dock & Courses Segmented Controller */
    const mobileDock = document.getElementById('mobile-dock');
    const mobileDockTabs = Array.from(document.querySelectorAll('.mobile-dock-tab'));
    const mSysSeg = document.getElementById('m-system-seg');
    const mSysBtns = Array.from(document.querySelectorAll('[data-m-sys]'));
    const mUsWrap = document.getElementById('m-us-subpills-wrap');
    const mViewBtns = Array.from(document.querySelectorAll('[data-m-view]'));
    const mCoursesNav = document.getElementById('mobile-courses-nav');

    let lastMobileCourseSys = 'US';
    let lastMobileUsView = 'registered';

    function syncMobileNavState() {
      const homeVisible = !document.getElementById('home-page')?.hidden;
      const coursesVisible = !document.getElementById('courses-page')?.hidden;
      const settingsVisible = !document.getElementById('settings-page')?.hidden;
      const activeTab = coursesVisible ? 'courses' : (settingsVisible ? 'settings' : 'home');
      const idx = activeTab === 'courses' ? 1 : (activeTab === 'settings' ? 2 : 0);
      if (mobileDock) mobileDock.dataset.activeIdx = String(idx);
      mobileDockTabs.forEach(btn => {
        if (btn.dataset.mTab === activeTab) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });

      const activeCourseBtn = document.querySelector('#course-navigation button[aria-current="page"]');
      if (activeCourseBtn) {
        const sys = activeCourseBtn.dataset.system === 'China' ? 'China' : 'US';
        lastMobileCourseSys = sys;
        if (sys === 'US' && activeCourseBtn.dataset.usview) lastMobileUsView = activeCourseBtn.dataset.usview;
      }
      if (mSysSeg) mSysSeg.dataset.active = lastMobileCourseSys;
      mSysBtns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.mSys === lastMobileCourseSys)));
      if (mUsWrap) mUsWrap.classList.toggle('is-collapsed', lastMobileCourseSys !== 'US');
      mViewBtns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.mView === lastMobileUsView)));
    }

    function clickDesktopCourseTarget(sys, usView) {
      if (window.__gpawayNavigateCourses) {
        window.__gpawayNavigateCourses(sys, usView || 'registered');
      } else {
        const sel = sys === 'China'
          ? '#course-navigation button[data-system="China"]'
          : `#course-navigation button[data-usview="${usView || 'registered'}"]`;
        document.querySelector(sel)?.click();
      }
      setTimeout(syncMobileNavState, 20);
    }

    mobileDockTabs.forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.mTab;
        if (tab === 'home') {
          if (window.__gpawayNavigatePage) window.__gpawayNavigatePage('home');
          else document.querySelector('nav [data-page="home"]')?.click();
        } else if (tab === 'settings') {
          if (window.__gpawayNavigatePage) window.__gpawayNavigatePage('settings');
          else document.querySelector('nav [data-page="settings"]')?.click();
        } else if (tab === 'courses') {
          clickDesktopCourseTarget(lastMobileCourseSys, lastMobileUsView);
        }
        syncMobileNavState();
      });
    });

    mSysBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const sys = btn.dataset.mSys;
        lastMobileCourseSys = sys;
        clickDesktopCourseTarget(sys, lastMobileUsView);
      });
    });

    mViewBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.mView;
        lastMobileCourseSys = 'US';
        lastMobileUsView = view;
        clickDesktopCourseTarget('US', view);
      });
    });

    /* Keep mobile dock & segmented control in sync whenever desktop/app logic switches views */
    const navSyncObs = new MutationObserver(syncMobileNavState);
    ['home-page', 'courses-page', 'settings-page'].forEach(id => {
      const el = document.getElementById(id);
      if (el) navSyncObs.observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
    const courseNavEl = document.getElementById('course-navigation');
    if (courseNavEl) navSyncObs.observe(courseNavEl, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    syncMobileNavState();

    /* Centered Liquid Glass Modal: tap backdrop outside modal to dismiss cleanly on mobile */
    const mobileMQ = window.matchMedia('(max-width: 760px)');
    document.querySelectorAll('dialog').forEach(dlg => {
      if (dlg.id === 'onboarding-dialog') return;
      dlg.addEventListener('click', (e) => {
        if (!mobileMQ.matches || e.target !== dlg || !dlg.open) return;
        const rect = dlg.getBoundingClientRect();
        if (e.clientY < rect.top || e.clientY > rect.bottom || e.clientX < rect.left || e.clientX > rect.right) {
          if (window.__gpawayCloseDialog) window.__gpawayCloseDialog(dlg);
          else dlg.close();
        }
      });
    });

    /* Mobile Content Protection: Lock text selection, copy/paste, and long-press callout outside inputs */
    const isEditableTarget = (el) => {
      if (!el || el.nodeType !== 1) return false;
      return Boolean(el.closest('input, textarea, select, [contenteditable="true"]'));
    };
    ['copy', 'cut', 'selectstart', 'contextmenu'].forEach((evtName) => {
      document.addEventListener(evtName, (e) => {
        if (!mobileMQ.matches) return;
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
      }, { passive: false });
    });

    const coursesHeadRow = document.querySelector('.courses-head-row');
    const coursesPageNode = document.getElementById('courses-page');
    coursesHeadRow.querySelectorAll('.course-search').forEach(wrap => {
      const input = wrap.querySelector('input');
      const field = wrap.querySelector('.search-field');
      const openButton = wrap.querySelector('.m-search-open');
      function setExpanded(open, returnFocus = false) {
        wrap.classList.toggle('is-expanded', open);
        coursesHeadRow.classList.toggle('is-search-open', open);
        coursesPageNode.classList.toggle('is-mobile-searching', open);
        openButton.setAttribute('aria-expanded', String(open));
        openButton.inert = open;
        field.inert = mobileMQ.matches && !open;
        if (open) input.focus({ preventScroll: true });
        else {
          if (input.value) {
            input.value = '';
            input.dispatchEvent(new Event('input', {bubbles: true}));
          }
          if (returnFocus) openButton.focus({preventScroll: true});
        }
      }
      function syncSearchVisibility() {
        if (wrap.classList.contains('is-expanded') && (wrap.hidden || coursesPageNode.hidden || !mobileMQ.matches)) {
          setExpanded(false);
        } else {
          field.inert = mobileMQ.matches && !wrap.classList.contains('is-expanded');
        }
      }
      openButton.addEventListener('click', () => setExpanded(true));
      wrap.querySelector('.m-search-close').addEventListener('click', () => setExpanded(false, true));
      input.addEventListener('keydown', event => {
        if (event.key === 'Escape' && wrap.classList.contains('is-expanded')) {
          event.preventDefault();
          setExpanded(false, true);
        }
      });
      const visibility = new MutationObserver(syncSearchVisibility);
      for (const node of [wrap, coursesPageNode]) visibility.observe(node, {attributes: true, attributeFilter: ['hidden']});
      mobileMQ.addEventListener('change', syncSearchVisibility);
      syncSearchVisibility();
    });

    // iOS can pan and shrink the visual viewport without resizing the layout viewport.
    const viewport = window.visualViewport;
    if (viewport) {
      let viewportFrame = 0;
      function positionSheets() {
        viewportFrame = 0;
        if (!mobileMQ.matches) return;
        const style = document.documentElement.style;
        style.setProperty('--visual-top', viewport.offsetTop + 'px');
        style.setProperty('--visual-height', viewport.height + 'px');
        style.setProperty('--visual-bottom', (document.documentElement.clientHeight - viewport.offsetTop - viewport.height) + 'px');
      }
      function queuePosition() {
        if (mobileMQ.matches && !viewportFrame) viewportFrame = requestAnimationFrame(positionSheets);
      }
      viewport.addEventListener('resize', queuePosition);
      viewport.addEventListener('scroll', queuePosition);
      mobileMQ.addEventListener('change', queuePosition);
      positionSheets();
    }

    // Track the lens with transforms and reuse the dock bounds for the whole gesture.
    const dockLens = mobileDock.querySelector('.mobile-dock-indicator');
    let dockGesture = null;
    let dockFrame = 0;
    function drawDockLens() {
      dockFrame = 0;
      if (!dockGesture) return;
      const { position, dragged } = dockGesture;
      mobileDock.style.setProperty('--dock-light-x', `${position * 100}%`);
      if (dragged) {
        const offset = Math.max(0, Math.min(2, position * 3 - .5)) * 100;
        dockLens.style.transform = `translate3d(${offset}%, 0, 0) scale(1.04, .92)`;
      }
    }
    mobileDock.addEventListener('pointerdown', event => {
      if (mobileDock.hasAttribute('data-glisse-enhanced')) return;
      if (!mobileMQ.matches || reduceMotion.matches || !event.isPrimary || event.button !== 0) return;
      const rect = mobileDock.getBoundingClientRect();
      dockGesture = {
        pointerId: event.pointerId,
        startX: event.clientX,
        rect,
        position: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
        dragged: false
      };
      drawDockLens();
      mobileDock.classList.add('is-pressed');
    });
    mobileDock.addEventListener('pointermove', event => {
      if (dockGesture?.pointerId !== event.pointerId) return;
      const { rect, startX, dragged } = dockGesture;
      dockGesture.position = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      if (!dragged && Math.abs(event.clientX - startX) > 7) {
        dockGesture.dragged = true;
        mobileDock.classList.add('is-dragging');
        mobileDock.setPointerCapture(event.pointerId);
      }
      if (!dockFrame) dockFrame = requestAnimationFrame(drawDockLens);
    });
    function finishDockGesture(event) {
      if (dockGesture?.pointerId !== event.pointerId) return;
      const { dragged, position } = dockGesture;
      dockGesture = null;
      cancelAnimationFrame(dockFrame);
      dockFrame = 0;
      mobileDock.classList.remove('is-pressed', 'is-dragging');
      dockLens.style.transform = '';
      if (dragged && event.type === 'pointerup') {
        mobileDockTabs[Math.min(2, Math.floor(position * 3))].click();
      }
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
      mobileDock.addEventListener(type, event => {
        if (type === 'lostpointercapture' && event.target !== mobileDock) return;
        if (type !== 'pointerleave' || !dockGesture?.dragged) finishDockGesture(event);
      });
    }

    LGR.init();
  })();
