<style id="gp-code-geometry">
html body :is(.gp-totp-code-row,.delete-code-row,.admin-code-row,.gp-email-pair){
  --pair-height:44px;
  align-items:center!important;
}
html body :is(.delete-code-row,.admin-code-row){display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:10px}
html body .delete-code-row{--pair-height:48px}
html body :is(.delete-code-row,.admin-code-row) input{min-width:0;width:100%}
html body .admin-code-row{--pair-height:42px}
html body .gp-email-pair{display:flex;gap:10px;min-width:0;margin-block:6px 10px}
html body .gp-email-pair>div:not([hidden]),html body .gp-email-pair>input{flex:1 1 0;min-width:0}
html body .gp-email-pair>div[hidden]{display:none!important}
html body .gp-email-pair input{width:100%}
html body .gp-email-pair .email-resend{flex:0 0 auto;white-space:nowrap;padding-inline:10px!important;font-size:13px}
html:has(#gp-code-geometry) body :is(.gp-totp-code-row,.delete-code-row,.admin-code-row,.gp-email-pair) :is(input,button){
 box-sizing:border-box!important;
 height:var(--pair-height)!important;min-height:var(--pair-height)!important;max-height:var(--pair-height)!important;
 margin-block:0!important;padding-block:0!important;align-self:center!important;line-height:1.25!important;
}
html:has(#gp-code-geometry) body :is(.gp-totp-code-row,.delete-code-row,.admin-code-row,.gp-email-pair) button:not([hidden]){
 display:inline-flex!important;align-items:center!important;justify-content:center!important;
}
html body .gp-totp-step .gp-device-name{display:grid;gap:6px;margin-block:10px}
html body .gp-device-name input{margin:0!important;width:100%;box-sizing:border-box}
@media(max-width:420px){html body .gp-email-pair{gap:6px}html body .gp-email-pair .email-resend{padding-inline:6px!important;font-size:12px}}
</style>