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

  // 2. Header & full-viewport shell hero CSS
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

  const newHeaderCss = `/* ===== Balanced Overlay Header & Full-Viewport Shell Hero ===== */
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:22px}
header.site-header{
  position:absolute;inset:0 0 auto 0;z-index:12;
  height:76px;padding:0 6%;
  background:linear-gradient(180deg,rgba(0,0,0,.64) 0%,rgba(0,0,0,0) 100%);
  color:#fff;
}
header .logo{filter:brightness(0) invert(1)}
.logo{width:124px;height:auto;display:block}
.header-brand{display:inline-flex;align-items:center;gap:12px;flex:none}
.header-tag{
  font-size:12.5px;color:rgba(255,255,255,.56);
  padding-left:12px;border-left:1px solid rgba(255,255,255,.18);
  line-height:1;white-space:nowrap;
}
nav{font-size:14px;gap:32px}
.header-nav{display:flex;align-items:center;gap:28px;font-size:13.5px;color:rgba(255,255,255,.72)}
.header-nav a{white-space:nowrap;transition:color .22s ease,opacity .22s ease}
.header-nav a:hover{color:#fff;opacity:1}
.header-actions{display:inline-flex;align-items:center;gap:18px;flex:none}
.header-link{font-size:13.5px;color:rgba(255,255,255,.76);white-space:nowrap}
.header-link:hover{color:#fff;opacity:1}

.shell{
  position:relative;
  min-height:100vh;
  min-height:100dvh;
  display:flex;flex-direction:column;justify-content:flex-end;
  overflow:hidden;background:#000;color:#fff;
}
.hero-copy{
  position:relative;z-index:3;
  width:min(90%,860px);
  margin:auto auto clamp(-154px,-10.4vw,-72px);
  padding:clamp(92px,11vh,128px) 0 0;
  text-align:center;
}
.hero-kicker{
  display:inline-flex;align-items:center;
  padding:4px 14px;border-radius:999px;
  border:1px solid rgba(201,183,161,.26);
  background:rgba(255,255,255,.04);
  color:var(--gold);
  font-size:12.5px;letter-spacing:.12em;line-height:1.5;
  margin-bottom:18px;
}
.hero-headline{
  font-family:var(--font-serif);
  font-size:clamp(28px,3.2vw,46px);
  line-height:1.3;font-weight:400;
  color:#fff;letter-spacing:.01em;text-wrap:balance;
  margin:0 auto;max-width:none;
}
.hero-sub{
  max-width:40em;margin:14px auto 0;
  font-size:clamp(14px,1.1vw,15.5px);line-height:1.75;
  color:rgba(255,255,255,.68);
}
.hero-actions{
  margin-top:24px;
  display:inline-flex;align-items:center;justify-content:center;
  gap:12px;flex-wrap:wrap;
}
.hero-cta-primary{
  padding:10px 26px;font-size:14.5px;
  background:#fff;color:#141414;font-weight:600;gap:6px;
  box-shadow:0 10px 30px -10px rgba(255,255,255,.32);
}
.hero-cta-primary:hover{opacity:.92;transform:translateY(-1px)}
.hero-cta-secondary{
  display:inline-flex;align-items:center;justify-content:center;
  padding:10px 24px;border-radius:50px;
  font-size:14.5px;font-family:var(--font-serif);
  background:rgba(255,255,255,.07);
  border:1px solid rgba(255,255,255,.22);
  color:rgba(255,255,255,.92);
  -webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);
}
.hero-cta-secondary:hover{
  background:rgba(255,255,255,.13);
  border-color:rgba(255,255,255,.36);
  opacity:1;
}
.hero-meta{
  margin:16px auto 0;max-width:none;
  font-size:12.5px;color:rgba(255,255,255,.46);letter-spacing:.02em;
}
.shell-scene{position:relative;z-index:2;width:100%;max-width:none;margin:0;aspect-ratio:1600/654}
.shell-scene::after{
  content:"";position:absolute;inset:0;z-index:1;pointer-events:none;
  background:linear-gradient(180deg,#000 0%,rgba(0,0,0,0) 18%);
}
.shell-scene video,.shell-scene img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;object-position:center bottom}
.shell-scene img{pointer-events:none;z-index:2;object-fit:contain;object-position:center bottom}
@media(max-width:920px){.header-nav{display:none}}
@media(max-width:760px),(max-width:780px) and (pointer:coarse){
  header.site-header{height:64px;padding:0 5.5%}
  .header-tag,.header-link{display:none}
  .shell{min-height:min(100dvh,760px)}
  .hero-copy{width:100%;margin:auto auto -34px;padding:88px 6% 0}
  .hero-kicker{font-size:11.5px;margin-bottom:14px}
  .hero-headline{font-size:clamp(24px,6.8vw,34px)}
  .hero-sub{font-size:14px}
  .hero-actions{margin-top:20px}
  .hero-meta{font-size:11.5px;line-height:1.6}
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
  .shell.is-ready .hero-copy > :nth-child(1){transition-delay:.04s}
  .shell.is-ready .hero-copy > :nth-child(2){transition-delay:.11s}
  .shell.is-ready .hero-copy > :nth-child(3){transition-delay:.18s}
  .shell.is-ready .hero-copy > :nth-child(4){transition-delay:.25s}
  .shell.is-ready .hero-copy > :nth-child(5){transition-delay:.32s}`;
  html = replaceOnce(html, revealAnchor, revealReplacement, 'hero staggered entrance css');

  // 4. Balanced header HTML
  const oldHeaderHtml = '<header><img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway"><a class="pill" href="/app">开始使用</a></header>';
  const newHeaderHtml = `<header class="site-header">
  <div class="header-brand">
    <img class="logo" src="/assets/gpaway-logo.svg" alt="GPAway">
    <span class="header-tag">温肯学业规划</span>
  </div>
  <nav class="header-nav" aria-label="主导航">
    <a href="#courses">课程导览</a>
    <a href="#sync">课程同步</a>
    <a href="#ai">GPAway AI</a>
    <a href="#privacy">云端隐私</a>
  </nav>
  <div class="header-actions">
    <a class="header-link" href="https://privacy.gpaway.cn/">隐私中心</a>
    <a class="pill" href="/app">开始使用</a>
  </div>
</header>`;
  html = replaceOnce(html, oldHeaderHtml, newHeaderHtml, 'header html');

  // 5. Hero copy + shell-scene HTML (explicit break after comma so "申研" never splits)
  const oldShellHtml = `<section class="shell" lang="en">
<div class="shell-scene">`;
  const newShellHtml = `<section class="shell" id="top">
<div class="hero-copy">
  <span class="hero-kicker">温州肯恩大学个人学业系统</span>
  <h2 class="hero-headline">把四年课程、绩点与申研规划，<br>收进同一处</h2>
  <p class="hero-sub">覆盖 21 个专业培养方案与 4,553 门两校课程，支持课程插件自动同步、绩点试算与 DeepSeek 双模型分析。</p>
  <div class="hero-actions">
    <a class="pill hero-cta-primary" href="/app">立即开始使用 <span aria-hidden="true">→</span></a>
    <a class="hero-cta-secondary" href="#features">查看功能概览</a>
  </div>
  <p class="hero-meta">支持课程插件自动同步 · DeepSeek 双模型驱动 · 数据仅存浏览器或专属云端</p>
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

  fs.writeFileSync(file, html);
}

polishWelcomeHero();
