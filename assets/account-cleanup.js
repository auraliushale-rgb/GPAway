'use strict'
// 仅清理经服务器确认已注销的账号，保留访客和其他账号的本地内容。
function eraseAccountStores(id,stores){
  if(!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))return false
  for(const store of stores){
    for(const key of Object.keys(store)){
      const base=key.split('.corrupt.')[0]
      let owned=key.startsWith('gpaway.') && (base.endsWith(':cloud-'+id)||base.endsWith(':'+id))
      if(/^sb-.*-auth-token$/.test(key)){
        try{owned=JSON.parse(store.getItem(key))?.user?.id===id}catch{}
      }
      if(owned || key==='gpaway.totp-cache.v1' ||
        (key==='gpaway_portal_sso_logged' && store.getItem(key)===id))store.removeItem(key)
    }
  }
  return true
}

// Cache Storage 按 URL 精确移除该账号及当前站点的私有 API 响应，不动其他本地课程。
async function eraseAccountCaches(id){
  if(!globalThis.caches)return
  for(const name of await caches.keys()){
    const cache=await caches.open(name)
    for(const req of await cache.keys()){
      const url=new URL(req.url)
      if(url.href.includes(id) || (url.origin===location.origin && url.pathname.startsWith('/api/')))await cache.delete(req)
    }
  }
}

// 只接受服务端回执，跨域页面或 URL 参数不能指定要删除的用户。
async function processAccountDeletion(){
  if(location.hostname!=='gpaway.cn' || !document.cookie.split(';').some(v=>v.trim()==='gpaway_cleanup=1'))return
  try{
    const r=await fetch('/api/account-status?action=deletion-receipt',{cache:'no-store',redirect:'error',credentials:'same-origin'})
    if(!r.ok)return
    const {id}=await r.json()
    if(!eraseAccountStores(id,[localStorage,sessionStorage]))return
    const active=window.__gpawayActiveAccount?.keyId==='cloud-'+id
    window.dispatchEvent(new CustomEvent('gpaway:erased',{detail:id}))
    await eraseAccountCaches(id)
    if(active)location.replace('/app')
  }catch{ /* 下次主站激活时重试，不能在网络失败时清空其他账号。 */ }
}

if(typeof window!=='undefined'){
  window.GPAwayEraseAccount=eraseAccountStores
  window.GPAwayEraseCaches=eraseAccountCaches
  if(location.hostname==='gpaway.cn'){
    window.addEventListener('pageshow',processAccountDeletion)
    window.addEventListener('storage',e=>{
      if(e.key?.startsWith('gpaway.v1:cloud-')&&e.newValue===null)void processAccountDeletion()
    })
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void processAccountDeletion()})
    void processAccountDeletion()
  }
}
if(typeof module!=='undefined')module.exports={eraseAccountStores,eraseAccountCaches}
