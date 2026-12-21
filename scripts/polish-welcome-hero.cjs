const fs = require('node:fs');

function replaceOnce(src, target, replacement, label) {
  const parts = src.split(target);
  if (parts.length !== 2) {
    throw new Error(`polish-welcome-hero: expected 1 match for "${label}", got ${parts.length - 1}`);
  }
  return parts[0] + replacement + parts[1];
}

function polishWelcomeHero() {
  const file = 'welcome.html';
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (html.includes('class="hero-copy"')) {
    return;
  }

  // 1. <noscript> safeguard includes hero copy (grade-lettering.svg handles its own animation)
  html = replaceOnce(
    html,
    '<noscript><style>.shell-scene video,.shell-scene img{opacity:1!important;transform:none!important}</style></noscript>',
    '<noscript><style>.shell-scene video,.hero-copy > *{opacity:1!important;transform:none!important}</style></noscript>',
    'noscript safeguard'
  );

  // 2. Balanced 3-column symmetric header & full-viewport minimal hero CSS
  const oldHeaderCss = `/* ===== Preserved Header & Shell Hero ===== */
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:22px}
header{height:72px;padding:0 6%;background:#000;color:#fff}
header .logo{filter:brightness(0) invert(1)}
.logo{width:124px;height:auto;display:block}
nav{font-size:14px;gap:32px}
.shell{overflow:hidden;background:#000}
.shell-scene{position:relative;aspect-ratio:1600/654}
.shell-scene video,.shell-scene img{position:absolute;inset:0;width:100%;height:100%;display:block}
.shell-scene img{pointer-events:none}
@media(max-width:760px),(max-width:780px) and (pointer:coarse){.shell-scene{width:145%;margin-left:-22.5%}}`;

  const newHeaderCss = `/* ===== Symmetric Grid Header & Full-Viewport Minimal Hero ===== */
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:22px}
header.site-header{
  position:absolute;inset:0 0 auto 0;z-index:12;
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;
  height:78px;padding:0 5.5%;
  background:linear-gradient(180deg,rgba(0,0,0,.62) 0%,rgba(0,0,0,0) 100%);
  color:#fff;
}
header .logo{filter:brightness(0) invert(1)}
.logo{width:120px;height:auto;display:block}
.header-brand{justify-self:start;display:inline-flex;align-items:center;flex:none}
nav{font-size:14px;gap:32px}
.header-nav{
  justify-self:center;height:40px;padding:0 5px;box-sizing:border-box;
  display:inline-flex;align-items:center;gap:2px;border-radius:999px;
  background:rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.14);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14);
}
.header-nav a{
  height:30px;padding:0 14px;box-sizing:border-box;
  display:inline-flex;align-items:center;border-radius:999px;
  font-size:13.5px;line-height:1;
  color:rgba(255,255,255,.78);white-space:nowrap;
  transition:background .22s ease,color .22s ease;
}
.header-nav a:hover{background:rgba(255,255,255,.12);color:#fff;opacity:1}
.header-actions{justify-self:end;display:inline-flex;align-items:center;gap:20px;flex:none}
.header-link{
  height:40px;display:inline-flex;align-items:center;
  font-size:13.5px;line-height:1;color:rgba(255,255,255,.76);white-space:nowrap;
}
.header-link:hover{color:#fff;opacity:1}
header.site-header .pill{
  height:40px;padding:0 22px;box-sizing:border-box;
  font-size:13.5px;line-height:1;font-weight:500;white-space:nowrap;
}

.shell{
  position:relative;
  min-height:var(--desktop-height,100dvh);
  display:flex;flex-direction:column;justify-content:flex-end;
  overflow:hidden;background:#000;color:#fff;
}
.hero-sketch{display:none}
.hero-copy{
  position:relative;z-index:3;
  width:min(88%,760px);
  margin:auto auto clamp(-156px,-10.8vw,-88px);
  padding:clamp(128px,14.5vh,172px) 0 0;
  text-align:center;
}
.hero-headline{
  display:flex;flex-direction:column;align-items:center;gap:16px;
  font-family:var(--font-serif);font-weight:400;
  margin:0 auto;max-width:none;text-wrap:balance;
}
.hero-headline > span:first-child{
  font-size:clamp(34px,3.6vw,52px);
  line-height:1.2;color:#fff;letter-spacing:.02em;
}
.hero-headline-sub{
  font-size:clamp(21px,2.1vw,30px);
  line-height:1.25;color:var(--gold);
  letter-spacing:.1em;opacity:.92;
}
.hero-actions{
  margin-top:34px;
  display:inline-flex;align-items:center;justify-content:center;
  gap:14px;flex-wrap:wrap;
}
.hero-cta-primary,
.hero-cta-secondary{
  display:inline-flex;align-items:center;justify-content:center;
  box-sizing:border-box;
  height:44px;min-width:132px;padding:0 28px;
  border-radius:999px;font-size:15px;line-height:1;
  font-family:var(--font-serif);
  border:1px solid transparent;
  white-space:nowrap;
}
.hero-cta-primary{
  background:#fff;border-color:#fff;color:#141414;font-weight:600;box-shadow:none;
}
.hero-cta-primary:hover{opacity:.9;transform:translateY(-1px)}
.hero-cta-secondary{
  background:rgba(255,255,255,.07);
  border-color:rgba(255,255,255,.24);
  color:rgba(255,255,255,.92);
  font-weight:400;
}
.hero-cta-secondary:hover{
  background:rgba(255,255,255,.14);
  border-color:rgba(255,255,255,.38);
  opacity:1;
}
.hero-note{
  margin:18px auto 0;max-width:none;
  font-size:12px;line-height:1.5;
  color:rgba(255,255,255,.44);letter-spacing:.04em;
}
.shell-scene{position:relative;z-index:2;width:100%;max-width:none;margin:0;aspect-ratio:1600/654}
.shell-scene::after{
  content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
  background:linear-gradient(180deg,#000 0%,rgba(0,0,0,0) 18%);
}
.shell-scene video,.shell-scene img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;object-position:center bottom}
.shell-scene img{pointer-events:none;z-index:2;object-fit:contain;object-position:center bottom}
section.wrap,section.dark{contain:layout style}
@media(max-width:1024px){
  header.site-header{display:flex;justify-content:space-between}
  .header-nav{display:none}
}
@media(max-width:760px),(max-width:780px) and (pointer:coarse){
  header.site-header{height:64px;padding:0 5.5%}
  .header-link{display:none}
  header.site-header .pill{height:36px;padding:0 18px;font-size:13px}
  .shell{min-height:min(100dvh,720px)}
  .hero-sketch{display:block;position:relative;flex:1 0 clamp(146px,45vw,210px);margin:18px 0 -8vw;z-index:3;pointer-events:none}
  .hero-sketch canvas{position:absolute;inset:0;margin:auto;width:min(82%,420px);height:100%;object-fit:contain}
  .hero-copy{width:100%;margin:0 auto;padding:clamp(90px,14svh,118px) 6% 0}
  .shell-scene{background:url(/assets/shell.webp) center bottom/cover no-repeat}
  .hero-headline{gap:12px}
  .hero-headline > span:first-child{font-size:clamp(20px,6.4vw,34px)}
  .hero-headline-sub{font-size:clamp(18px,4.8vw,24px)}
  .hero-actions{margin-top:26px}
  .hero-cta-primary,.hero-cta-secondary{height:42px;min-width:124px;padding:0 24px;font-size:14.5px}
  .hero-note{margin-top:16px;font-size:11.5px}
  .shell-scene{width:145%;margin-left:-22.5%;max-width:none}
}`;

  html = replaceOnce(html, oldHeaderCss, newHeaderCss, 'header and shell hero css');

  // 3. Remove backdrop-filter & permanent GPU layer from 10 static .lg cards (keep frosted dock .lg--clear)
  const oldLgCss = `.lg{
  --lg-px:50%;
  --lg-py:18%;
  position:relative;
  isolation:isolate;
  border-radius:var(--lg-radius,26px);
  background:linear-gradient(155deg,rgba(255,255,255,.78) 0%,rgba(255,255,255,.52) 55%,rgba(248,246,242,.62) 100%);
  -webkit-backdrop-filter:blur(18px) saturate(185%) brightness(1.03);
  backdrop-filter:blur(18px) saturate(185%) brightness(1.03);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.96),
    inset 0 -1px 0 rgba(25,26,26,.05),
    inset 0 0 20px rgba(255,255,255,.42),
    0 0 0 .5px rgba(25,26,26,.09),
    0 20px 48px -24px rgba(25,26,26,.14),
    0 4px 12px -4px rgba(25,26,26,.05);
  transform:translateZ(0);
}`;
  const newLgCss = `.lg{
  --lg-px:50%;
  --lg-py:18%;
  position:relative;
  isolation:isolate;
  border-radius:var(--lg-radius,26px);
  background:linear-gradient(155deg,rgba(255,255,255,.95) 0%,rgba(250,249,246,.9) 100%);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.96),
    inset 0 -1px 0 rgba(25,26,26,.05),
    0 0 0 .5px rgba(25,26,26,.09),
    0 18px 42px -24px rgba(25,26,26,.12),
    0 4px 12px -4px rgba(25,26,26,.04);
}`;
  html = replaceOnce(html, oldLgCss, newLgCss, 'static lg card optimization');

  const oldClearCss = `.lg--clear{
  background:rgba(255,255,255,.32);
  -webkit-backdrop-filter:blur(6px) saturate(195%) brightness(1.05);
  backdrop-filter:blur(6px) saturate(195%) brightness(1.05);`;
  const newClearCss = `.lg--clear{
  background:rgba(255,255,255,.68);
  -webkit-backdrop-filter:blur(14px) saturate(175%);
  backdrop-filter:blur(14px) saturate(175%);`;
  html = replaceOnce(html, oldClearCss, newClearCss, 'floating dock clear frosted css');

  const oldDarkLgCss = `.lg--dark{
  background:linear-gradient(155deg,rgba(36,37,40,.66) 0%,rgba(22,23,26,.54) 60%,rgba(28,27,25,.62) 100%);
  -webkit-backdrop-filter:blur(18px) saturate(180%) brightness(.98);
  backdrop-filter:blur(18px) saturate(180%) brightness(.98);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.22),
    inset 0 -1px 0 rgba(255,255,255,.06),
    inset 0 0 24px rgba(255,255,255,.035),
    0 0 0 .5px rgba(255,255,255,.14),
    0 26px 60px -24px rgba(0,0,0,.78),
    0 4px 16px -4px rgba(0,0,0,.45);
}`;
  const newDarkLgCss = `.lg--dark{
  background:linear-gradient(155deg,rgba(32,33,37,.94) 0%,rgba(22,23,26,.9) 100%);
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,.18),
    inset 0 -1px 0 rgba(255,255,255,.05),
    0 0 0 .5px rgba(255,255,255,.14),
    0 24px 52px -24px rgba(0,0,0,.72);
}`;
  html = replaceOnce(html, oldDarkLgCss, newDarkLgCss, 'static dark lg card optimization');

  // 4. Restore grade-lettering.svg native per-letter wave animation (only fade video + stagger hero copy)
  const revealAnchor = `  .shell-scene video{
    opacity:0;
    transition:opacity 1.15s var(--ease-keynote-in);
  }
  .shell-scene img{
    opacity:0;
    transform:translate3d(0,10px,0);
    transition:opacity .95s var(--ease-keynote-in) .16s,transform 1.05s var(--ease-keynote-in) .16s;
  }
  .shell-scene.is-ready video{opacity:1}
  .shell-scene.is-ready img{opacity:1;transform:translate3d(0,0,0)}`;
  const revealReplacement = `  .shell-scene video{
    opacity:0;
    transition:opacity 1.15s var(--ease-keynote-in);
  }
  .shell-scene.is-ready video{opacity:1}
  .hero-copy > *{
    opacity:0;transform:translate3d(0,14px,0);
    transition:opacity .82s var(--ease-keynote-in),transform .92s var(--ease-keynote-in);
  }
  .shell.is-ready .hero-copy > *{opacity:1;transform:translate3d(0,0,0)}
  .shell.is-ready .hero-copy > :nth-child(1){transition-delay:.05s}
  .shell.is-ready .hero-copy > :nth-child(2){transition-delay:.14s}
  .shell.is-ready .hero-copy > :nth-child(3){transition-delay:.22s}`;
  html = replaceOnce(html, revealAnchor, revealReplacement, 'hero reveal restoring svg lettering wave');

  // 5. Balanced header HTML (clean logo, mathematically centered pill nav, unified 40px right controls)
  const oldHeaderHtml = '<header><img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway"><a class="pill" href="/app">开始使用</a></header>';
  const newHeaderHtml = `<header class="site-header">
  <div class="header-brand">
    <img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway">
  </div>
  <nav class="header-nav" aria-label="主导航">
    <a href="#ai">GPAway AI</a>
    <a href="#courses">课程导览</a>
    <a href="#minor">辅修方案</a>
    <a href="#sync">课程同步</a>
    <a href="#calculator">成绩试算</a>
    <a href="#privacy">云端隐私</a>
  </nav>
  <div class="header-actions">
    <a class="header-link" href="https://privacy.gpaway.cn/">隐私中心</a>
    <a class="pill" href="/app">开始使用</a>
  </div>
</header>`;
  html = replaceOnce(html, oldHeaderHtml, newHeaderHtml, 'header html');

  // 6. Minimal Hero Copy with spacious headline, identical CTA buttons & subtle WKU rollout note
  const oldShellHtml = `<section class="shell" lang="en">
<div class="shell-scene">`;
  const newShellHtml = `<section class="shell" id="top">
<div class="hero-copy">
  <h2 class="hero-headline">
    <span>四年课程、绩点与申研规划</span>
    <span class="hero-headline-sub">一处清晰掌握</span>
  </h2>
  <div class="hero-actions">
    <a class="pill hero-cta-primary" href="/app">立即开始</a>
    <a class="hero-cta-secondary" href="#features">查看功能</a>
  </div>
  <p class="hero-note">现阶段仅面向温州肯恩大学推出，后续也将与更多院校见面</p>
</div>
<div class="hero-sketch" id="auth-scene-sketch" aria-hidden="true" data-src="/assets/auth-sketch.js">
  <canvas id="auth-sketch-canvas" width="468" height="210"></canvas>
</div>
<div class="shell-scene" lang="en">`;
  html = replaceOnce(html, oldShellHtml, newShellHtml, 'hero copy html');

  // 7. Trigger .shell.is-ready harmoniously with .shell-scene.is-ready
  const oldJs = `const shellScene=document.querySelector('.shell-scene');
const scene=shellScene.querySelector('video');
const lettering=shellScene.querySelector('img');
const still=matchMedia('(prefers-reduced-motion:reduce)');
function revealHero(){
 if(shellScene.classList.contains('is-ready'))return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>shellScene.classList.add('is-ready')));
}
if(still.matches){
 shellScene.classList.add('is-ready');
}`;
  const newJs = `const shellScene=document.querySelector('.shell-scene');
const shellEl=shellScene.closest('.shell');
const scene=shellScene.querySelector('video');
const lettering=shellScene.querySelector('img');
const still=matchMedia('(prefers-reduced-motion:reduce)');
function revealHero(){
 if(shellScene.classList.contains('is-ready'))return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  shellEl?.classList.add('is-ready');
  shellScene.classList.add('is-ready');
 }));
}
if(still.matches){
 shellEl?.classList.add('is-ready');
 shellScene.classList.add('is-ready');
}`;
  html = replaceOnce(html, oldJs, newJs, 'hero reveal js');

  // 8. Performance: bypass buildMaps()/toPng()/SVG feDisplacementMap pixel loops completely
  html = replaceOnce(
    html,
    'function attach(el){',
    'function attach(el){return;',
    'bypass lg canvas pixel loop'
  );

  // 9. Performance: disable continuous pointermove CSS var updates on cards
  html = replaceOnce(
    html,
    `targets.forEach(el=>{
  el.addEventListener('pointermove',e=>{
   const r=el.getBoundingClientRect();
   el.style.setProperty('--lg-px',(((e.clientX-r.left)/r.width)*100).toFixed(1)+'%');
   el.style.setProperty('--lg-py',(((e.clientY-r.top)/r.height)*100).toFixed(1)+'%');
  },{passive:true});
 });`,
    '/* pointermove sheen disabled for 60fps */',
    'disable lg pointermove updates'
  );

  // 10. Performance: coalesce scroll dock updates with rAF
  html = replaceOnce(
    html,
    "addEventListener('scroll',syncDock,{passive:true});",
    "let dockRaf=0;addEventListener('scroll',()=>{if(dockRaf)return;dockRaf=requestAnimationFrame(()=>{dockRaf=0;syncDock()});},{passive:true});",
    'syncDock scroll rAF throttle'
  );

  // 11. Performance: pause hero ambient video when scrolled off-screen
  html = replaceOnce(
    html,
    `function updateFilm(){
 if(still.matches){scene.removeAttribute('src');scene.load();return}
 scene.muted=true;
 scene.src='/assets/shell-ambient.mp4';
 scene.play().catch(()=>{});
}
updateFilm();
still.addEventListener('change',updateFilm);`,
    `let heroVisible=true;
const phone=matchMedia('(max-width:760px),(max-width:780px) and (pointer:coarse)');
const sketch=document.querySelector('.hero-sketch');
let requested=false, stopSketch;
function syncSketch(){
 if(!phone.matches || !heroVisible){
  stopSketch?.();
  stopSketch=null;
  return;
 }
 if(window.GPAwayAuthSketch){
  if(!stopSketch)stopSketch=window.GPAwayAuthSketch.start(shellEl);
 }else if(!requested){
  requested=true;
  const script=document.createElement('script');
  script.src=sketch.dataset.src;
  script.onload=syncSketch;
  document.head.append(script);
 }
}
function updateFilm(){
 syncSketch();
 if(phone.matches) shellEl.classList.add('is-ready');
 if(still.matches || phone.matches || navigator.connection?.saveData){
  if(scene.hasAttribute('src')){scene.removeAttribute('src');scene.load()}
  return;
 }
 scene.muted=true;
 if(!scene.getAttribute('src'))scene.src='/assets/shell-ambient.mp4';
 if(heroVisible)scene.play().catch(()=>{});
 else scene.pause();
}
if('IntersectionObserver' in window&&shellEl){
 new IntersectionObserver(([entry])=>{
  heroVisible=entry.isIntersecting;
  updateFilm();
 },{rootMargin:'120px'}).observe(shellEl);
}
updateFilm();
phone.addEventListener('change',updateFilm);
still.addEventListener('change',updateFilm);`,
    'hero video intersection pause'
  );

  fs.writeFileSync(file, html);
}

polishWelcomeHero();
