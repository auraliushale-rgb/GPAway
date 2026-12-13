    const microsoft = host.querySelector('#sub-ms-login');
    const buttons = [googleBtn,microsoft];
    for (const btn of buttons) {
      const label = btn.innerHTML;
      window.addEventListener('pageshow',()=>setBtnSpinner(btn,false,label));
      btn.addEventListener('click',async()=>{
        showErr('');
        setBtnSpinner(btn,true,label);
        try {
          const cfg=await getCloudConfig();
          const google=btn===googleBtn;
          const verifier=randomHex(), nonce=randomHex();
          const state=(google?'gpaway-portal-google-':'')+randomHex();
          const challenge=btoa(String.fromCharCode(...await sha256Bytes(verifier))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
          const next=new URL(returnTo,location.origin).pathname;
          const url=google?new URL('https://accounts.google.com/o/oauth2/v2/auth'):new URL('/auth/v1/authorize',cfg.url);
          const params=google?{client_id:cfg.googleClientId,redirect_uri:cfg.googleRedirectUri,response_type:'code',scope:'openid email',state,nonce:Array.from(await sha256Bytes(nonce),b=>b.toString(16).padStart(2,'0')).join('')}:{provider:'azure',scopes:'email',redirect_to:'https://gpaway.cn/'};
          url.search=new URLSearchParams({...params,prompt:'select_account',code_challenge:challenge,code_challenge_method:google?'S256':'s256'});
          sessionStorage.setItem('portal.pkce',JSON.stringify({state,verifier,nonce,next,google,time:Date.now()}));
          if(!google)document.cookie='gpaway_portal_ms='+state+'; Domain=gpaway.cn; Path=/; Secure; SameSite=Lax; Max-Age=600';
          location.assign(url.href);
        } catch {
          setBtnSpinner(btn,false,label);
          showErr('无法启动第三方登录，请重试。');
        }
      });
    }

