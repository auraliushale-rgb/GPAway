/**
 * 账号暂停申诉接口（GET / POST /api/appeal）
 * 支持通过邮件免登录签名令牌或已登录会话查询暂停状态并提交人工复核申诉。
 */
const { applyCors, getSupabaseEnv, getAuthenticatedUser, supabaseRest, formatBeijingTime } = require('./_lib/supabase');
const { verifyAppealToken, sendAutomatedEmail } = require('./_lib/email');

/**
 * 处理账号暂停申诉查询（GET）与提交（POST）请求。
 * @param {object} request HTTP 请求对象
 * @param {object} response HTTP 响应对象
 */
module.exports = async function appealHandler(request, response) {
  applyCors(request, response, 'GET, POST, OPTIONS');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST, OPTIONS');
    return response.status(405).end();
  }

  if (request.method==='POST' && request.headers.origin!=='https://'+request.headers.host) return response.status(403).json({error:'来源无效'})
  const incoming=request.headers['x-appeal-link']
  const rawToken = request.method==='GET' ? incoming : request.body?.viaLink ? require('./_lib/supabase').parseCookies(request.headers.cookie)['__Host-appeal'] : null
  if(request.body?.viaLink && !rawToken) return response.status(401).json({error:'申诉链接已失效'})
  let user = null;
  let env = null;
  let tokenSuspensionId = null;

  if (typeof rawToken === 'string' && rawToken.trim()) {
    const verified = verifyAppealToken(rawToken.trim());
    if (!verified) {
      return response.status(401).json({ error: '申诉链接无效或已过期，请登录后提交申诉。' });
    }
    env = getSupabaseEnv();
    if (!env) return response.status(503).json({ error: '申诉服务配置未就绪。' });
    const suspLookup = await supabaseRest(
      env,
      `/rest/v1/gpaway_account_suspensions?id=eq.${encodeURIComponent(verified.suspensionId)}&user_id=eq.${encodeURIComponent(verified.userId)}&released_at=is.null&limit=1`
    );
    const suspRow = suspLookup.ok ? (await suspLookup.json())?.[0] : null;
    if (!suspRow) {
      return response.status(409).json({ error: '该账号当前未处于暂停状态或暂停已解除。' });
    }
    if (incoming && request.method==='GET') {
      const digest=require('node:crypto').createHash('sha256').update(rawToken.trim()).digest('hex')
      const used=await supabaseRest(env,'/rest/v1/gpaway_link_claims',{method:'POST',body:{digest}})
      if (!used.ok) return response.status(used.status===409?401:503).json({error:'申诉链接不可用，请登录后提交'})
      response.setHeader('Set-Cookie','__Host-appeal='+encodeURIComponent(rawToken.trim())+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=900')
    }
    user = { id: suspRow.user_id, email: suspRow.email };
    tokenSuspensionId = suspRow.id;
  } else {
    const authResult = await getAuthenticatedUser(request,{allowSuspended:true});
    if (authResult.error) return response.status(authResult.status).json({ error: authResult.error });
    user = authResult.user;
    env = authResult.env;
  }

  try {
    const suspQuery = tokenSuspensionId
      ? `/rest/v1/gpaway_account_suspensions?id=eq.${encodeURIComponent(tokenSuspensionId)}&released_at=is.null&limit=1`
      : `/rest/v1/gpaway_account_suspensions?user_id=eq.${encodeURIComponent(user.id)}&released_at=is.null&order=suspended_at.desc&limit=1`;
    const suspRes = await supabaseRest(env, suspQuery);
    if (!suspRes.ok) throw new Error('Suspension lookup failed');
    const suspensions = await suspRes.json();
    const activeSuspension = suspensions?.[0] || null;

    const appealsRes = await supabaseRest(
      env,
      `/rest/v1/gpaway_appeals?user_id=eq.${encodeURIComponent(user.id)}&select=id,status,suspension_id,created_at,handled_at,decision_reason&order=created_at.desc&limit=5`
    );
    const appeals = appealsRes.ok ? await appealsRes.json() : [];

    if (request.method === 'GET') {
      return response.json({
        viaToken: Boolean(tokenSuspensionId),
        user: { id: user.id, email: user.email },
        suspension: activeSuspension
          ? {
              id: activeSuspension.id,
              suspendedAt: activeSuspension.suspended_at,
              suspendedAtFormatted: formatBeijingTime(activeSuspension.suspended_at)
            }
          : null,
        appeals
      });
    }

    if (!activeSuspension) {
      return response.status(409).json({ error: '当前账号未处于暂停状态，无需提交申诉。' });
    }

    const existingPending = appeals.find(
      item => item.suspension_id === activeSuspension.id && item.status === 'pending'
    );
    if (existingPending) {
      return response.status(409).json({
        error: '您已提交过申诉，正在人工审核中，请勿重复提交。',
        appeal: existingPending
      });
    }

    const rawReason = request.body?.reason;
    const reason = typeof rawReason === 'string' ? rawReason.trim() : '';
    if (reason.length < 10 || reason.length > 4000) {
      return response.status(400).json({ error: '请详细说明申诉原因（10 至 4000 字）。' });
    }

    const insertRes = await supabaseRest(env, '/rest/v1/gpaway_appeals', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        suspension_id: activeSuspension.id,
        user_id: user.id,
        email: user.email,
        suspension_reason: activeSuspension.reason,
        suspended_at: activeSuspension.suspended_at,
        appeal_reason: reason,
        status: 'pending',
        handled_status: 'unprocessed'
      }
    });

    if (insertRes.status === 409) {
      return response.status(409).json({ error: '您已提交过申诉，正在人工审核中，请勿重复提交。' });
    }
    if (!insertRes.ok) throw new Error('Appeal insert failed');
    const createdRows = await insertRes.json();
    const appeal = createdRows?.[0];

    if (appeal) {
      await sendAutomatedEmail(env, {
        eventKey: `appeal_submitted:${appeal.id}`,
        eventType: 'appeal_submitted',
        to: user.email,
        variables: {
          email: user.email,
          appeal_id: appeal.id,
          submitted_at: formatBeijingTime(appeal.created_at),
          suspended_at: formatBeijingTime(activeSuspension.suspended_at),
          appeal_url: 'https://gpaway.cn/account/appeal'
        }
      }).catch(() => {});
    }

    if (rawToken) response.setHeader('Set-Cookie','__Host-appeal=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0')
    return response.status(201).json({ok:true,appeal:{id:appeal.id,status:appeal.status}});
  } catch {
    return response.status(503).json({ error: '申诉服务暂不可用，请稍后重试。' });
  }
};
