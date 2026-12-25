/* GPAway 原版双场景交替引擎：支持默认（花枝/燕子/太阳）与隐私门户（优雅流线守护盾/印章锁/羽翼钥匙）手绘变形 -> GPAway Logo + Liquid Glass 预览卡片 + 后台切回自动恢复 */
(function () {
  // 生成伪随机数。
  function prng(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // 计算四次缓动值。
  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  const PREVIEW_SCENE_HTML = `
    <div class="auth-scene auth-scene-preview" id="auth-scene-preview">
      <div class="pv-card pv-main">
        <div class="pv-head">
          <span class="pv-title">美方课程</span>
          <span class="pv-chip">大三 · 春季学期</span>
        </div>
        <div class="pv-stats">
          <div class="pv-stat"><small>累计绩点</small><b class="pv-gpa"></b></div>
          <div class="pv-stat"><small>已获学分</small><span class="pv-credit-val"><b class="pv-credits"></b><em></em></span></div>
          <div class="pv-ring-wrap">
            <svg class="pv-ring" viewBox="0 0 56 56">
              <circle class="pv-ring-track" cx="28" cy="28" r="22"/>
              <circle class="pv-ring-fill" cx="28" cy="28" r="22"/>
            </svg>
            <span class="pv-ring-label"></span>
          </div>
        </div>
      </div>

      <div class="pv-card pv-list">
        <div class="pv-row" style="--r:0">
          <div><b>商业及经济学微积分</b><small>MATH 2400 · 3 学分</small></div>
          <span class="pv-badges"><i class="pv-b1">计划中</i><i class="pv-b2">在修</i><i class="pv-b3">已修</i></span>
        </div>
        <div class="pv-row" style="--r:1">
          <div><b>会计学原理 I</b><small>ACCT 2200 · 3 学分</small></div>
          <span class="pv-badges"><i class="pv-b1">计划中</i><i class="pv-b2">在修</i><i class="pv-b3">已修</i></span>
        </div>
        <div class="pv-row" style="--r:2">
          <div><b>管理学原理</b><small>MGS 2030 · 3 学分</small></div>
          <span class="pv-badges"><i class="pv-b1">计划中</i><i class="pv-b2">在修</i><i class="pv-b3">已修</i></span>
        </div>
      </div>

      <div class="pv-toast"><span class="pv-check"></span>课程已完成，绩点已更新</div>
    </div>
  `;

  const PRIVACY_PREVIEW_SCENE_HTML = `
    <div class="auth-scene auth-scene-preview" id="auth-scene-preview">
      <div class="pv-card pv-main">
        <div class="pv-head">
          <span class="pv-title">个人数据守护</span>
          <span class="pv-chip">隐私门户 · 仅本人可见</span>
        </div>
        <div class="pv-stats">
          <div class="pv-stat"><small>存储隔离</small><b>私有加密</b></div>
          <div class="pv-stat"><small>下载时效</small><span class="pv-credit-val"><b>15</b><em>分钟</em></span></div>
        </div>
      </div>

      <div class="pv-card pv-list">
        <div class="pv-row" style="--r:0">
          <div><b>个人学业数据导出</b><small>结构化 JSON · 私有签名下载</small></div>
          <span class="pv-badges"><i class="pv-b1">待核验</i><i class="pv-b2">打包中</i><i class="pv-b3">可下载</i></span>
        </div>
        <div class="pv-row" style="--r:1">
          <div><b>账号与云端数据删除</b><small>邮箱验证码校验 · 不可撤销</small></div>
          <span class="pv-badges"><i class="pv-b1">验证中</i><i class="pv-b2">清理中</i><i class="pv-b3">已清除</i></span>
        </div>
        <div class="pv-row" style="--r:2">
          <div><b>会话与授权保护</b><small>关闭自动退出 · 零广告零训练</small></div>
          <span class="pv-badges"><i class="pv-b1">检测中</i><i class="pv-b2">加密中</i><i class="pv-b3">已保护</i></span>
        </div>
      </div>

      <div class="pv-toast"><span class="pv-check"></span>身份已核验，您的学业数据安全受保护</div>
    </div>
  `;

  // 开始当前流程。
  function start(authPageEl, options = {}) {
    const root = authPageEl || document;
    const theme = options.theme === 'privacy' ? 'privacy' : 'default';
    const sketchCanvas = root.querySelector('#auth-sketch-canvas');
    const sceneSketch = root.querySelector('#auth-scene-sketch');
    const scenePreview = root.querySelector('#auth-scene-preview');
    const editorialEl = root.querySelector('.auth-editorial');
    if (!sketchCanvas || !sceneSketch) return () => {};

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileAuthLayout = window.matchMedia('(max-width: 760px)');
    let sketchRaf = 0;
    let sceneTimer = 0;
    let stopped = false;
    let pausedByHide = false;

    // 采样笔画轨迹。
    function sampleStroke(segs, startMs, durMs, widthScale, seedBase) {
      const raw = [];
      for (let s = 0; s < segs.length; s++) {
        const [x0, y0, x1, y1, x2, y2, x3, y3] = segs[s];
        const approxLen = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
        const steps = Math.max(12, Math.ceil(approxLen * 0.9));
        for (let i = (s === 0 ? 0 : 1); i <= steps; i++) {
          const t = i / steps, mt = 1 - t;
          raw.push({
            x: mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
            y: mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3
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
          pts[i].w = (copy[i - 2] + copy[i - 1] * 2 + copy[i] * 3 + copy[i + 1] * 2 + copy[i + 2]) / 9;
        }
      }
      return { pts, startMs, durMs, seedBase };
    }

    const botanicalStrokes = [
      sampleStroke([[32, 164, 88, 152, 154, 134, 212, 114], [212, 114, 238, 105, 256, 98, 270, 94]], 0, 1250, 1.16, 11),
      sampleStroke([[134, 106, 112, 98, 96, 76, 106, 58], [106, 58, 118, 42, 136, 54, 138, 84], [138, 84, 138, 52, 156, 38, 170, 54], [170, 54, 180, 68, 166, 92, 146, 104]], 250, 1200, 1.04, 73),
      sampleStroke([[132, 106, 104, 114, 82, 104, 82, 86], [82, 86, 84, 70, 104, 76, 130, 96]], 380, 980, 0.96, 141),
      sampleStroke([[146, 102, 174, 104, 194, 90, 190, 72], [190, 72, 184, 58, 164, 68, 146, 92], [146, 92, 138, 82, 130, 86, 126, 96]], 520, 1050, 0.96, 209),
      sampleStroke([[84, 150, 68, 130, 70, 106, 86, 98], [86, 98, 102, 112, 100, 134, 88, 148]], 850, 880, 0.94, 277),
      sampleStroke([[168, 128, 186, 136, 204, 148, 212, 164], [212, 164, 190, 166, 170, 152, 164, 132]], 1050, 820, 0.92, 349),
      sampleStroke([[218, 118, 254, 128, 286, 114, 314, 96], [314, 96, 336, 82, 358, 80, 382, 86]], 1250, 960, 0.78, 419),
      sampleStroke([[284, 84, 300, 48, 322, 22, 348, 16], [348, 16, 350, 40, 340, 58, 328, 68], [328, 68, 350, 56, 372, 52, 398, 58]], 1550, 1020, 1.06, 503),
      sampleStroke([[332, 58, 348, 36, 364, 22, 380, 20], [380, 20, 376, 38, 366, 50, 354, 58]], 1850, 760, 0.88, 593),
      sampleStroke([[396, 58, 378, 66, 360, 76, 338, 84], [338, 84, 310, 94, 282, 98, 258, 104], [258, 104, 286, 92, 304, 86, 318, 84]], 1950, 880, 0.96, 683)
    ];

    const privacyStrokes = [
      sampleStroke([[34, 168, 118, 150, 232, 146, 336, 156], [336, 156, 372, 160, 398, 154, 418, 144]], 0, 1220, 1.08, 11),
      sampleStroke([[164, 26, 138, 42, 108, 52, 98, 62], [98, 62, 92, 104, 118, 142, 164, 160]], 220, 1180, 1.08, 73),
      sampleStroke([[164, 26, 190, 42, 220, 52, 230, 62], [230, 62, 236, 104, 210, 142, 164, 160]], 380, 1160, 1.08, 141),
      sampleStroke([[146, 92, 144, 64, 152, 50, 164, 50], [164, 50, 176, 50, 184, 64, 182, 92]], 660, 920, 0.98, 209),
      sampleStroke([[142, 92, 134, 114, 144, 132, 164, 134], [164, 134, 184, 132, 194, 114, 186, 92], [186, 92, 174, 88, 154, 88, 142, 92]], 880, 1040, 0.98, 277),
      sampleStroke([[164, 100, 171, 100, 171, 110, 164, 110], [164, 110, 157, 110, 157, 100, 164, 100], [164, 110, 164, 115, 164, 120, 164, 124]], 1160, 760, 0.88, 349),
      sampleStroke([[224, 114, 254, 126, 282, 108, 306, 88], [306, 88, 322, 76, 336, 74, 348, 78]], 1300, 940, 0.78, 419),
      sampleStroke([[334, 48, 314, 52, 304, 72, 316, 88], [316, 88, 330, 102, 352, 96, 358, 78], [358, 78, 362, 60, 348, 46, 334, 48]], 1520, 980, 1.02, 503),
      sampleStroke([[356, 74, 378, 66, 398, 56, 420, 44], [420, 44, 412, 54, 410, 62, 414, 70], [396, 58, 392, 66, 392, 72, 396, 78]], 1800, 920, 0.96, 593),
      sampleStroke([[86, 102, 76, 62, 102, 24, 146, 16], [184, 16, 226, 24, 252, 58, 244, 96]], 1940, 920, 0.80, 683)
    ];

    const sketchStrokes = theme === 'privacy' ? privacyStrokes : botanicalStrokes;

    const logoStrokes = [
      sampleStroke([[86, 158, 162, 143, 258, 141, 354, 152], [354, 152, 372, 154, 388, 157, 402, 161]], 0, 1, 1.18, 11),
      sampleStroke([[133, 74, 126, 60, 106, 58, 92, 70], [92, 70, 76, 84, 72, 114, 84, 129], [84, 129, 96, 141, 118, 138, 127, 124], [127, 124, 130, 114, 131, 105, 132, 99], [132, 99, 123, 99, 115, 99, 107, 99]], 0, 1, 1.32, 73),
      sampleStroke([[144, 136, 149, 112, 155, 86, 161, 62]], 0, 1, 1.34, 141),
      sampleStroke([[161, 62, 184, 60, 196, 70, 192, 84], [192, 84, 188, 98, 171, 102, 152, 102]], 0, 1, 1.24, 209),
      sampleStroke([[191, 136, 203, 108, 215, 82, 227, 62], [227, 62, 232, 86, 237, 112, 242, 136]], 0, 1, 1.30, 277),
      sampleStroke([[203, 112, 215, 111, 227, 111, 237, 111]], 0, 1, 1.12, 349),
      sampleStroke([[255, 88, 258, 106, 261, 124, 265, 135], [265, 135, 272, 118, 279, 101, 286, 90], [286, 90, 289, 108, 292, 124, 296, 135], [296, 135, 304, 118, 312, 101, 320, 88]], 0, 1, 1.22, 419),
      sampleStroke([[356, 96, 349, 85, 332, 86, 324, 98], [324, 98, 316, 112, 319, 131, 332, 136], [332, 136, 344, 139, 353, 126, 356, 112], [356, 112, 358, 100, 359, 92, 360, 88], [360, 88, 356, 106, 353, 124, 354, 136]], 0, 1, 1.20, 503),
      sampleStroke([[371, 88, 374, 105, 377, 121, 381, 132], [381, 132, 389, 118, 397, 102, 405, 88]], 0, 1, 1.18, 593),
      sampleStroke([[405, 88, 394, 114, 382, 140, 370, 155], [370, 155, 363, 163, 356, 165, 350, 162]], 0, 1, 1.18, 683)
    ];

    const MORPH_START_MS = 4350;
    const MORPH_DUR_MS = 1850;

    // 绘制手绘太阳。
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
        ctx.quadraticCurveTo(len * 0.52, baseW * 0.36, 2.8, baseW * 0.55);
        ctx.closePath();
        ctx.fillStyle = '#D97757';
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 绘制四角星。
    function drawFourPointSpark(ctx, x, y, r, alpha) {
      if (alpha <= 0.02 || r <= 0.4) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#E68A62';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.22, -r * 0.22, r, 0);
      ctx.quadraticCurveTo(r * 0.22, r * 0.22, 0, r);
      ctx.quadraticCurveTo(-r * 0.22, r * 0.22, -r, 0);
      ctx.quadraticCurveTo(-r * 0.22, -r * 0.22, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 绘制书写动画帧。
    function renderCalligraphicFrame(elapsedMs) {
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

      const loopFadeOut = reduceMotion.matches ? 0 : Math.max(0, Math.min(1, (elapsedMs - 8900) / 850));
      const loopAlpha = 1 - (loopFadeOut < 0.5 ? 2 * loopFadeOut * loopFadeOut : 1 - Math.pow(-2 * loopFadeOut + 2, 2) / 2);
      if (loopAlpha <= 0.005) return;
      ctx.save();
      ctx.globalAlpha = loopAlpha;

      const boilFrame = reduceMotion.matches ? 0 : Math.floor(elapsedMs / 150);
      const tSec = reduceMotion.matches ? 0 : elapsedMs * 0.001;
      const wavePhase = tSec * 3.1;
      const morphGlobal = reduceMotion.matches ? 1 : Math.max(0, Math.min(1, (elapsedMs - MORPH_START_MS) / MORPH_DUR_MS));
      const glintT = Math.max(0, Math.min(1, (elapsedMs - (MORPH_START_MS + MORPH_DUR_MS - 180)) / 920));
      const glintX = 50 + glintT * 380;

      const grad = ctx.createLinearGradient(20, 172, 445, 18);
      grad.addColorStop(0, '#C25A38');
      grad.addColorStop(0.45, '#D97757');
      grad.addColorStop(0.78, '#E48964');
      grad.addColorStop(1, '#CB623F');

      // 计算手绘偏移。
      function liveSketchOffset(sIdx, p, life) {
        if (reduceMotion.matches || life <= 0) return { dx: 0, dy: 0 };
        if (theme === 'privacy') {
          if (sIdx === 7 || sIdx === 8) {
            return {
              dx: Math.sin(tSec * 1.55) * 4.5 * life,
              dy: Math.cos(tSec * 2.1 + p.u * 1.6) * 5.2 * life
            };
          }
          if (sIdx === 6) {
            return {
              dx: Math.sin(tSec * 1.9 + p.u * 2.6) * 3.6 * life,
              dy: Math.sin(p.u * 6.0 - tSec * 3.3) * 4.8 * life
            };
          }
          if (sIdx === 9) {
            const breathe = Math.sin(tSec * 1.9) * 3.4;
            const ang = Math.atan2(p.y - 86, p.x - 164);
            return { dx: Math.cos(ang) * breathe * life, dy: Math.sin(ang) * breathe * life };
          }
          if (sIdx >= 1 && sIdx <= 5) {
            return {
              dx: Math.sin(tSec * 1.4 + sIdx * 0.35) * 1.8 * life,
              dy: Math.sin(tSec * 1.85) * 3.4 * life
            };
          }
          return {
            dx: Math.sin(tSec * 1.35 + p.u * 2.4) * 2.4 * life,
            dy: Math.cos(tSec * 1.65 + p.u * 3.0) * 3.2 * life
          };
        }

        if (sIdx >= 7) {
          const glideX = Math.sin(tSec * 1.45) * 5.8;
          const glideY = Math.sin(tSec * 2.25) * 6.8;
          const wingArea = Math.max(0, (78 - p.y) / 60);
          const wingFlap = -Math.sin(tSec * 3.8) * 6.4 * wingArea * wingArea;
          return { dx: (glideX + Math.cos(tSec * 2.1 + p.u * 3) * 1.6) * life, dy: (glideY + wingFlap) * life };
        }
        if (sIdx === 6) return { dx: Math.sin(tSec * 1.9 + p.u * 2.5) * 4.0 * life, dy: Math.sin(p.u * 6.2 - tSec * 3.4) * 5.2 * life };
        if (sIdx >= 1 && sIdx <= 3) {
          const bloom = Math.sin(tSec * 2.1 + sIdx * 0.9) * 3.4;
          const ang = Math.atan2(p.y - 84, p.x - 138);
          return { dx: Math.cos(ang) * bloom * life, dy: (Math.sin(ang) * bloom + Math.cos(tSec * 1.7 + p.u * 2) * 2.0) * life };
        }
        if (sIdx === 4 || sIdx === 5) {
          const ph = sIdx * 1.3;
          return { dx: Math.sin(tSec * 1.8 + ph) * 3.4 * life, dy: Math.cos(tSec * 2.2 + ph + p.u * 2.2) * 4.2 * life };
        }
        const reach = 0.22 + 0.78 * p.u;
        return { dx: Math.sin(tSec * 1.35 + p.u * 2.4) * 2.6 * reach * life, dy: Math.cos(tSec * 1.65 + p.u * 3.0) * 3.6 * reach * life };
      }

      // 计算标志偏移。
      function liveLogoOffset(sIdx, p, life) {
        if (reduceMotion.matches || life <= 0) return { dx: 0, dy: 0 };
        if (sIdx === 0) return { dx: Math.sin(tSec * 1.85 + p.u * 2.4) * 3.0 * life, dy: Math.sin(p.u * 5.6 - tSec * 3.1) * 4.2 * life };
        const ph = sIdx * 0.68;
        return { dx: Math.sin(tSec * 1.55 + ph + p.u * 1.8) * 2.2 * life, dy: Math.cos(tSec * 2.15 + ph + p.u * 2.4) * 3.6 * life };
      }

      for (let sIdx = 0; sIdx < sketchStrokes.length; sIdx++) {
        const stA = sketchStrokes[sIdx], stB = logoStrokes[sIdx];
        if (!reduceMotion.matches && elapsedMs < stA.startMs) continue;
        const rawT = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - stA.startMs) / stA.durMs);
        const prog = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const settleMs = Math.max(0, elapsedMs - (stA.startMs + stA.durMs * 0.68));
        const life = reduceMotion.matches ? 0 : Math.min(1, settleMs / 620);
        const ptsA = stA.pts, ptsB = stB.pts;
        const endIdx = Math.max(2, Math.min(ptsA.length - 1, Math.floor(prog * (ptsA.length - 1))));
        const morphed = new Array(endIdx + 1);
        const swirlDir = (sIdx % 2 === 0 ? 1 : -1);

        for (let i = 0; i <= endIdx; i++) {
          const pA = ptsA[i], pB = ptsB[i];
          const stagger = sIdx * 0.036 + pA.u * 0.14;
          const localRaw = Math.max(0, Math.min(1, (morphGlobal - stagger) / Math.max(0.25, 1 - 0.46)));
          const m = easeInOutQuart(localRaw);
          const oA = m < 1 ? liveSketchOffset(sIdx, pA, life) : { dx: 0, dy: 0 };
          const oB = m > 0 ? liveLogoOffset(sIdx, pB, life) : { dx: 0, dy: 0 };
          const ax = pA.x + oA.dx, ay = pA.y + oA.dy;
          const bx = pB.x + oB.dx, by = pB.y + oB.dy;
          const ddx = bx - ax, ddy = by - ay;
          const dist = Math.hypot(ddx, ddy) || 1;
          const perpX = -ddy / dist, perpY = ddx / dist;
          const arcEnv = Math.sin(Math.PI * m);
          const swirlAmp = Math.min(54, dist * 0.34 + 14) * swirlDir * Math.sin(pA.u * Math.PI * 0.85 + 0.15);
          morphed[i] = {
            x: ax + ddx * m + perpX * arcEnv * swirlAmp,
            y: ay + ddy * m + perpY * arcEnv * swirlAmp,
            w: (pA.w * (1 - m) + pB.w * m) * (1 + arcEnv * 0.24),
            u: pA.u, r1: pA.r1, r2: pA.r2, grain: pA.grain, m, arcEnv
          };
        }

        for (let i = 0; i <= endIdx; i++) {
          const prev = morphed[Math.max(0, i - 2)];
          const next = morphed[Math.min(endIdx, i + 2)];
          const tx = next.x - prev.x, ty = next.y - prev.y;
          const len = Math.hypot(tx, ty) || 1;
          morphed[i].nx = -ty / len;
          morphed[i].ny = tx / len;
        }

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
          if (i === 0) ctx.moveTo(p.x + p.nx * hw, p.y + p.ny * hw);
          else ctx.lineTo(p.x + p.nx * hw, p.y + p.ny * hw);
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
      }

      const botAlpha = Math.max(0, 1 - morphGlobal * 2.4);
      if (theme === 'privacy') {
        if (botAlpha > 0.01 && (elapsedMs > 1600 || reduceMotion.matches)) {
          const da = (reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 1600) / 360)) * botAlpha;
          drawFourPointSpark(ctx, 268 + Math.sin(tSec * 2.1) * 2.4, 96 + Math.cos(tSec * 2.3) * 2.8, 3.8, da * 0.9);
          drawFourPointSpark(ctx, 114 + Math.cos(tSec * 1.9) * 2.0, 34 + Math.sin(tSec * 2.2) * 2.2, 2.8, da * 0.78);
        }
      } else {
        if (botAlpha > 0.01 && (elapsedMs > 900 || reduceMotion.matches)) {
          const sa = (reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 900) / 360)) * botAlpha;
          const stamens = [[133, 84], [140, 80], [146, 85], [139, 90]];
          ctx.save();
          ctx.fillStyle = 'rgba(194, 88, 52, ' + (sa * 0.85).toFixed(3) + ')';
          for (let k = 0; k < stamens.length; k++) {
            ctx.beginPath();
            ctx.arc(stamens[k][0] + Math.sin(tSec * 2.2 + k) * 1.4, stamens[k][1] + Math.cos(tSec * 2.5 + k) * 1.4, 1.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (botAlpha > 0.01 && (elapsedMs > 2350 || reduceMotion.matches)) {
          const ea = (reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 2350) / 260)) * botAlpha;
          const bLife = reduceMotion.matches ? 0 : Math.min(1, Math.max(0, elapsedMs - 2400) / 620);
          const eyeOff = liveSketchOffset(7, { x: 374, y: 58, u: 0.85 }, bLife);
          ctx.save();
          ctx.fillStyle = 'rgba(194, 88, 52, ' + ea.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(374 + eyeOff.dx, 58 + eyeOff.dy, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (elapsedMs > 2100 || reduceMotion.matches) {
        const p1 = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 2100) / 620);
        const breathe = 0.82 + 0.28 * Math.sin(tSec * 2.8);
        const sx1 = 424 * (1 - morphGlobal) + 418 * morphGlobal + Math.cos(tSec * 1.2) * 2.4;
        const sy1 = 38 * (1 - morphGlobal) + 54 * morphGlobal + Math.sin(tSec * 1.7) * 3.5;
        drawHandSketchedSun(ctx, sx1, sy1, (15.5 - morphGlobal * 2.0) * p1 * breathe, 0.92 * p1 * loopAlpha, boilFrame, elapsedMs);
      }
      if (elapsedMs > 1250 || reduceMotion.matches) {
        const p2 = reduceMotion.matches ? 1 : Math.min(1, (elapsedMs - 1250) / 580);
        const breathe2 = 0.78 + 0.30 * Math.sin(tSec * 3.1 + 1.5);
        const sx2 = (theme === 'privacy' ? 68 : 248) * (1 - morphGlobal) + 64 * morphGlobal + Math.sin(tSec * 1.4) * 2.8;
        const sy2 = (theme === 'privacy' ? 40 : 44) * (1 - morphGlobal) + 52 * morphGlobal + Math.cos(tSec * 2.0) * 3.8;
        drawHandSketchedSun(ctx, sx2, sy2, 8.2 * p2 * breathe2, 0.68 * p2 * loopAlpha, boilFrame + 3, -elapsedMs * 0.7);
      }
      ctx.restore();
    }

    // 启动书写动画。
    function startCalligraphicDraw() {
      cancelAnimationFrame(sketchRaf);
      if (reduceMotion.matches) {
        renderCalligraphicFrame(5000);
        return;
      }
      const startTs = performance.now();
      let lastDraw = -Infinity;
      // 推进动画帧。
      function tick(now) {
        if (stopped || (authPageEl && authPageEl.hidden) || !sceneSketch.classList.contains('is-active')) {
          sketchRaf = 0;
          return;
        }
        const interval = window.innerWidth <= 760 ? 30 : 15;
        if (!document.hidden && now - lastDraw >= interval) {
          lastDraw = now;
          renderCalligraphicFrame(now - startTs);
        }
        sketchRaf = requestAnimationFrame(tick);
      }
      sketchRaf = requestAnimationFrame(tick);
    }

    // 播放场景。
    function playScene(name) {
      if (stopped) return;
      clearTimeout(sceneTimer);
      sceneTimer = 0;
      cancelAnimationFrame(sketchRaf);
      sketchRaf = 0;
      pausedByHide = false;
      const isMobile = window.matchMedia('(max-width: 760px)').matches;
      const showSketch = (!scenePreview || isMobile) ? true : (name === 'sketch');
      if (editorialEl) editorialEl.classList.toggle('is-preview-mode', !showSketch);
      const target = showSketch ? sceneSketch : scenePreview;
      if (!target) return;
      if (showSketch) {
        if (scenePreview) scenePreview.classList.remove('is-active');
        if (!sceneSketch.classList.contains('is-active')) {
          sceneSketch.classList.add('is-active');
        }
        startCalligraphicDraw();
      } else {
        sceneSketch.classList.remove('is-active');
        scenePreview.classList.remove('is-active');
        void scenePreview.offsetWidth;
        scenePreview.classList.add('is-active');
      }
      if (reduceMotion.matches) return;
      const holdMs = showSketch ? 9800 : 4400;
      sceneTimer = setTimeout(() => {
        sceneTimer = 0;
        if (stopped) return;
        if (!document.hidden && !(authPageEl && authPageEl.hidden)) {
          playScene((!scenePreview || isMobile) ? 'sketch' : (showSketch ? 'preview' : 'sketch'));
        }
      }, holdMs);
    }

    /* 仅在标签页真正隐藏后再切回时恢复，避免 Chrome 窗口 focus 事件反复重启导致画面闪烁 */
    function handleVisibilityChange() {
      if (stopped) return;
      if (document.hidden) {
        pausedByHide = true;
        clearTimeout(sceneTimer);
        sceneTimer = 0;
        cancelAnimationFrame(sketchRaf);
        sketchRaf = 0;
      } else if (pausedByHide && !(authPageEl && authPageEl.hidden)) {
        pausedByHide = false;
        playScene('sketch');
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    playScene('sketch');
    // 停止当前流程。
    return function stop() {
      stopped = true;
      cancelAnimationFrame(sketchRaf);
      sketchRaf = 0;
      clearTimeout(sceneTimer);
      sceneTimer = 0;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }

  window.GPAwayAuthSketch = { start, PREVIEW_SCENE_HTML, PRIVACY_PREVIEW_SCENE_HTML };
})();
