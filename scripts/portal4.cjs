const fs=require('fs')
const read=f=>fs.readFileSync(f,'utf8')
function change(file,find,value){
 const s=read(file),out=s.replace(find,()=>value)
 if(out===s)throw Error('missing '+file+' '+String(find).slice(0,80))
 fs.writeFileSync(file,out)
}
change('index.html','<head>','<head>\n<script>'+read('scripts/relay.js')+'</script>')
for(const file of ['index','terms','appeal','suspended','privacy']){
 change(file+'.html','</head>','<style>html body :is(.auth-bottom-disclaimer,.subpage-footer,p) a[href^="https://privacy.gpaway.cn/"]{color:var(--gp-policy-blue,#1d4ed8)!important;text-decoration:none!important;border-bottom:0!important;box-shadow:none!important;background-image:none!important}html body .auth-bottom-disclaimer a[href^="https://privacy.gpaway.cn/"]::after{content:none!important}</style></head>')
}
const js='assets/subpage-auth.js'
change(js,/    host\.querySelector\('#sub-ms-login'\)[\s\S]*?(?=    form\.addEventListener\('submit')/,read('scripts/start.inc'))
change(js,'setSessionCookie(data.access_token);',"if (sketchTheme !== 'privacy') setSessionCookie(data.access_token);")
change(js,'{ mount, ensureTabSession, logout, clearSessionCookies }','{ mount, ensureTabSession, logout, clearSessionCookies, getCloudConfig, setSessionCookie }')
const html='privacy.html'
change(html,'subpage-auth.js?v=20261212-portal3','subpage-auth.js?v=portal-direct4')
change(html,'      await syncRouteFromLocation();',read('scripts/finish.inc'))
change(html,'if (passwordToken && sharedToken() === passwordToken) passwordToken = \'\';',"if (currentUser && passwordToken) { window.GPAwaySubpageLogin.setSessionCookie(passwordToken); if(sharedToken()===passwordToken) passwordToken=''; }")
change(html,'if (verification.status === 401) return null;',[
 'if (verification.status === 403) throw new Error("请先在 GPAway 主站完成注册并同意协议，再使用隐私门户。");',
 '        if (verification.status === 401) return null;'
].join('\n'))


change('index.html','<strong>用户服务协议与免责声明</strong>','<strong>服务条款与隐私权政策</strong>')
change('index.html','查阅完整使用条款，如有异议可注销账户','了解服务使用规则及个人信息处理方式')
change('index.html','《用户服务协议与免责声明》','《服务条款》和《隐私权政策》')
change('index.html',/<button[^>]*id="open-profile-agreement"[^>]*>查看协议<\/button>/,'<a id="profile-legal-link" class="button secondary profile-mini-btn" href="/legal/terms">查看协议</a>')
change('index.html','</head>','<style>html body #profile-legal-link.button{display:inline-flex;align-items:center;justify-content:center;text-decoration:none!important;color:inherit!important;}</style></head>')


for(const page of ['index','privacy','admin','appeal','suspended']){
 change(page+'.html','</head>',read('scripts/code-style.inc')+'\n</head>')
}
const index=read('index.html')
let pairs=0
const paired=index.replace(/<div class="email-code-heading">(<label[^>]*>[^<]+<\/label>)(<button[^>]*>[^<]+<\/button>)<\/div>\s*((?:<div hidden>)?<input[^>]+>(?:<\/div>)?)/g,(all,label,button,input)=>{
 pairs++
 return '<div class="email-code-heading">'+label+'</div><div class="gp-email-pair">'+input+button+'</div>'
})
if(pairs!==4) throw Error('Unexpected verification form count '+pairs)
fs.writeFileSync('index.html',paired)
for(const page of ['index','privacy'])change(page+'.html',/user-totp\.js\?v=[^"]+/,'user-totp.js?v=portal-device5')
change('admin.html',/admin-authenticators\.js\?v=[^"]+/,'admin-authenticators.js?v=portal-device5')
const totp='assets/user-totp.js'
for(const [step,marker,action,scope] of [['bind','动态验证码','confirm-bind','dlg'],['login-rebind','新动态验证码','confirm-rebind-login','panel']]){
 const id='gp-'+step+'-device-name'
 const input=step==='bind'?'gp-bind-totp-code':'gp-login-rebind-input'
 const pattern=new RegExp('<label class="auth-field gp-totp-field">\\s*<span>'+marker+'</span>\\s*<input id="'+input+'"')
 const original=read(totp).match(pattern)[0]
 change(totp,pattern,'<label class="auth-field gp-device-name"><span>验证器名称</span><input type="text" id="'+id+'" maxlength="32" autocomplete="off" placeholder="请输入验证器名称"></label>\n'+original)
 change(totp,"action: '"+action+"', totpCode","action: '"+action+"', totpCode, deviceName: "+scope+".querySelector('#"+id+"').value.trim()")
}
change(totp,"dlg.querySelector('#gp-bind-qr').innerHTML", "dlg.querySelector('#gp-bind-device-name').value = '';\n        dlg.querySelector('#gp-bind-qr').innerHTML")
const displayLabel="function gpDisplayDevice(label){return /^(?:Windows 电脑|Linux 设备|Mac 电脑|Macintosh|macOS 电脑|Windows PC|Mac)(?:[ ·-]+(?:Chrome|Edge|Firefox|Safari))?$/i.test(label)?'动态验证器':label}\n"
for(const [file,item] of [[totp,'item'],['assets/admin-authenticators.js','device']]){
 const src=read(file)
 const updated=src.replace(new RegExp('\\b'+item+'\\.label\\b','g'),'gpDisplayDevice('+item+'.label)')
 if(updated===src) throw Error('Missing label '+file)
 fs.writeFileSync(file,updated+'\n'+displayLabel)
}

if(process.argv.includes('--ui'))process.exit()
change('api/google-exchange.js','request.headers.origin !== new URL(redirectUri).origin',"request.headers.origin !== new URL(redirectUri).origin && request.headers.origin !== 'https://privacy.gpaway.cn'")
for(const name of ['user-totp','export-data','delete-account','account-login-log']){
 const file='api/'+name+'.js'
 const wrapper=name==='user-totp'?"(req,...args)=>new URL(req.url,'https://privacy.gpaway.cn').searchParams.get('action')==='privacy-status'||req.query?.action==='privacy-status'?require('./_lib/portal-user')(req,...args):baseAuth(req,...args)":"require('./_lib/portal-user')"
 change(file,/\bgetAuthenticatedUser\b(?=[^{}]*\}\s*=\s*require\(['"]\.\/_lib\/supabase['"]\))/, 'getAuthenticatedUser:baseAuth')
 fs.writeFileSync(file,'const getAuthenticatedUser='+wrapper+';\n'+read(file))
}
const apiTotp='api/user-totp.js'
const src=read(apiTotp)
const patched=src.replace(/detectClientDeviceLabel\(request\)(?!\s*\{)/g,'gpDeviceName(request)')
if(!patched.includes('const finalLabel = gpDeviceName(request)'))throw Error('Binding label not patched')
fs.writeFileSync(apiTotp,patched+'\n'+String(function gpDeviceName(request){
 const name=request.body?.deviceName
 if(typeof name!=='string')return '动态验证器'
 return Array.from(name.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} ._()（）-]/gu,'').trim()).slice(0,32).join('')||'动态验证器'
})+'\n')
