      if(location.hash.startsWith('#portal-return&')){
        const callback=new URLSearchParams(location.hash.slice(1));
        history.replaceState(null,'','/login');
        let next='/portal/export';
        try {
          const pending=JSON.parse(sessionStorage.getItem('portal.pkce'));
          if(!pending || pending.state!==callback.get('state') || Date.now()-pending.time>600000) throw Error();
          sessionStorage.removeItem('portal.pkce');
          if(/^\/portal\/(export|delete|history|account-log)$/.test(pending.next))next=pending.next;
          const code=callback.get('code');
          if(!code)throw Error();
          const cfg=await window.GPAwaySubpageLogin.getCloudConfig();
          const post=async(url,body,headers={})=>{
            const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(20000),redirect:'error'});
            if(!res.ok)throw Error();
            return res.json();
          };
          const grant=pending.google?'id_token':'pkce';
          let body={auth_code:code,code_verifier:pending.verifier};
          if(pending.google){
            const result=await post('/api/google-exchange',{code,verifier:pending.verifier});
            body={provider:'google',id_token:result.idToken,nonce:pending.nonce};
          }
          const session=await post(new URL('/auth/v1/token?grant_type='+grant,cfg.url),body,{apikey:cfg.key});
          if(!session.access_token || !session.user?.identities?.some(i=>i.provider===(pending.google?'google':'azure')))throw Error();
          passwordToken=session.access_token;
        } catch {
          openLoginGate(next.endsWith('history')?'history':next.endsWith('account-log')?'account-log':'submit',next.endsWith('delete')?'delete':'export',false);
          const msg=loginHost.querySelector('#sub-login-error');
          msg.textContent='第三方登录未完成，请重试。';
          msg.classList.add('is-visible');
          return;
        }
        await openProtectedView(next.endsWith('history')?'history':next.endsWith('account-log')?'account-log':'submit',next.endsWith('delete')?'delete':'export',false,true);
      }else await syncRouteFromLocation();