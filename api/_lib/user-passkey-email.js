/**
 * 用户端通行密钥（Passkey）自动化事务邮件模板模块（简体中文基础版；英文与繁体由 mail-copy.js 渲染）
 * 严格沿用 api/_lib/email.js 的 wrapEmailLayout 视觉规范（#fcf9f2 宣纸底色、#7a2a25 深红主色、衬线体与 no-reply@gpaway.cn 发信人）。
 */
const { wrapEmailLayout } = require('./email');

const SERIF_FONT = "'Tinos', 'Noto Serif SC', serif";

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderUserPasskeyBindCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认设置通行密钥',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在为 GPAway 账号设置或重置通行密钥。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">请回到 GPAway 设置页面，输入下方验证码以继续创建通行密钥：</td></tr>
    <tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">验证码</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`,
    {
      preheader: '请回到 GPAway 输入验证码以确认设置或重置通行密钥。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。如果这不是您本人发起的请求，请忽略本邮件并尽快修改登录密码，同时联系 support@gpaway.cn。'
    }
  );
}

function renderUserPasskeyDisableCodeEmail(email, token) {
  return wrapEmailLayout(
    '确认关闭通行密钥登录',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您正在申请关闭 GPAway 账号的通行密钥登录功能。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:0 0 36px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">关闭后将无法使用通行密钥快捷登录。如确认由您本人操作，请输入下方验证码：</td></tr>
    <tr><td align="left" style="padding:0 0 4px 0; font-family:${SERIF_FONT}; font-size:12px; line-height:20px; color:#8f7d5a; letter-spacing:4px;">验证码</td></tr>
    <tr><td align="left" style="padding:0; font-family:${SERIF_FONT}; font-size:38px; line-height:54px; color:#7a2a25; letter-spacing:6px;">${escapeHtml(token)}</td></tr>`,
    {
      preheader: '请回到 GPAway 输入验证码以确认关闭通行密钥登录。',
      securityNote: '验证码 5 分钟内有效，请勿将验证码转发或告知任何人。如果这不是您本人发起的请求，请勿输入验证码并尽快修改登录密码。'
    }
  );
}

function renderUserPasskeyBoundNoticeEmail(email, timeStr) {
  return wrapEmailLayout(
    '已设置新的通行密钥',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已成功设置新的通行密钥，原有通行密钥（如有）已同时失效。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:14px 18px; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#4a3f32; background-color:#f4efe3; border-left:3px solid #7a2a25;">设置时间：${escapeHtml(timeStr)}<br>当前状态：通行密钥登录已开启</td></tr>
    <tr><td align="left" style="padding:20px 0 0 0; font-family:${SERIF_FONT}; font-size:15px; line-height:26px; color:#4a3f32;">请务必妥善离线保存系统签发的备用恢复码，以便在无法验证时恢复访问。您可在 GPAway「设置 → 通行密钥」中随时开启、关闭或重置。</td></tr>`,
    {
      preheader: '您的 GPAway 账号已成功设置新的通行密钥。',
      securityNote: '如果这不是您本人进行的操作，请立即登录 GPAway 修改密码并联系 support@gpaway.cn 说明情况。'
    }
  );
}

function renderUserPasskeyDisabledNoticeEmail(email, timeStr) {
  return wrapEmailLayout(
    '通行密钥登录已关闭',
    `<tr><td align="left" style="padding:0 0 6px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#4a3f32;">您的 GPAway 账号已关闭通行密钥登录功能。账号邮箱：</td></tr>
    <tr><td align="left" style="padding:0 0 22px 0; font-family:${SERIF_FONT}; font-size:16px; line-height:28px; color:#2a2118; word-break:break-all;">${escapeHtml(email)}</td></tr>
    <tr><td align="left" style="padding:14px 18px; font-family:${SERIF_FONT}; font-size:14px; line-height:24px; color:#7a2a25; background-color:#f4efe3; border-left:3px solid #7a2a25;">操作时间：${escapeHtml(timeStr)}<br>当前状态：通行密钥登录已关闭</td></tr>
    <tr><td align="left" style="padding:20px 0 0 0; font-family:${SERIF_FONT}; font-size:15px; line-height:26px; color:#4a3f32;">您已设置的通行密钥仍保留在设置中，如需重新启用保护，可在「设置 → 通行密钥」中随时一键开启。</td></tr>`,
    {
      preheader: '您的 GPAway 账号已关闭通行密钥登录功能。',
      securityNote: '如果这不是您本人进行的操作，请立即修改登录密码并重新开启通行密钥登录，如有疑问请联系 support@gpaway.cn。'
    }
  );
}

module.exports = {
  renderUserPasskeyBindCodeEmail,
  renderUserPasskeyDisableCodeEmail,
  renderUserPasskeyBoundNoticeEmail,
  renderUserPasskeyDisabledNoticeEmail
};
