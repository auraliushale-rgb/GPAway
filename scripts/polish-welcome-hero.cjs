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

  // 1. <noscript> safeguard includes hero copy
  html = replaceOnce(
    html,
    '<noscript><style>.shell-scene video,.shell-scene img{opacity:1!important;transform:none!important}</style></noscript>',
    '<noscript><style>.shell-scene video,.shell-scene img,.hero-copy > *{opacity:1!important;transform:none!important}</style></noscript>',
    'noscript safeguard'
  );

  // 2. Balanced pill-framed header & full-viewport minimal hero CSS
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

  const newHeaderCss = `/* ===== Balanced Pill-Framed Header & Full-Viewport Minimal Hero ===== */
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:22px}
header.site-header{
  position:absolute;inset:0 0 auto 0;z-index:12;
  height:78px;padding:0 5.5%;
  background:linear-gradient(180deg,rgba(0,0,0,.62) 0%,rgba(0,0,0,0) 100%);
  color:#fff;
}
header .logo{filter:brightness(0) invert(1)}
.logo{width:124px;height:auto;display:block}
.header-brand{display:inline-flex;align-items:center;flex:none}
nav{font-size:14px;gap:32px}
.header-nav{
  display:flex;align-items:center;gap:2px;
  padding:5px 6px;border-radius:999px;
  background:rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.14);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 8px 24px -12px rgba(0,0,0,.5);
}
.header-nav a{
  padding:6px 14px;border-radius:999px;
  font-size:13.5px;line-height:1.25;
  color:rgba(255,255,255,.78);white-space:nowrap;
  transition:background .22s ease,color .22s ease;
}
.header-nav a:hover{background:rgba(255,255,255,.12);color:#fff;opacity:1}
.header-actions{display:inline-flex;align-items:center;gap:18px;flex:none}
.header-link{font-size:13.5px;color:rgba(255,255,255,.76);white-space:nowrap}
.header-link:hover{color:#fff;opacity:1}

.shell{
  position:relative;
  min-height:var(--desktop-height,100dvh);
  display:flex;flex-direction:column;justify-content:flex-end;
  overflow:hidden;background:#000;color:#fff;
}
.hero-copy{
  position:relative;z-index:3;
  width:min(88%,760px);
  margin:auto auto clamp(-124px,-8.4vw,-56px);
  padding:clamp(96px,11vh,134px) 0 0;
  text-align:center;
}
.hero-headline{
  display:flex;flex-direction:column;align-items:center;gap:6px;
  font-family:var(--font-serif);font-weight:400;
  margin:0 auto;max-width:none;text-wrap:balance;
}
.hero-headline > span:first-child{
  font-size:clamp(32px,3.6vw,52px);
  line-height:1.24;color:#fff;letter-spacing:.02em;
}
.hero-headline-sub{
  font-size:clamp(22px,2.2vw,32px);
  line-height:1.32;color:var(--gold);
  letter-spacing:.08em;opacity:.92;
}
.hero-actions{
  margin-top:28px;
  display:inline-flex;align-items:center;justify-content:center;
  gap:12px;flex-wrap:wrap;
}
.hero-cta-primary{
  padding:10px 28px;font-size:14.5px;
  background:#fff;color:#141414;font-weight:600;
  box-shadow:0 10px 30px -10px rgba(255,255,255,.32);
}
.hero-cta-primary:hover{opacity:.92;transform:translateY(-1px)}
.hero-cta-secondary{
  display:inline-flex;align-items:center;justify-content:center;
  padding:10px 26px;border-radius:50px;
  font-size:14.5px;font-family:var(--font-serif);
  background:rgba(255,255,255,.08);
  border:1px solid rgba(255,255,255,.22);
  color:rgba(255,255,255,.92);
}
.hero-cta-secondary:hover{
  background:rgba(255,255,255,.15);
  border-color:rgba(255,255,255,.36);
  opacity:1;
}
.shell-scene{position:relative;z-index:2;width:100%;max-width:none;margin:0;aspect-ratio:1600/654}
.shell-scene::after{
  content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
  background:linear-gradient(180deg,#000 0%,rgba(0,0,0,0) 18%);
}
.shell-scene video,.shell-scene img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;object-position:center bottom}
.shell-scene img{pointer-events:none;z-index:2;object-fit:contain;object-position:center bottom}
@media(max-width:1024px){.header-nav{display:none}}
@media(max-width:760px),(max-width:780px) and (pointer:coarse){
  header.site-header{height:64px;padding:0 5.5%}
  .header-link{display:none}
  .shell{min-height:min(100dvh,720px)}
  .hero-copy{width:100%;margin:auto auto -26px;padding:92px 6% 0}
  .hero-headline > span:first-child{font-size:clamp(24px,6.4vw,34px)}
  .hero-headline-sub{font-size:clamp(18px,4.8vw,24px)}
  .hero-actions{margin-top:22px}
  .shell-scene{width:145%;margin-left:-22.5%;max-width:none}
}`;

  html = replaceOnce(html, oldHeaderCss, newHeaderCss, 'header and shell hero css');

  // 3. Staggered Keynote entrance rules for hero copy
  const revealAnchor = `  .shell-scene.is-ready video{opacity:1}
  .shell-scene.is-ready img{opacity:1;transform:translate3d(0,0,0)}`;
  const revealReplacement = `  .shell-scene.is-ready video{opacity:1}
  .shell-scene.is-ready img{opacity:1;transform:translate3d(0,0,0)}
  .hero-copy > *{
    opacity:0;transform:translate3d(0,14px,0);
    transition:opacity .82s var(--ease-keynote-in),transform .92s var(--ease-keynote-in);
  }
  .shell.is-ready .hero-copy > *{opacity:1;transform:translate3d(0,0,0)}
  .shell.is-ready .hero-copy > :nth-child(1){transition-delay:.05s}
  .shell.is-ready .hero-copy > :nth-child(2){transition-delay:.14s}`;
  html = replaceOnce(html, revealAnchor, revealReplacement, 'hero staggered entrance css');

  // 4. Balanced header HTML (clean logo without subtitle, pill-framed 6-item center nav)
  const oldHeaderHtml = '<header><img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway"><a class="pill" href="/app">开始使用</a></header>';
  const newHeaderHtml = `<header class="site-header">
  <div class="header-brand">
    <img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway">
  </div>
  <nav class="header-nav" aria-label="主导航">
    <a href="#courses">课程导览</a>
    <a href="#minor">辅修方案</a>
    <a href="#sync">课程同步</a>
    <a href="#calculator">成绩试算</a>
    <a href="#ai">GPAway AI</a>
    <a href="#privacy">云端隐私</a>
  </nav>
  <div class="header-actions">
    <a class="header-link" href="https://privacy.gpaway.cn/">隐私中心</a>
    <a class="pill" href="/app">开始使用</a>
  </div>
</header>`;
  html = replaceOnce(html, oldHeaderHtml, newHeaderHtml, 'header html');

  // 5. Minimal Hero Copy (no kicker, no paragraph, no trust line, no arrow)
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
</div>
<div class="shell-scene" lang="en">`;
  html = replaceOnce(html, oldShellHtml, newShellHtml, 'hero copy html');

  // 6. Trigger .shell.is-ready harmoniously with .shell-scene.is-ready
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

  // 7. Performance: run SVG displacement filter only on the compact floating dock pill
  html = replaceOnce(
    html,
    'if(supportsSvg&&maps.dispUrl){',
    'if(isPill&&supportsSvg&&maps.dispUrl){',
    'lg svg filter pill-only gate'
  );

  // 8. Performance: single-pass SVG displacement map instead of 9-stage RGB compositing
  html = replaceOnce(
    html,
    'if(dispAmt>0){',
    'if(false&&dispAmt>0){',
    'lg single-pass displacement'
  );

  // 9. Performance: coalesce pointermove specular highlight updates with rAF
  html = replaceOnce(
    html,
    `targets.forEach(el=>{
  el.addEventListener('pointermove',e=>{
   const r=el.getBoundingClientRect();
   el.style.setProperty('--lg-px',(((e.clientX-r.left)/r.width)*100).toFixed(1)+'%');
   el.style.setProperty('--lg-py',(((e.clientY-r.top)/r.height)*100).toFixed(1)+'%');
  },{passive:true});
 });`,
    `targets.forEach(el=>{
  let raf=0,lx=0,ly=0;
  el.addEventListener('pointermove',e=>{
   lx=e.clientX;ly=e.clientY;
   if(raf)return;
   raf=requestAnimationFrame(()=>{
    raf=0;
    const r=el.getBoundingClientRect();
    el.style.setProperty('--lg-px',(((lx-r.left)/r.width)*100).toFixed(1)+'%');
    el.style.setProperty('--lg-py',(((ly-r.top)/r.height)*100).toFixed(1)+'%');
   });
  },{passive:true});
 });`,
    'lg pointermove rAF throttle'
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
function updateFilm(){
 if(still.matches){scene.removeAttribute('src');scene.load();return}
 scene.muted=true;
 if(!scene.getAttribute('src'))scene.src='/assets/shell-ambient.mp4';
 if(heroVisible)scene.play().catch(()=>{});
 else scene.pause();
}
if('IntersectionObserver' in window&&shellEl){
 new IntersectionObserver(([entry])=>{
  heroVisible=entry.isIntersecting;
  if(still.matches)return;
  if(heroVisible)scene.play().catch(()=>{});
  else scene.pause();
 },{rootMargin:'120px'}).observe(shellEl);
}
updateFilm();
still.addEventListener('change',updateFilm);`,
    'hero video intersection pause'
  );

  fs.writeFileSync(file, html);
}

polishWelcomeHero();
