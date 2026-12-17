// Generate the exact HTML used by Auth and optionally apply it via the management API.
const fs = require('node:fs');
const path = require('node:path');
const { wrapEmailLayout } = require('../api/_lib/email');
const project = 'rnjjntlaschljwdhihrk';
const address = 'no-reply@gpaway.cn';
const endpoint = 'https://api.supabase.com/v1/projects/' + project + '/config/auth';
const definitions = {
  confirmation: ['确认注册 GPAway', '请返回创建账号页面，输入以下验证码，完成邮箱验证。'],
  magic_link: ['GPAway 登录验证码', '请返回登录或身份验证页面，输入以下验证码。'],
  recovery: ['重置 GPAway 密码', '请返回找回密码页面，输入以下验证码，再设置新密码。'],
  email_change: ['确认更换邮箱', '请在更换邮箱页面输入验证码。原邮箱收到的验证码请填入「原邮箱验证码」，新邮箱收到的请填入「新邮箱验证码」。'],
  reauthentication: ['确认您的身份', '请返回验证页面，输入以下验证码以继续本次操作。']
};
const config = {};
for (const [key, [title, intro]] of Object.entries(definitions)) {
  const body = '<p style="margin:0 0 26px">' + intro + '</p>' +
    '<div style="font-size:12px;color:#8f7d5a;letter-spacing:4px">验证码</div>' +
    '<div style="font-family:Georgia,serif;font-size:36px;line-height:54px;color:#7a2a25;letter-spacing:5px">{{ .Token }}</div>';
  config['mailer_subjects_' + key] = title;
  config['mailer_templates_' + key + '_content'] = wrapEmailLayout(title.replace('GPAway', '').trim(), body, {
    brandLogo: true,
    rawBody: true, securityNote: '验证码仅供您本人使用，请勿转发或告知他人。若非本人操作，请忽略此邮件。'
  });
}
async function main() {
  if (process.argv.includes('--generate')) {
    for (const key of Object.keys(definitions)) {
      const file = 'gpaway-' + (key === 'magic_link' ? 'login' : key.replaceAll('_','-')) + '.html';
      fs.writeFileSync(path.join(__dirname, '../supabase/templates', file), config['mailer_templates_' + key + '_content']);
    }
    return;
  }
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw Error('Missing SUPABASE_ACCESS_TOKEN');
  async function request(body) {
    const response = await fetch(endpoint, {
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      method: body ? 'PATCH' : 'GET', body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw Error('Auth configuration HTTP ' + response.status);
    return response.json();
  }
  const current = await request();
  const smtp = { smtp_host: 'smtpdm.aliyun.com', smtp_port: '465', smtp_user: address,
    smtp_admin_email: address, smtp_sender_name: 'GPAway' };
  const same = (obj, settings) => Object.entries(settings).every(([k,v]) => String(obj[k]) === String(v));
  console.log({ smtpMatches: same(current,smtp), hookEnabled: current.hook_send_email_enabled,
    otpLength: current.mailer_otp_length, templatesMatch: same(current, config) });
  if (!process.argv.includes('--apply')) return;
  if (current.hook_send_email_enabled || current.mailer_autoconfirm !== false) throw Error('Review Auth hook or automatic confirmation first');
  const desired = { ...config, mailer_otp_length: 6 };
  if (process.env.GPAWAY_ALIYUN_SMTP_PASSWORD) {
    Object.assign(desired, smtp, { smtp_pass: process.env.GPAWAY_ALIYUN_SMTP_PASSWORD });
  } else if (!same(current, smtp)) throw Error('Missing GPAWAY_ALIYUN_SMTP_PASSWORD');
  await request(desired);
  delete desired.smtp_pass;
  if (!same(await request(), desired)) throw Error('Auth settings read-back mismatch');
  console.log('Verified Auth templates and SMTP settings');
}
if (require.main === module) main().catch(err => { console.error(err.message); process.exitCode = 1; });
module.exports = { config };
