/**
 * 管理员首页成本与资源仪表盘数据聚合（api/_lib/admin-metrics.js）
 * 聚合 Supabase 免费额度、DeepSeek 账户实时余额与调用成本、Vercel 部署/流量/函数调用、
 * 阿里云邮件推送与 Resend 免费额度。单源失败互不阻塞，内置 60 秒内存缓存。
 */
const { supabaseRest } = require('./supabase');

const CACHE_TTL_MS = 60_000;
let metricsCache = { at: 0, data: null };

function getShanghaiMonthStartMs(nowMs = Date.now()) {
  const sh = new Date(nowMs + 8 * 3600_000);
  const y = sh.getUTCFullYear();
  const m = String(sh.getUTCMonth() + 1).padStart(2, '0');
  return Date.parse(`${y}-${m}-01T00:00:00+08:00`);
}

function getShanghaiTodayStartMs(nowMs = Date.now()) {
  const sh = new Date(nowMs + 8 * 3600_000);
  const day = sh.toISOString().slice(0, 10);
  return Date.parse(`${day}T00:00:00+08:00`);
}

async function fetchDeepSeekBalance() {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) return { configured: false, available: false, balances: [] };
  try {
    const res = await fetch('https://api.deepseek.com/user/balance', {
      headers: { Authorization: 'Bearer ' + apiKey },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return { configured: true, available: false, error: 'http_' + res.status, balances: [] };
    const data = await res.json();
    const infos = Array.isArray(data?.balance_infos) ? data.balance_infos : [];
    return {
      configured: true,
      available: Boolean(data?.is_available),
      balances: infos.map(b => ({
        currency: String(b.currency || 'CNY'),
        total: Number(b.total_balance ?? 0),
        granted: Number(b.granted_balance ?? 0),
        toppedUp: Number(b.topped_up_balance ?? 0)
      }))
    };
  } catch {
    return { configured: true, available: false, error: 'timeout', balances: [] };
  }
}

async function fetchVercelMetrics() {
  const token = (process.env.GPAWAY_VERCEL_API_TOKEN || process.env.VERCEL_API_TOKEN || '').trim();
  const teamId = (process.env.GPAWAY_VERCEL_TEAM_ID || 'team_Hq0vbQQ40wruhhHQCeptSxRV').trim();
  const projectId = (process.env.GPAWAY_VERCEL_PROJECT_ID || 'prj_lSJSlTZjmrYN1WhhgpknzRL6qHys').trim();
  const limits = {
    fastDataTransferBytes: 100 * 1024 * 1024 * 1024,
    functionInvocations: 1_000_000,
    deploymentsDaily: 100
  };
  if (!token) {
    return {
      configured: false,
      limits,
      deployments: null,
      bandwidthBytes: null,
      functionInvocations: null,
      consoleUrl: 'https://vercel.com/dashboard/usage'
    };
  }
  const monthStartMs = getShanghaiMonthStartMs();
  const todayStartMs = getShanghaiTodayStartMs();
  const headers = { Authorization: 'Bearer ' + token };
  let deployments = null;
  let bandwidthBytes = null;
  let functionInvocations = null;

  try {
    const depUrl = `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(projectId)}&teamId=${encodeURIComponent(teamId)}&since=${monthStartMs}&limit=100`;
    const depRes = await fetch(depUrl, { headers, signal: AbortSignal.timeout(6000) });
    if (depRes.ok) {
      const data = await depRes.json();
      const list = Array.isArray(data?.deployments) ? data.deployments : [];
      const todayCount = list.filter(d => Number(d.created || d.createdAt || 0) >= todayStartMs).length;
      const latest = list[0] || null;
      deployments = {
        today: todayCount,
        month: list.length,
        capped: list.length >= 100,
        latestState: latest?.readyState || latest?.state || null,
        latestAt: latest?.created || latest?.createdAt || null
      };
    }
  } catch {
    deployments = null;
  }

  // Optional usage query (may return 403/404 depending on token scope or plan)
  try {
    const fromIso = encodeURIComponent(new Date(monthStartMs).toISOString());
    const toIso = encodeURIComponent(new Date().toISOString());
    const usageUrl = `https://api.vercel.com/v1/usage?teamId=${encodeURIComponent(teamId)}&from=${fromIso}&to=${toIso}`;
    const uRes = await fetch(usageUrl, { headers, signal: AbortSignal.timeout(6000) });
    if (uRes.ok) {
      const uData = await uRes.json();
      const fdt = Number(uData?.fastDataTransfer?.bytes ?? uData?.bandwidth?.bytes ?? NaN);
      const inv = Number(uData?.serverlessFunctionExecution?.invocations ?? uData?.functionInvocations ?? NaN);
      if (Number.isFinite(fdt)) bandwidthBytes = fdt;
      if (Number.isFinite(inv)) functionInvocations = inv;
    }
  } catch {
    // Keep deployments data even if usage endpoint is unavailable for this token scope
  }

  return {
    configured: true,
    limits,
    deployments,
    bandwidthBytes,
    functionInvocations,
    consoleUrl: 'https://vercel.com/dashboard/usage'
  };
}

async function fetchResendReceivedMonthCount() {
  const mailKey = (process.env.GPAWAY_RESEND_INBOX_API_KEY || process.env.GPAWAY_RESEND_API_KEY || '').trim();
  if (!mailKey) return null;
  try {
    const monthStartMs = getShanghaiMonthStartMs();
    const res = await fetch('https://api.resend.com/emails/receiving?limit=100', {
      headers: { Authorization: 'Bearer ' + mailKey },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return null;
    const payload = await res.json();
    const list = Array.isArray(payload?.data) ? payload.data : [];
    return {
      month: list.filter(item => Date.parse(item?.created_at || 0) >= monthStartMs).length,
      total: list.length
    };
  } catch {
    return null;
  }
}

async function getAdminCostDashboard(env, { force = false } = {}) {
  if (!force && metricsCache.data && Date.now() - metricsCache.at < CACHE_TTL_MS) {
    return { ...metricsCache.data, cached: true };
  }

  const [dbRes, deepseek, vercel, resendReceived] = await Promise.all([
    supabaseRest(env, '/rest/v1/rpc/gpaway_admin_cost_dashboard', { method: 'POST', body: {} }),
    fetchDeepSeekBalance(),
    fetchVercelMetrics(),
    fetchResendReceivedMonthCount()
  ]);

  if (!dbRes.ok) {
    throw new Error('cost_dashboard_rpc_failed');
  }
  const db = await dbRes.json();

  const data = {
    ok: true,
    generatedAt: db?.generated_at || new Date().toISOString(),
    cached: false,
    supabase: db?.supabase || null,
    ai: {
      ...(db?.ai || {}),
      balance: deepseek
    },
    vercel,
    email: {
      ...(db?.email || {}),
      resend_received_month: resendReceived?.month ?? null,
      resend_received_total: resendReceived?.total ?? null
    },
    accounts: db?.accounts || null
  };

  metricsCache = { at: Date.now(), data };
  return data;
}

module.exports = { getAdminCostDashboard };
