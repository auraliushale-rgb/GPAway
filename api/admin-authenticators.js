const { getSupabaseEnv, supabaseRest } = require('./_lib/supabase');
const { getAdminSession } = require('./_lib/admin-auth');

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const errors = { invalid: [400, '请求参数无效。'], missing: [404, '目标记录已不存在。'], conflict: [409, '记录已变化，请刷新后重试。'] };

/** 管理员查看与管理动态验证器（TOTP）及通行密钥（Passkey），通过数据库事务记录审计。 */
module.exports = async function adminAuthenticators(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST');
    return response.status(405).end();
  }
  if (request.headers.host !== 'admin.gpaway.cn' || ((request.method === 'POST' || request.headers.origin) && request.headers.origin !== 'https://admin.gpaway.cn')) {
    return response.status(403).json({ error: '请从管理员后台操作。' });
  }
  if (!request.headers.cookie?.includes('gpaway_admin_session=')) {
    return response.status(401).json({ error: '请先登录管理员后台。' });
  }
  const env = getSupabaseEnv();
  if (!env) return response.status(503).json({ error: '管理服务暂不可用。' });
  try {
    const admin = await getAdminSession(env, request);
    if (!admin) return response.status(401).json({ error: '管理员登录已失效，请刷新页面并重新登录。本次操作未执行。' });

    if (request.method === 'GET') {
      const offset = Number(request.query?.offset || 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) {
        return response.status(400).json({ error: '页码无效。' });
      }
      if (request.query?.type === 'passkeys') {
        const result = await supabaseRest(env, '/rest/v1/rpc/gpaway_admin_list_passkeys', {
          method: 'POST', body: { p_offset: offset }
        });
        if (!result.ok) throw new Error('passkey list failed');
        const rows = await result.json();
        return response.json({ rows: rows.slice(0, 50), nextOffset: offset + 50, hasMore: rows.length > 50 });
      }
      const result = await supabaseRest(env, '/rest/v1/rpc/gpaway_admin_list_authenticators', {
        method: 'POST', body: { p_offset: offset }
      });
      if (!result.ok) throw new Error('list failed');
      const rows = await result.json();
      return response.json({ rows: rows.slice(0, 50), hasMore: rows.length > 50 });
    }

    if (request.body?.target === 'passkey') {
      const { userId, operation, id, reason } = request.body || {};
      if (typeof userId !== 'string' || !uuid.test(userId) || !['disable', 'remove'].includes(operation) ||
          (id !== undefined && id !== null && id !== '' && (typeof id !== 'string' || !uuid.test(id))) ||
          typeof reason !== 'string' || reason.trim().length < 1 || reason.trim().length > 300) {
        return response.status(400).json({ error: '请填写有效的操作原因并确认目标通行密钥。' });
      }
      const result = await supabaseRest(env, '/rest/v1/rpc/gpaway_admin_manage_passkey', {
        method: 'POST', body: {
          p_admin_id: admin.admin_id,
          p_user_id: userId,
          p_operation: operation,
          p_passkey_id: id || null,
          p_reason: reason.trim()
        }
      });
      if (!result.ok) throw new Error('passkey operation failed');
      const outcome = await result.json();
      if (outcome === 'ok' || outcome === 'unchanged') return response.json({ ok: true });
      const [status, error] = errors[outcome] || [503, '操作未完成。'];
      return response.status(status).json({ error });
    }

    const { userId, operation, id, expectedAt, reason } = request.body || {};
    if (typeof userId !== 'string' || !uuid.test(userId) || !['disable', 'remove'].includes(operation) ||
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
    return response.status(503).json({ error: '安全凭据管理暂不可用，请重试。' });
  }
};
