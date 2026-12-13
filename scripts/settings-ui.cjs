const fs = require('node:fs')
let page = fs.readFileSync('index.html','utf8')
function replace(from,to) {
  const next = page.replace(from,to)
  if(next===page) throw Error('Settings markup changed: '+from)
  page=next
}
replace(/<p class="callout">更换后会更新四年计划。[^<]*<\/p>\s*<p class="field-hint">验证码将发送到当前账号的电子邮件地址。<\/p>\s*/, '')
replace('<div hidden><input id="major-switch-code"', '<span class="major-code-wait">请先发送验证码</span><div hidden><input placeholder="6 位邮箱验证码" id="major-switch-code"')
replace('html:has(#gp-policy-links) body a:is(', 'html:has(#gp-policy-links) body a:not(#profile-legal-link):is(')
replace('html body #profile-legal-link.button{display:inline-flex;align-items:center;justify-content:center;text-decoration:none!important;color:inherit!important;}', '#profile-legal-link.button{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}')
replace('<div class="card settings-major-row">', `<div class="card settings-subscription-row">
          <div class="settings-row-copy">
            <strong>订阅</strong>
            <span class="settings-row-sub">免费计划</span>
          </div>
          <button type="button" id="subscription-upgrade" class="button secondary" aria-haspopup="dialog" aria-controls="subscription-dialog">升级订阅</button>
        </div>

        <div class="card settings-major-row">`)
replace('<dialog id="logout-dialog"', `<dialog id="subscription-dialog" aria-labelledby="subscription-title" aria-describedby="subscription-description">
    <header class="dialog-head"><h2 id="subscription-title">订阅功能筹备中</h2></header>
    <div class="dialog-body">
      <p id="subscription-description" class="muted">订阅功能还在探索中，我们也期待早日与你见面。课程导览仍在完善，目前开放免费测试。测试结束后，课程导览计划纳入订阅，仅向订阅用户开放。未来计划推出的订阅专享功能，包括 AI 辅助分析与选课决策参考，以及名校研究生项目的申请先修课和其他前置要求分析。</p>
    </div>
    <div class="dialog-actions"><button type="button" class="button primary" data-close>我知道了</button></div>
  </dialog>

  <dialog id="logout-dialog"`)
replace('</head>', `<style id="settings-polish">
.settings-subscription-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 26px}
.settings-subscription-row .button{flex:none;white-space:nowrap}
#subscription-description{margin:0;line-height:1.75}
@media(max-width:640px){.settings-subscription-row{padding-inline:14px}}
#major-switch-form .email-code-heading{margin-top:16px}
#major-switch-form .gp-email-pair{width:100%;align-items:center}
#major-switch-form .major-code-wait{
  display:flex;align-items:center;flex:1;min-width:0;height:44px;box-sizing:border-box;
  padding-inline:12px;border:1px solid rgb(128 128 128 / 20%);border-radius:12px;
  background:rgb(128 128 128 / 6%);font-size:clamp(12px,3vw,14px);color:var(--ink-muted,inherit)
}
#major-switch-form .gp-email-pair:has(>div:not([hidden])) .major-code-wait{display:none}
html body .tabbar>button[aria-current="page"]{
 box-shadow:inset 0 0 0 1px rgb(120 125 135 / 13%)!important;
 background-color:rgb(130 138 152 / 10%);
}
#toast[popover]{top:auto;right:auto;margin:0;border:0;width:max-content;height:auto}
#toast[popover]:has(.gpaway-toast){background:transparent;padding:0}
#toast[popover]::backdrop{background:transparent;pointer-events:none}
</style>
<script src="./assets/settings-notice.js?v=subscription1" defer></script>
</head>`)
fs.writeFileSync('index.html',page)
fs.writeFileSync('assets/settings-notice.js','('+function settingsNotice(){
  document.getElementById('subscription-upgrade').addEventListener('click',()=>{
    window.__gpawayOpenDialog(document.getElementById('subscription-dialog'))
  })
  const toast=document.getElementById('toast')
  if(!toast) return
  const home=toast.parentNode
  function update(){
    const modal=document.querySelector('dialog:modal')
    if(!toast.showPopover){
      const target=modal && toast.hasChildNodes() ? modal : home
      if(toast.parentNode!==target) target.append(toast)
      return
    }
    if(modal && toast.hasChildNodes()){
      toast.popover='manual'
      if(!toast.matches(':popover-open')) toast.showPopover()
    }else if(toast.hasAttribute('popover')){
      toast.hidePopover()
      toast.removeAttribute('popover')
    }
  }
  new MutationObserver(update).observe(toast,{childList:true})
  new MutationObserver(update).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
}+')();\n')

