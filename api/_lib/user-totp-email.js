/**
 * 用户端动态验证器（TOTP 2FA）邮件模板模块
 * 严格沿用 api/_lib/email.js 的 wrapEmailLayout 视觉规范（宣纸底色、深红主色、思源宋体/衬线体、品牌页脚与安全提醒）。
 */
const { wrapEmailLayout, sendRawTransactionalEmail, FROM_NO_REPLY } = require('./email');

const SERIF_FONT = "'Times New Roman', Times, 'Songti SC', SimSun, STSong, 'Noto Serif SC', serif";

/**
 * 对邮件变量执行 HTML 实体转义，防止邮件内容注入。
 * @param {string} value 原始字符串
 * @returns {string} 转义后的安全 HTML 文本
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * 渲染「添加动态验证器」6 位邮箱验证码邮件（触发条件：用户在设置页请求添加新的动态验证器）。
 * @param {string} email 用户邮箱
 * @param {string} token 6 位数字验证码
 * @returns {string} 完整邮件 HTML
 */
function renderUserTotpBindCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认添加动态验证器',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在为 GPAway 账号添加新的动态验证器（支持 Okta Verify、Microsoft Authenticator、Google Authenticator 等）。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请回到 GPAway 设置页面，输入下方验证码以继续生成绑定二维码：</td></tr>
    <tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">验证码</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`,
    {
      preheader: '请回到 GPAway 输入验证码以确认添加新的动态验证器。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。GPAway 团队不会以任何方式向您索取密码或验证码。如果这不是您本人发起的请求，请忽略本邮件并尽快修改登录密码。'
    }
  );
}

/**
 * 渲染「关闭登录动态验证」6 位邮箱验证码邮件（触发条件：用户在设置页申请关闭动态验证开关）。
 * @param {string} email 用户邮箱
 * @param {string} token 6 位数字验证码
 * @returns {string} 完整邮件 HTML
 */
function renderUserTotpDisableCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认关闭登录动态验证',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在申请关闭 GPAway 账号的登录动态验证（2FA）保护。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">关闭后登录将不再校验动态验证码。如确认由您本人操作，请输入下方验证码：</td></tr>
    <tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">验证码</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`,
    {
      preheader: '请回到 GPAway 输入验证码以确认关闭登录动态验证。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。如果这不是您本人发起的请求，请勿输入验证码，您的动态验证保护不会关闭，同时请立即修改登录密码。'
    }
  );
}

/**
 * 渲染「登录动态验证备用邮箱验证码」邮件（触发条件：用户在登录页选择“验证器无法使用”）。
 * @param {string} email 用户邮箱
 * @param {string} token 6 位数字验证码
 * @returns {string} 完整邮件 HTML
 */
function renderUserTotpLoginFallbackCodeEmail(email, token) {
  return wrapEmailLayout(
    '登录安全验证码',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在通过备用邮箱验证码完成 GPAway 账号登录验证。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请回到 GPAway 登录页面，输入下方 6 位验证码以完成登录：</td></tr>
    <tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">登录验证码</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`,
    {
      preheader: '请回到 GPAway 输入备用邮箱验证码以完成登录。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。如果这不是您本人正在尝试登录，说明您的密码可能已泄露，请立即修改登录密码并检查账号安全。'
    }
  );
}

/**
 * 渲染「已绑定新的动态验证器」安全通知邮件（触发条件：成功绑定动态验证器后自动发送）。
 * @param {string} email 用户邮箱
 * @param {string} label 验证器名称
 * @param {string} timeStr 北京时间字符串
 * @returns {string} 完整邮件 HTML
 */
function renderUserTotpBoundNoticeEmail(email, label, timeStr) {
  return wrapEmailLayout(
    '已绑定新的动态验证器',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已成功绑定新的动态验证器。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:14px 18px; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#4a3f32; background-color:#f4efe3; border-left:3px solid #7a2a25;">验证器名称：<strong>${escapeHtml(label)}</strong><br>绑定时间：${escapeHtml(timeStr)}</td></tr>
    <tr><td align="left" style="padding:20px 0 0 0; font-family:${SERIF_FONT}; font-size:15px; line-height:26px; color:#4a3f32;">您可在 GPAway「设置 → 动态验证器」中随时开启登录动态验证或管理已绑定的验证器。</td></tr>`,
    {
      preheader: '您的 GPAway 账号已成功绑定新的动态验证器。',
      securityNote: '如果这不是您本人进行的操作，请立即登录 GPAway 修改密码并移除该验证器，同时联系 support@gpaway.cn。'
    }
  );
}

/**
 * 渲染「登录动态验证已关闭」安全通知邮件（触发条件：成功关闭登录动态验证开关后自动发送）。
 * @param {string} email 用户邮箱
 * @param {string} timeStr 北京时间字符串
 * @returns {string} 完整邮件 HTML
 */
function renderUserTotpDisabledNoticeEmail(email, timeStr) {
  return wrapEmailLayout(
    '登录动态验证已关闭',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已关闭登录动态验证（2FA）功能。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:14px 18px; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#7a2a25; background-color:#f4efe3; border-left:3px solid #7a2a25;">操作时间：${escapeHtml(timeStr)}<br>当前状态：登录动态验证已关闭</td></tr>
    <tr><td align="left" style="padding:20px 0 0 0; font-family:${SERIF_FONT}; font-size:15px; line-height:26px; color:#4a3f32;">您已绑定的验证器仍保留在设置中，如需重新启用保护，可在「设置 → 动态验证器」中随时一键开启。</td></tr>`,
    {
      preheader: '您的 GPAway 账号已关闭登录动态验证功能。',
      securityNote: '如果这不是您本人进行的操作，请立即修改登录密码并重新开启登录动态验证，如有疑问请联系 support@gpaway.cn。'
    }
  );
}

/**
 * 发送用户动态验证器相关事务邮件的统一封装。
 * @param {{to: string, subject: string, html: string}} params 收件人、主题与 HTML 正文
 */
async function sendUserTotpEmail({ to, subject, html }) {
  return sendRawTransactionalEmail({
    to,
    from: FROM_NO_REPLY,
    subject,
    html
  });
}

module.exports = {
  renderUserTotpBindCodeEmail,
  renderUserTotpDisableCodeEmail,
  renderUserTotpLoginFallbackCodeEmail,
  renderUserTotpBoundNoticeEmail,
  renderUserTotpDisabledNoticeEmail,
  sendUserTotpEmail
};
