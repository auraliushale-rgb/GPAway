const getAuthenticatedUser=require('./_lib/portal-user');
const { applyCors, getAuthenticatedUser:baseAuth, supabaseRest, formatBeijingTime } = require('./_lib/supabase');
const { privacyVerificationRequired } = require('./_lib/privacy-verification');

/** 识别登录日志的设备、操作系统及浏览器类型。 */
function parseUserAgent(rawUa) {
  const ua = String(rawUa || '').trim();
  if (!ua) return { device: '未记录', browser: '未记录' };

  let device = '桌面设备';
  if (/iPhone/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[._](\d+)/i);
    device = m ? `iPhone (iOS ${m[1]}.${m[2]})` : 'iPhone (iOS)';
  } else if (/iPad/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[._](\d+)/i);
    device = m ? `iPad (iPadOS ${m[1]}.${m[2]})` : 'iPad (iPadOS)';
  } else if (/Android/i.test(ua)) {
    const ver = ua.match(/Android\s+([\d.]+)/i)?.[1];
    const modelMatch = ua.match(/;\s*([^;)]+?)\s+Build\//i);
    const model = modelMatch ? modelMatch[1].trim() : '';
    const isTablet = !/Mobile/i.test(ua);
    const base = model || (isTablet ? 'Android 平板' : 'Android 手机');
    device = ver ? `${base} (Android ${ver})` : base;
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    const m = ua.match(/Mac OS X\s+(\d+)[._](\d+)/i);
    device = m ? `Mac (macOS ${m[1]}.${m[2]})` : 'Mac (macOS)';
  } else if (/Windows NT 10\.0/i.test(ua)) {
    device = 'Windows 10/11 PC';
  } else if (/Windows NT 6\.3/i.test(ua)) {
    device = 'Windows 8.1 PC';
  } else if (/Windows NT 6\.1/i.test(ua)) {
    device = 'Windows 7 PC';
  } else if (/Windows/i.test(ua)) {
    device = 'Windows PC';
  } else if (/CrOS/i.test(ua)) {
    device = 'Chromebook';
  } else if (/Linux/i.test(ua)) {
    device = 'Linux 桌面';
  }

  let browser = '未知浏览器';
  const verOf = (re) => {
    const m = ua.match(re);
    return m ? m[1].split('.')[0] : '';
  };
  if (/MicroMessenger/i.test(ua)) {
    const v = verOf(/MicroMessenger\/([\d.]+)/i);
    browser = v ? `微信内置浏览器 ${v}` : '微信内置浏览器';
  } else if (/QQBrowser|MQQBrowser/i.test(ua)) {
    browser = 'QQ 浏览器';
  } else if (/Quark/i.test(ua)) {
    browser = '夸克浏览器';
  } else if (/UCBrowser/i.test(ua)) {
    browser = 'UC 浏览器';
  } else if (/EdgA?|EdgiOS/i.test(ua)) {
    const v = verOf(/Edg(?:A|iOS)?\/([\d.]+)/i);
    browser = v ? `Microsoft Edge ${v}` : 'Microsoft Edge';
  } else if (/OPR|Opera/i.test(ua)) {
    const v = verOf(/(?:OPR|Opera)\/([\d.]+)/i);
    browser = v ? `Opera ${v}` : 'Opera';
  } else if (/Firefox|FxiOS/i.test(ua)) {
    const v = verOf(/(?:Firefox|FxiOS)\/([\d.]+)/i);
    browser = v ? `Firefox ${v}` : 'Firefox';
  } else if (/CriOS/i.test(ua)) {
    const v = verOf(/CriOS\/([\d.]+)/i);
    browser = v ? `Google Chrome ${v}` : 'Google Chrome';
  } else if (/Chrome/i.test(ua) && !/Chromium/i.test(ua)) {
    const v = verOf(/Chrome\/([\d.]+)/i);
    browser = v ? `Google Chrome ${v}` : 'Google Chrome';
  } else if (/Safari/i.test(ua)) {
    const v = verOf(/Version\/([\d.]+)/i);
    browser = v ? `Safari ${v}` : 'Safari';
  }

  return { device, browser };
}

/** 返回当前账号有权访问的登录历史。 */
module.exports = async function accountLoginLog(request, response) {
  applyCors(request, response, 'POST, OPTIONS');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST, OPTIONS');
    return response.status(405).end();
  }

  const auth = await getAuthenticatedUser(request);
  if (auth.error) return response.status(auth.status).json({ error: auth.error });

  try {
    if (await privacyVerificationRequired(request, auth)) {
      return response.status(403).json({ error: '请先完成动态验证。' });
    }
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const result = await supabaseRest(auth.env,
      '/rest/v1/gpaway_login_logs?select=created_at,event_type,provider,ip_address,location,user_agent'
      + '&user_id=eq.' + encodeURIComponent(auth.user.id) + '&created_at=gte.' + encodeURIComponent(since) + '&order=created_at.desc,id.desc&limit=50');
    if (!result.ok) throw new Error('Login log unavailable');
    const records = await result.json();
    return response.json({
      entries: records.map(record => ({
        time: formatBeijingTime(record.created_at),
        event: record.event_type === 'register' ? '注册并登录' : '账号登录',
        provider: ({ google: 'Google 登录', apple: 'Apple 登录', microsoft: 'Microsoft 登录',
          email: '邮箱登录', password: '邮箱登录' })[record.provider] || '未知方式',
        ip: record.ip_address,
        city: record.location,
        ...parseUserAgent(record.user_agent)
      }))
    });
  } catch {
    return response.status(503).json({ error: '暂时无法读取账号日志，请稍后重试。' });
  }
};
