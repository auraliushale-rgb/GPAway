const { getSupabaseEnv, supabaseRest } = require('./_lib/supabase');
const { getAdminSession } = require('./_lib/admin-auth');

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const errors = { invalid: [400, '请求参数无效。'], missing: [404, '该验证器已不存在。'], conflict: [409, '记录已变化，请刷新后重试。'] };

/** 管理员查看验证器绑定资料，通过数据库事务关闭或移除并记录审计。 */
module.exports = async function adminAuthenticators(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST');
    return response.status(405).end();
  }
  if (request.headers.host!=='admin.gpaway.cn' || ((request.method==='POST' || request.headers.origin) && request.headers.origin!=='https://admin.gpaway.cn')) {
    return response.status(403).json({ error: '请从管理员后台操作。' });
  }
  if (!request.headers.cookie?.includes('gpaway_admin_session=')) {
    return response.status(401).json({ error: '请先登录管理员后台。' });
  }
  const env = getSupabaseEnv();
  if (!env) return response.status(503).json({ error: '管理服务暂不可用。' });
  try {
    const admin = await getAdminSession(env, request);
    if (!admin || (request.method==='POST' && !(Date.parse(admin.created_at)>Date.now()-300000))) return response.status(401).json({ error: '管理员会话已失效。' });
    if (request.method === 'GET') {
      const offset = Number(request.query?.offset || 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) {
        return response.status(400).json({ error: '页码无效。' });
      }
      const result = await supabaseRest(env, '/rest/v1/rpc/gpaway_admin_list_authenticators', {
        method: 'POST', body: { p_offset: offset }
      });
      if (!result.ok) throw new Error('list failed');
      const rows = await result.json();
      return response.json({ rows: rows.slice(0, 50), hasMore: rows.length > 50 });
    }
    const { userId, operation, id, expectedAt, reason } = request.body || {};
    if (typeof userId !== 'string' || !uuid.test(userId) || !['disable','remove'].includes(operation) ||
        (operation === 'remove' && (typeof id !== 'string' || !uuid.test(id))) ||
        typeof expectedAt !== 'string' || !Number.isFinite(Date.parse(expectedAt)) ||
        typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 240) {
      return response.status(400).json({ error: '请填写有效的操作原因并确认目标。' });
    }
    const result = await supabaseRest(env, '/rest/v1/rpc/gpaway_admin_manage_authenticator', {
      method: 'POST', body: {
        p_admin_id: admin.admin_id, p_user_id: userId, p_operation: operation,
        p_authenticator_id: operation === 'remove' ? id : null, p_expected_at: expectedAt, p_reason: reason.trim()
      }
    });
    if (!result.ok) throw new Error('operation failed');
    const outcome = await result.json();
    if (outcome === 'ok' || outcome === 'unchanged') return response.json({ ok: true });
    const [status, error] = errors[outcome] || [503, '操作未完成。'];
    return response.status(status).json({ error });
  } catch {
    return response.status(503).json({ error: '验证器管理暂不可用，请重试。' });
  }
};
