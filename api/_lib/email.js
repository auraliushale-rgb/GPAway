const { createHash, createHmac, randomUUID, timingSafeEqual } = require('node:crypto');
const { supabaseRest } = require('./supabase');

const FROM_NO_REPLY = 'GPAway <no-reply@gpaway.cn>';
const FROM_SUPPORT = 'GPAway 支持 <support@gpaway.cn>';
const FROM_PRIVACY = 'GPAway 隐私事务 <privacy@gpaway.cn>';

const SERIF_FONT = "'Tinos', 'Noto Serif SC', serif";
const DEFAULT_SECURITY_NOTE = 'GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。';

const ALIYUN_DM_ENDPOINTS = {
  'cn-hangzhou': 'https://dm.aliyuncs.com/',
  'ap-southeast-1': 'https://dm.ap-southeast-1.aliyuncs.com/',
  'ap-southeast-2': 'https://dm.ap-southeast-2.aliyuncs.com/',
  'us-east-1': 'https://dm.us-east-1.aliyuncs.com/',
  'eu-central-1': 'https://dm.eu-central-1.aliyuncs.com/'
};

/** 读取为申诉和导出令牌签名的服务端密钥。 */
function getAppealTokenSecret() {
  return require('./keys')('APPEAL');
}

/** 签发绑定申诉记录和有效期的令牌。 */
function signAppealToken(userId, suspensionId, ttlMs = 15 * 60 * 1000) {
  const secret = getAppealTokenSecret();
  if (!secret || !userId || !suspensionId) return '';
  const payload = Buffer.from(JSON.stringify({ nonce:randomUUID(), uid: userId, sid: suspensionId, exp: Date.now() + ttlMs }), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update('appeal:' + payload).digest('base64url');
  return `${payload}.${sig}`;
}

/** 校验申诉令牌的完整性和有效期。 */
function verifyAppealToken(token) {
  const secret = getAppealTokenSecret();
  if (!secret || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = createHmac('sha256', secret).update('appeal:' + payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.uid || !parsed?.sid || !parsed?.exp || Date.now() > Number(parsed.exp)) return null;
    return { userId: String(parsed.uid), suspensionId: String(parsed.sid) };
  } catch {
    return null;
  }
}

/** 转义插入邮件模板的文本。 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function aliyunPercentEncode(value) {
  return encodeURIComponent(String(value ?? ''))
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A');
}

function parseFromHeader(fromHeader) {
  const raw = String(fromHeader || FROM_NO_REPLY).trim();
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      alias: match[1].trim().replace(/^["']|["']$/g, '') || 'GPAway',
      address: match[2].trim().toLowerCase()
    };
  }
  return { alias: 'GPAway', address: raw.toLowerCase() };
}

function mailConfigured() {
  return Boolean(process.env.GPAWAY_ALIYUN_DM_ACCESS_KEY_ID?.trim() &&
    process.env.GPAWAY_ALIYUN_DM_ACCESS_KEY_SECRET?.trim());
}

function isNoReplyAddress(fromHeader) {
  const { address } = parseFromHeader(fromHeader);
  const configured = String(process.env.GPAWAY_ALIYUN_DM_FROM_ADDRESS || 'no-reply@gpaway.cn').trim().toLowerCase();
  return address === 'no-reply@gpaway.cn' || address === configured;
}

/**
 * 通过阿里云邮件推送（DirectMail SingleSendMail RPC v2015-11-23）发送自动化事务邮件。
 * 所有自动化邮件统一经由阿里云 no-reply@gpaway.cn 投递，不再经由 Resend 发送。
 */
async function submitMail({ to, from = FROM_NO_REPLY, replyTo, subject, html, text }) {
  const accessKeyId = process.env.GPAWAY_ALIYUN_DM_ACCESS_KEY_ID?.trim() || '';
  const accessKeySecret = process.env.GPAWAY_ALIYUN_DM_ACCESS_KEY_SECRET?.trim() || '';
  if (!accessKeyId || !accessKeySecret) {
    throw new Error('Missing Aliyun DirectMail credentials');
  }
  const region = (process.env.GPAWAY_ALIYUN_DM_REGION || 'cn-hangzhou').trim();
  const endpoint = ALIYUN_DM_ENDPOINTS[region] || ALIYUN_DM_ENDPOINTS['cn-hangzhou'];
  const parsedFrom = parseFromHeader(from);
  const accountName = (process.env.GPAWAY_ALIYUN_DM_FROM_ADDRESS || parsedFrom.address || 'no-reply@gpaway.cn').trim().toLowerCase();

  const params = {
    AccessKeyId: accessKeyId,
    AccountName: accountName,
    Action: 'SingleSendMail',
    AddressType: '1',
    Format: 'JSON',
    FromAlias: parsedFrom.alias || 'GPAway',
    ReplyToAddress: replyTo === true ? 'true' : 'false',
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: randomUUID().replaceAll('-', ''),
    SignatureVersion: '1.0',
    Subject: String(subject || ''),
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    ToAddress: Array.isArray(to) ? to.join(',') : String(to || ''),
    Version: '2015-11-23'
  };
  if (html) params.HtmlBody = String(html);
  if (text) params.TextBody = String(text);
  if (typeof replyTo === 'string' && replyTo.includes('@')) {
    params.ReplyAddress = replyTo.trim();
  }

  const canonical = Object.keys(params)
    .sort()
    .map(key => `${aliyunPercentEncode(key)}=${aliyunPercentEncode(params[key])}`)
    .join('&');
  const stringToSign = `POST&%2F&${aliyunPercentEncode(canonical)}`;
  const signature = createHmac('sha1', `${accessKeySecret}&`).update(stringToSign).digest('base64');
  const body = `Signature=${aliyunPercentEncode(signature)}&${canonical}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
    body,
    signal: AbortSignal.timeout(10000)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.Code || !(data?.RequestId || data?.EnvId)) {
    const err = new Error(data?.Message || data?.Code || `Aliyun DirectMail HTTP ${res.status}`);
    err.status = res.ok ? 502 : res.status;
    err.rejected = Boolean(data?.Code) || (res.status >= 400 && res.status < 500);
    err.code = data?.Code || null;
    throw err;
  }
  return {
    id: data.EnvId || data.RequestId || null,
    envId: data.EnvId || null,
    requestId: data.RequestId || null,
    provider: 'aliyun-dm'
  };
}

/** 为事务通知包裹统一的品牌样式和页脚。 */
function wrapEmailLayout(title, bodyRowsHtml, options = {}) {
  const en = options.lang === 'en', tc = options.lang === 'zh-Hant';
  const preheader = options.preheader || title;
  const greeting = options.greeting || '尊敬的用户：';
  const securityNote = options.securityNote || DEFAULT_SECURITY_NOTE;
  const rawBody = options.rawBody === true;
  const innerRows = rawBody
    ? `<tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">${bodyRowsHtml}</td></tr>`
    : bodyRowsHtml;

  return `<!DOCTYPE html>
<html lang="${en ? 'en' : tc ? 'zh-Hant' : 'zh-CN'}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
<!--[if mso]>
<xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml>
<![endif]-->
</head>
<body style="margin:0; padding:0; width:100%; background-color:#f4efe3; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%;">

<div style="display:none; font-size:1px; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden; mso-hide:all;">
  ${escapeHtml(preheader)}
</div>

<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%; background-color:#fcf9f2;">
  <tr>
    <td align="center" style="padding:52px 24px 48px 24px; background-color:#fcf9f2;">
      <!--[if mso]>
      <table role="presentation" width="500" align="center" border="0" cellspacing="0" cellpadding="0"><tr><td>
      <![endif]-->
      <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%; max-width:500px;">
        <tr>
          <td align="left" style="padding:0 0 40px 0; font-family:Palatino, 'Palatino Linotype', 'Book Antiqua', Baskerville, Georgia, 'Times New Roman', Times, serif; font-size:38px; line-height:46px; font-weight:normal; letter-spacing:0; color:#2a2118; mso-line-height-rule:exactly;">
            ${options.brandLogo ? '<img src="https://gpaway.cn/assets/gpaway-email-wordmark.png" width="151" height="47" alt="GPAway" style="display:block;border:0">' : 'GPAway'}
          </td>
        </tr>
        <tr>
          <td align="left" style="padding:0 0 18px 0; font-family:${SERIF_FONT}; font-size:24px; line-height:34px; color:#2a2118; font-weight:normal; letter-spacing:3px;">
            ${escapeHtml(title)}
          </td>
        </tr>
        <tr>
          <td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">
            ${escapeHtml(greeting)}
          </td>
        </tr>
        ${innerRows}
        <tr>
          <td align="left" style="padding:36px 0 40px 0; font-family:${SERIF_FONT}; font-size:14px; line-height:26px; color:#5c5040;">
            ${escapeHtml(securityNote)}
          </td>
        </tr>
        <tr>
          <td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#4a3f32; letter-spacing:1px;">
            ${en ? "The GPAway team" : tc ? "GPAway 團隊" : "GPAway 团队"}
          </td>
        </tr>
      </table>
      <!--[if mso]>
      </td></tr></table>
      <![endif]-->
    </td>
  </tr>
</table>

<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%; background-color:#f4efe3;">
  <tr>
    <td align="center" style="padding:26px 24px 34px 24px; background-color:#f4efe3;">
      <!--[if mso]>
      <table role="presentation" width="500" align="center" border="0" cellspacing="0" cellpadding="0"><tr><td>
      <![endif]-->
      <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%; max-width:500px;">
        <tr>
          <td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#6f634b;">
            ${en ? "GPAway is an independent academic planning tool built by Wenzhou-Kean University students. It is not affiliated with or endorsed by Wenzhou-Kean University or Kean University." : tc ? "GPAway 是由溫州肯恩大學學生開發的獨立學業管理工具，與溫州肯恩大學及美國肯恩大學無隸屬關係，未獲校方授權或背書。" : "GPAway 是由温州肯恩大学学生构建、面向本校学生的独立学业管理工具，与温州肯恩大学及美国肯恩大学无隶属关系，未获校方授权或背书。"}
          </td>
        </tr>
        <tr>
          <td align="left" style="padding:8px 0 0 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#6f634b;">
            ${en ? "This automated email was sent by no-reply@gpaway.cn. Please do not reply." : tc ? "此郵件由系統自動傳送（no-reply@gpaway.cn），請勿直接回覆。" : "此邮件由系统自动发送（no-reply@gpaway.cn），请勿直接回复。"}
          </td>
        </tr>
      </table>
      <!--[if mso]>
      </td></tr></table>
      <![endif]-->
    </td>
  </tr>
</table>

</body>
</html>`;
}

/** 生成专业变更验证码通知。 */
function codeRows(token,label='验证码') {
  return `<tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">${escapeHtml(label)}</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`
}

function renderMajorChangeCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认更换专业',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在更换 GPAway 账号的专业。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请回到 GPAway，输入下方验证码以确认此次更换：</td></tr>
    ${codeRows(token)}`,
    {
      preheader: '请回到 GPAway 输入验证码以确认更换专业。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。如果这不是您本人发起的请求，请忽略本邮件，您的专业不会被更改，同时请留意账号安全。'
    }
  );
}

/** 生成删除账号验证码通知。 */
function renderDeleteAccountCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认删除账号',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在删除 GPAway 账号，账号及云端数据将被永久删除，此操作无法撤销。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">如需保留数据，请先在「设置」中导出。确认删除请输入下方验证码：</td></tr>
    ${codeRows(token)}`,
    {
      preheader: '请回到 GPAway 输入验证码以确认删除账号。此操作无法撤销。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。如果这不是您本人发起的请求，请不要输入验证码，您的账号不会被删除。请立即修改密码，并发送邮件至 support@gpaway.cn。'
    }
  );
}

/** 生成管理员验证器授权验证码通知。 */
function renderAdminAuthorizeCodeEmail(email, token) {
  return wrapEmailLayout(
    '管理员操作确认',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在 GPAway 管理后台创建授权。管理员邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 18px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:14px 18px; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#7a2a25; background-color:#f4efe3; border-left:3px solid #7a2a25;"><strong>管理员操作</strong>　此操作仅限管理员本人确认</td></tr>
    <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:1px; line-height:1px; color:#4a3f32;"></td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请回到管理后台，输入下方验证码以确认此次操作：</td></tr>
    ${codeRows(token,'管理员验证码')}`,
    {
      preheader: '管理员操作：请输入验证码以确认创建授权。',
      greeting: '尊敬的管理员：',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。GPAway 团队不会以任何方式向您索取验证码。如果这不是您本人发起的请求，请忽略本邮件，同时请留意账号安全。'
    }
  );
}

const DEFAULT_TEMPLATES = {
  password_changed: {from_address:FROM_NO_REPLY,subject:'GPAway 密码已更新',html_body:wrapEmailLayout('密码已更新','<tr><td>您的账号密码已更改。如非本人操作，请立即重置密码并联系支持团队。</td></tr>',{})},
  account_suspended: {
    display_name: '账号暂停通知',
    from_address: FROM_NO_REPLY,
    subject: '您的账号已被暂停',
    variables: ['email', 'appeal_url'],
    html_body: wrapEmailLayout(
      '您的账号已被暂停',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已被暂停。账号邮箱：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">我们的自动化程序检测到该账号的使用行为违反了 GPAway 的用户协议。账号暂停期间，您将无法继续使用相关服务。</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">如果您认为这是误判，可以提交申诉。请点击下方按钮，在申诉页面填写账号邮箱和申诉理由。</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;"><a href="{{appeal_url}}" style="display:inline-block; padding:8px 20px; background-color:#7a2a25; color:#fcf9f2; font-size:14px; line-height:22px; text-decoration:none; letter-spacing:2px;">提交申诉</a></td></tr>`,
      {
        preheader: '您的 GPAway 账号已被暂停，如有异议可提交申诉。',
        securityNote: '申诉时请勿提供任何密码或验证码。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。'
      }
    )
  },
  appeal_submitted: {
    display_name: '申诉提交通知',
    from_address: FROM_NO_REPLY,
    subject: '已收到您的申诉',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '已收到您的申诉',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">我们已收到您对以下 GPAway 账号的申诉：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">我们会复核您的申诉，处理结果将发送到此邮箱。复核期间，账号将保持暂停状态，您无需重复提交。</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">如果您没有提交过申诉，请发送邮件至 support@gpaway.cn。</td></tr>`,
      { preheader: '我们已收到您的账号申诉，处理结果将通过邮件通知。' }
    )
  },
  appeal_approved: {
    display_name: '申诉通过通知',
    from_address: FROM_NO_REPLY,
    subject: '申诉已通过',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '申诉已通过',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">经复核，我们已通过您对以下 GPAway 账号的申诉：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">此前的暂停决定已被撤销。账号恢复后，我们会另发邮件通知您。对此给您带来的不便，我们深表歉意。</td></tr>`,
      { preheader: '您的账号申诉已通过。' }
    )
  },
  appeal_rejected: {
    display_name: '申诉拒绝通知',
    from_address: FROM_NO_REPLY,
    subject: '申诉未通过',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '申诉未通过',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">经复核，您对以下 GPAway 账号提交的申诉未获通过：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">我们维持此前的暂停决定，该账号将继续保持暂停状态。</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">如果您有新的情况或补充材料，可以发送邮件至 support@gpaway.cn，并写明账号邮箱。</td></tr>`,
      {
        preheader: '您的账号申诉未通过，账号将继续保持暂停。',
        securityNote: '申诉时请勿提供任何密码或验证码。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。'
      }
    )
  },
  account_restored: {
    display_name: '账号恢复通知',
    from_address: FROM_NO_REPLY,
    subject: '账号已恢复',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '账号已恢复',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已恢复正常。账号邮箱：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您现在可以重新登录并继续使用 GPAway。</td></tr>`,
      { preheader: '您的 GPAway 账号已恢复正常。' }
    )
  },
  export_completed: {
    display_name: '数据导出完成通知',
    from_address: FROM_NO_REPLY,
    subject: '数据导出已完成',
    variables: ['email', 'expires_at', 'download_url'],
    html_body: wrapEmailLayout(
      '数据导出已完成',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您申请导出的 GPAway 账号数据已准备好。账号邮箱：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请在下方下载导出文件：</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;"><a href="{{download_url}}" style="display:inline-block; padding:8px 20px; background-color:#7a2a25; color:#fcf9f2; font-size:14px; line-height:22px; text-decoration:none; letter-spacing:2px;">下载数据</a></td></tr>
      <tr><td align="left" style="padding:10px 0 0 0; font-family:${SERIF_FONT}; font-size:13px; line-height:24px; color:#7a6e5a; word-break:break-all;">下载链接将于 {{expires_at}} 失效。</td></tr>`,
      {
        preheader: '您的数据导出文件已准备好，请在有效期内下载。',
        securityNote: '导出文件包含您的个人数据，请妥善保管，请勿转发下载链接。如果这不是您本人的操作，请立即修改密码，并发送邮件至 support@gpaway.cn。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。'
      }
    )
  },
  export_failed: {
    display_name: '数据导出失败通知',
    from_address: FROM_NO_REPLY,
    subject: '数据导出失败',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '数据导出失败',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您申请导出的 GPAway 账号数据未能生成。账号邮箱：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">这可能是系统临时出错导致的。请稍后回到 GPAway，在「设置」中重新申请导出。</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">如果多次失败，请发送邮件至 support@gpaway.cn，并写明账号邮箱。</td></tr>`,
      { preheader: '您的数据导出未能完成，请稍后重试。' }
    )
  },
  account_deleted: {
    display_name: '账号删除完成通知',
    from_address: FROM_NO_REPLY,
    subject: '账号已删除',
    variables: ['email'],
    html_body: wrapEmailLayout(
      '账号已删除',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号及云端数据已按您的请求删除。账号邮箱：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{email}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">此操作无法撤销。如需继续使用 GPAway，您可以使用同一邮箱重新注册新账号，但无法找回已删除的数据。</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">数据与隐私相关问题，请发送邮件至 privacy@gpaway.cn。</td></tr>`,
      {
        preheader: '您的 GPAway 账号已删除。',
        securityNote: '如果这不是您本人的操作，请立即发送邮件至 support@gpaway.cn。GPAway 团队不会以任何方式向您索取密码或验证码，也不会索取您的学校教务账号或密码。'
      }
    )
  },
  terms_updated: {
    display_name: '重要协议更新通知',
    from_address: FROM_NO_REPLY,
    subject: '重要协议更新',
    variables: ['effective_date', 'summary'],
    html_body: wrapEmailLayout(
      '重要协议更新',
      `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">我们更新了 GPAway 的用户协议和免责声明，新条款将于 {{effective_date}} 生效。</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">主要变更如下：</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">{{summary}}</td></tr>
      <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请在生效前查阅完整条款：</td></tr>
      <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;"><a href="https://gpaway.cn/legal/terms" style="display:inline-block; padding:8px 20px; background-color:#7a2a25; color:#fcf9f2; font-size:14px; line-height:22px; text-decoration:none; letter-spacing:2px;">查看完整条款</a></td></tr>
      <tr><td align="left" style="padding:22px 0 0 0; font-family:${SERIF_FONT}; font-size:13px; line-height:24px; color:#7a6e5a;">生效日期之后继续使用 GPAway，即表示您同意更新后的条款。如果您不同意，可以在「设置」中删除账号。</td></tr>`,
      { preheader: 'GPAway 的用户协议和免责声明即将更新，请查阅。' }
    )
  }
};

/** 使用提供的变量渲染邮件模板。 */
function renderTemplateString(template, variables = {}) {
  return String(template || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    if (!Object.hasOwn(variables, key)) return '';
    return escapeHtml(variables[key]);
  });
}

/** 查找并选择本次事务邮件的模板。 */
async function resolveTemplate(env, eventType) {
  const fallback = DEFAULT_TEMPLATES[eventType];
  if (!fallback) throw new Error('Unknown email event type: ' + eventType);
  if (!env) return fallback;
  try {
    const res = await supabaseRest(
      env,
      `/rest/v1/gpaway_email_templates?event_type=eq.${encodeURIComponent(eventType)}&limit=1`
    );
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        return {
          ...fallback,
          from_address: fallback.from_address,
          subject: rows[0].subject || fallback.subject,
          html_body: rows[0].html_body ? require('./legal-sanitizer.cjs')(rows[0].html_body,{
            allowedTags:['p','table','tbody','tr','th','td','a','img','br','strong','div','span','h1','h2','b','em','code'],
            allowedAttributes:{a:['href'],img:['src','alt','width','height'],'*':['align','width','height','cellpadding','cellspacing','border','style']},
            allowedStyles:{'*':{...Object.fromEntries(['font-size','letter-spacing','line-height','padding','margin','color','background-color','font-family','font-weight','text-align','display','width','max-width','border-radius'].map(k=>[k,[/^[\w\s#.,%'"-]+$/]]))}},
            transformTags:{a:(tagName,attribs)=>({tagName,attribs:{...attribs,href:/^(?:https:\/\/(?:privacy\.)?gpaway\.cn\/|\{\{(?:appeal_url|download_url)\}\}$)/.test(attribs.href||'')?attribs.href:''}})},
            allowedSchemes:['https'],allowProtocolRelative:false,allowedIframeHostnames:[]
          }) : fallback.html_body
        };
      }
    }
  } catch {
    // Fall back to built-in template
  }
  return fallback;
}

// Never log message bodies, addresses, tokens, or provider error messages.
function mailError(error) {
  return /^[a-zA-Z0-9_.-]{1,80}$/.test(error?.code || '') ? error.code : 'unconfirmed';
}

async function sendViaAliyunDirectMail(message) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await submitMail(message);
    } catch (error) {
      const transient = error.rejected && (error.status === 429 ||
        ['ServiceUnavailable', 'Throttling', 'Throttling.User'].includes(error.code));
      console.warn('aliyun-dm', mailError(error), error.status || 0, attempt + 1);
      // A timeout might mean the provider accepted the message. Never replay it blindly.
      if (!transient || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * (2 ** attempt) + Math.random() * 300));
    }
  }
}

/** 发送事务邮件并记录事件，供重复发送检查。 */
async function sendAutomatedEmail(env, { eventKey, eventType, to, variables = {}, replyTo, lang }) {
  if (!mailConfigured() || !to) {
    console.error('aliyun-dm configuration missing', eventType);
    return { sent: false, skipped: false, error: 'Missing Aliyun DirectMail configuration' };
  }
  const recipientHash = createHash('sha256').update(String(to).trim().toLowerCase()).digest('hex');
  const table = '/rest/v1/gpaway_email_events';
  const row = table + '?event_key=eq.' + encodeURIComponent(eventKey) + '&recipient_hash=eq.' + recipientHash;
  const tracked = env && eventKey;
  async function finish(body) {
    if (!tracked) return;
    try {
      const res = await supabaseRest(env, row + '&status=eq.sending', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body
      });
      if (!res.ok || !(await res.json()).length) throw new Error();
    } catch {
      console.error('mail event status not saved', eventType, body.status);
    }
  }
  if (tracked) {
    try {
      const claim = await supabaseRest(env, table + '?on_conflict=event_key', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: { event_key: eventKey, event_type: eventType, recipient_hash: recipientHash, status: 'sending' }
      });
      if (!claim.ok) throw new Error();
      if (!(await claim.json()).length) {
        // Only one concurrent caller can reclaim a known rejection.
        const retry = await supabaseRest(env, row + '&status=eq.failed', {
          method: 'PATCH', headers: { Prefer: 'return=representation' }, body: { status: 'sending' }
        });
        if (!retry.ok) throw new Error();
        if (!(await retry.json()).length) return { sent: false, skipped: true };
      }
    } catch {
      console.error('mail event claim unavailable', eventType);
      return { sent: false, skipped: false, error: 'Mail event claim unavailable' };
    }
  }
  let submitted = false;
  try {
    const tpl = eventType==='account_suspended' && variables.ai_reason ? {
      subject:'GPAway 账号暂停通知',
      html_body:wrapEmailLayout('账号已暂停','<p>暂停时间（北京时间） {{suspended_at}}</p><p>暂停原因　{{ai_reason}}</p><p>本次暂停由系统自动执行。如有异议，可<a href="{{appeal_url}}">提交申诉并申请人工复核</a>。请勿发送密码或验证码。</p>',{rawBody:true})
    } : await resolveTemplate(env, eventType);
    const vars = { appeal_url: 'https://gpaway.cn/account/appeal',
      download_url: 'https://privacy.gpaway.cn/portal/history', ...variables };
    const message = { to, from: tpl.from_address || FROM_NO_REPLY, replyTo,
      subject: renderTemplateString(tpl.subject, vars), html: renderTemplateString(tpl.html_body, vars),
      ...require('./mail-copy').localized(eventType,lang || await require('./mail-locale').recipientLang(env,to),vars) };
    submitted = true;
    const data = await sendViaAliyunDirectMail(message);
    await finish({ status: 'sent', resend_id: data.id });
    return { sent: true, skipped: false, id: data.id, provider: 'aliyun-dm' };
  } catch (err) {
    const status = !submitted || err.rejected ? 'failed' : 'unknown';
    await finish({ status });
    console.error('mail event', eventType, status, mailError(err));
    return { sent: false, skipped: false, status: err?.status || 502, error: mailError(err) };
  }
}


/** 向 Resend 提交已渲染的事务邮件。 */
async function sendRawTransactionalEmail({ to, from = FROM_NO_REPLY, replyTo, subject, html, text }) {
  // 全部自动化 no-reply@gpaway.cn 事务邮件统一走阿里云邮件推送，彻底停用 Resend 的 no-reply@gpaway.cn 发送。
  if (isNoReplyAddress(from)) {
    return sendViaAliyunDirectMail({ to, from, replyTo, subject, html, text });
  }

  // 非自动化发信地址（如 support@gpaway.cn / privacy@gpaway.cn 人工回复）仍保留走 Resend 收件箱通道。
  const mailKey = process.env.GPAWAY_RESEND_INBOX_API_KEY || process.env.GPAWAY_RESEND_API_KEY;
  if (!mailKey) throw new Error('Missing Resend inbox API key');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + mailKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      ...(html ? { html } : {}),
      ...(text ? { text } : {})
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error('Email rejected by Resend');
  return res.json().catch(() => ({}));
}

module.exports = {
  FROM_NO_REPLY,
  FROM_SUPPORT,
  FROM_PRIVACY,
  DEFAULT_TEMPLATES,
  mailConfigured,
  signAppealToken,
  verifyAppealToken,
  wrapEmailLayout,
  renderMajorChangeCodeEmail,
  renderDeleteAccountCodeEmail,
  renderAdminAuthorizeCodeEmail,
  renderTemplateString,
  sendViaAliyunDirectMail,
  sendAutomatedEmail,
  sendRawTransactionalEmail
};
