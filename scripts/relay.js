(() => {
 if(location.origin!=='https://gpaway.cn'||(location.pathname!=='/'&&location.pathname!=='/app'))return
 const q=new URLSearchParams(location.search)
 const state=q.get('state')||''
 const google=state.startsWith('gpaway-portal-google-')
 const marker=document.cookie.match(/(?:^|; )gpaway_portal_ms=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(!google && (!marker||state||sessionStorage.getItem('gpaway.microsoft-oauth')))return
 if(!q.has('code')&&!q.has('error')&&!location.hash.startsWith('#error='))return
 const payload=new URLSearchParams({state:google?state:marker,code:q.has('error')?'':q.get('code')||''})
 if(!google)document.cookie='gpaway_portal_ms=; Domain=gpaway.cn; Path=/; Secure; SameSite=Lax; Max-Age=0'
 document.documentElement.classList.add('portal-callback')
 history.replaceState(null,'','/app')
 location.replace('https://privacy.gpaway.cn/login#portal-return&'+payload)
})()
