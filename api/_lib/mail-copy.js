// Only static HTML belongs here. Interpolate recipient data once, with HTML escaping.
const messages = {
  password_changed:['Password changed','Your password has been changed.','密碼已變更','您的登入密碼已變更。'],
  account_suspended:['Account suspended','Your account has been suspended. <a href="{{appeal_url}}">Request a review</a>.','帳號已暫停','您的帳號已暫停。您可以<a href="{{appeal_url}}">提交申訴並申請人工覆核</a>。'],
  appeal_submitted:['Appeal received','We have received your appeal and will email you the decision.','已收到申訴','我們已收到您的申訴，處理結果將透過電子郵件通知您。'],
  appeal_approved:['Appeal approved','Your appeal has been approved.','申訴已通過','您的申訴已通過審核。'],
  appeal_rejected:['Appeal declined','Your account remains suspended after review.','申訴未通過','經覆核，您的帳號仍維持暫停狀態。'],
  account_restored:['Account restored','You can sign in to GPAway again.','帳號已恢復','您現在可以重新登入 GPAway。'],
  export_completed:['Data export ready','<a href="{{download_url}}">Download your data</a> before {{expires_at}} (UTC+8).','資料匯出完成','請於 {{expires_at}}（UTC+8）前<a href="{{download_url}}">下載您的資料</a>。'],
  export_failed:['Data export failed','We could not export your data. Please try again in the privacy portal.','資料匯出失敗','無法匯出您的資料，請至隱私入口網站重試。'],
  account_deleted:['Account deleted','Your GPAway account has been permanently deleted.','帳號已刪除','您的 GPAway 帳號已永久刪除。'],
  terms_updated:['Updated terms','The updated terms take effect on {{effective_date}}.<p>{{summary}}</p>','條款更新','新版條款將於 {{effective_date}} 生效。<p>{{summary}}</p>'],
  MajorChangeCode:['Confirm your change of major','Enter this code to change your major.','確認變更主修','請輸入以下驗證碼以變更主修。'],
  DeleteAccountCode:['Confirm permanent account deletion','Entering this code will confirm permanent deletion. This cannot be undone.','確認永久刪除帳號','請輸入以下驗證碼以確認永久刪除帳號。此操作無法復原。'],
  AdminAuthorizeCode:['Authorize administrator authenticator setup','Use this code only to authorize administrator authenticator setup.','授權綁定管理員驗證器','此驗證碼僅供授權綁定管理員驗證器。'],
  UserTotpBindCode:['Add an authenticator','Enter this code to add an authenticator.','新增驗證器','請輸入以下驗證碼以新增驗證器。'],
  UserTotpDisableCode:['Disable two-factor authentication','Enter this code to turn off two-factor authentication.','關閉雙重驗證','請輸入以下驗證碼以關閉雙重驗證。'],
  UserTotpLoginFallbackCode:['Sign in by email','Use this code instead of your authenticator to sign in.','電子郵件登入','請使用以下驗證碼代替驗證器完成登入。'],
  UserTotpBoundNotice:['Authenticator added','Authenticator added at {{time}} (UTC+8). Device: {{label}}','已新增驗證器','新增時間為 {{time}}（UTC+8）。裝置名稱為 {{label}}。'],
  UserTotpDisabledNotice:['Two-factor authentication disabled','Two-factor authentication was disabled at {{time}} (UTC+8).','已關閉雙重驗證','雙重驗證已於 {{time}}（UTC+8）關閉。'],
  UserPasskeyBindCode:['Confirm passkey setup','Enter this code to set up or reset a passkey.','確認設定通行密鑰','請輸入以下驗證碼以設定或重設通行密鑰。'],
  UserPasskeyDisableCode:['Confirm disabling passkey sign-in','Enter this code to disable passkey sign-in.','確認關閉通行密鑰登入','請輸入以下驗證碼以關閉通行密鑰登入。'],
  UserPasskeyBoundNotice:['New passkey added','A new passkey was configured at {{time}} (UTC+8). Any previous passkey is no longer valid. Keep your offline recovery codes safe.','已設定新的通行密鑰','新的通行密鑰已於 {{time}}（UTC+8）設定完成，原有的通行密鑰（如有）已同時失效。請妥善離線保存復原碼。'],
  UserPasskeyDisabledNotice:['Passkey sign-in disabled','Passkey sign-in was disabled at {{time}} (UTC+8). You can re-enable it anytime in Settings.','通行密鑰登入已關閉','通行密鑰登入已於 {{time}}（UTC+8）關閉，您可隨時在設定中重新開啟。']
};
const risks = {
  ai_input_risk:['DeepSeek blocked the message again on review.','DeepSeek 複查後仍攔截了訊息。'],
  ai_attachment_risk:['DeepSeek blocked the message and attachment again on review.','DeepSeek 複查後仍攔截了訊息和附件。'],
  ai_image_risk:['DeepSeek blocked the uploaded image.','DeepSeek 攔截了上傳的圖片。']
};
function layout(lang,title,body,securityNote,brandLogo=false) {
  const en = lang === 'en';
  return require('./email').wrapEmailLayout(title,body,{
    lang,brandLogo,rawBody:true,greeting:en?'Hello,':'您好：',
    securityNote:securityNote || (en?'Never share passwords or codes. If you did not request this change, reset your password immediately and contact support@gpaway.cn.':'請勿向他人提供密碼或驗證碼。若非您本人操作，請立即重設密碼並聯絡 support@gpaway.cn。')
  });
}
function localized(kind,lang,vars={}) {
  if (!['en','zh-Hant'].includes(lang) || !Object.hasOwn(messages,kind)) return {};
  const en = lang==='en';
  const [title,intro] = messages[kind].slice(en?0:2);
  let body = intro;
  if (vars.email) body += '<p>{{email}}</p>';
  if (vars.code) body += '<div style="font-size:36px;letter-spacing:5px;color:#7a2a25">{{code}}</div>' +
    (en?'Valid for 5 minutes.':'驗證碼於 5 分鐘內有效。');
  if (kind==='account_suspended' && vars.ai_reason) {
    body += '<p>{{suspended_at}} (UTC+8)</p>' + (en?'Automatic suspension. ':'系統已自動暫停帳號。') +
      (risks[vars.risk]?.[en?0:1] || '{{ai_reason}}');
  }
  const notice = ['terms_updated','appeal_submitted','appeal_approved','appeal_rejected','account_suspended','account_restored'].includes(kind);
  const note = notice ? (en?'Never share passwords or verification codes.':'請勿向他人提供密碼或驗證碼。') : undefined;
  return {subject:'GPAway · '+title,html:require('./email').renderTemplateString(layout(lang,title,body,note),vars)};
}
module.exports={localized,layout,messages};
