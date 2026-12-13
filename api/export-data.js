const { privacyVerificationRequired } = require('./_lib/privacy-verification');
const { applyCors, getSupabaseEnv, getAuthenticatedUser, supabaseRest, formatBeijingTime } = require('./_lib/supabase');
const { sendAutomatedEmail, signExportToken, verifyExportToken } = require('./_lib/email');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = 'gpaway-exports';
const EXPORT_TTL_DAYS = 7;

/** 渲染免登录邮件下载链接失效或异常时的友好中文提示页面 HTML。 */
function renderDownloadNoticeHtml(title, message) {
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · GPAway</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fcf9f2;color:#2a2118;font-family:'Noto Serif SC',serif;padding:24px;}main{max-width:440px;width:100%;padding:32px 28px;border:1px solid #e5dcc8;background:#fffdf8;}h1{margin:0 0 12px;font-size:22px;font-weight:normal;}p{margin:0 0 20px;font-size:15px;line-height:1.75;color:#5c5040;}a{display:inline-block;padding:8px 18px;background:#7a2a25;color:#fcf9f2;text-decoration:none;font-size:14px;}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(message)}</p><a href="https://privacy.gpaway.cn/portal/history">前往隐私门户</a></main></body></html>`;
}

/** 为已生成的导出压缩包向 Supabase Storage 申请 15 分钟有效的签名下载直链。 */
async function createSignedDownloadUrl(env, item) {
  const signRes = await fetch(
    new URL(`/storage/v1/object/sign/${BUCKET}/${item.storage_path}`, env.url),
    {
      method: 'POST',
      headers: {
        apikey: env.serviceKey,
        Authorization: 'Bearer ' + env.serviceKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ expiresIn: 900, download: `gpaway-export-${item.id.slice(0, 8)}.json` }),
      signal: AbortSignal.timeout(10000)
    }
  );
  if (!signRes.ok) throw new Error('Signed URL failed');
  const signed = await signRes.json();
  const signedUrl = signed?.signedURL
    ? new URL('/storage/v1' + signed.signedURL, env.url).href
    : null;
  if (!signedUrl) throw new Error('Missing signedURL');
  return signedUrl;
}

/** 汇总用户账号信息、学业课程状态、申诉与协议同意记录，生成 JSON 归档并上传至私有存储桶。 */
async function generateExportArchive(env, exportRow, user) {
  const [stateRes, consentsRes, suspensionsRes, appealsRes] = await Promise.all([
    supabaseRest(env, `/rest/v1/gpaway_account_state?user_id=eq.${encodeURIComponent(user.id)}&limit=1`),
    supabaseRest(env, `/rest/v1/gpaway_agreement_consents?user_id=eq.${encodeURIComponent(user.id)}&order=accepted_at.desc`),
    supabaseRest(env, `/rest/v1/gpaway_account_suspensions?user_id=eq.${encodeURIComponent(user.id)}&order=suspended_at.desc`),
    supabaseRest(env, `/rest/v1/gpaway_appeals?user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc`)
  ]);

  const stateRows = stateRes.ok ? await stateRes.json() : [];
  const consentRows = consentsRes.ok ? await consentsRes.json() : [];
  const suspensionRows = suspensionsRes.ok ? await suspensionsRes.json() : [];
  const appealRows = appealsRes.ok ? await appealsRes.json() : [];

  const bundle = {
    schema: 'gpaway.export.v2',
    exportedAt: new Date().toISOString(),
    account: {
      userId: user.id,
      email: user.email,
      createdAt: user.created_at || null
    },
    academicState: stateRows?.[0]?.state || null,
    academicStateRevision: stateRows?.[0]?.revision || null,
    academicStateUpdatedAt: stateRows?.[0]?.updated_at || null,
    agreementConsents: consentRows,
    suspensions: suspensionRows.map(s => ({
      id: s.id,
      reason: s.reason,
      suspendedAt: s.suspended_at,
      releasedAt: s.released_at
    })),
    appeals: appealRows.map(a => ({
      id: a.id,
      status: a.status,
      reason: a.appeal_reason,
      createdAt: a.created_at,
      decisionReason: a.decision_reason || null
    }))
  };

  const storagePath = `${user.id}/${exportRow.id}.json`;
  const uploadRes = await fetch(new URL(`/storage/v1/object/${BUCKET}/${storagePath}`, env.url), {
    method: 'POST',
    headers: {
      apikey: env.serviceKey,
      Authorization: 'Bearer ' + env.serviceKey,
      'Content-Type': 'application/json',
      'x-upsert': 'true'
    },
    body: JSON.stringify(bundle, null, 2),
    signal: AbortSignal.timeout(15000)
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => 'Storage upload failed');
    throw new Error('私有存储写入失败: ' + errText.slice(0, 120));
  }

  const completedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + EXPORT_TTL_DAYS * 86400 * 1000).toISOString();

  await supabaseRest(env, `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportRow.id)}`, {
    method: 'PATCH',
    body: {
      status: 'completed',
      storage_path: storagePath,
      completed_at: completedAt,
      expires_at: expiresAt,
      error_message: null
    }
  });

  const dlToken = signExportToken(user.id, exportRow.id, EXPORT_TTL_DAYS * 86400 * 1000);
  const downloadUrl = dlToken
    ? `https://privacy.gpaway.cn/api/export-data?action=download&id=${encodeURIComponent(exportRow.id)}&token=${encodeURIComponent(dlToken)}`
    : 'https://privacy.gpaway.cn/portal/history';

  await sendAutomatedEmail(env, {
    eventKey: `export_completed:${exportRow.id}`,
    eventType: 'export_completed',
    to: user.email,
    variables: {
      email: user.email,
      export_id: exportRow.id,
      completed_at: formatBeijingTime(completedAt),
      expires_at: formatBeijingTime(expiresAt),
      download_url: downloadUrl,
      export_url: 'https://gpaway.cn/account/export'
    }
  }).catch(() => {});

  return { storagePath, completedAt, expiresAt };
}

/** 数据导出主接口：支持邮件签名直链免密下载（GET）、导出历史查询（GET）与发起新导出请求（POST）。 */
module.exports = async function exportDataHandler(request, response) {
  applyCors(request, response, 'GET, POST, OPTIONS');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST, OPTIONS');
    return response.status(405).end();
  }

  // 支持来自 export_completed 通知邮件的 7 天免密签名直链下载
  if (
    request.method === 'GET' &&
    request.query?.action === 'download' &&
    typeof request.query?.token === 'string' &&
    request.query.token.trim()
  ) {
    const verified = verifyExportToken(request.query.token);
    const queryId = typeof request.query?.id === 'string' ? request.query.id : '';
    if (!verified || (queryId && queryId !== verified.exportId)) {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.status(410).send(renderDownloadNoticeHtml('下载链接无效或已过期', '该下载链接已失效，请前往隐私门户重新发起数据导出。'));
    }
    const env = getSupabaseEnv();
    if (!env) {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.status(503).send(renderDownloadNoticeHtml('服务暂不可用', '数据导出服务暂不可用，请稍后再试。'));
    }
    try {
      const lookup = await supabaseRest(
        env,
        `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(verified.exportId)}&user_id=eq.${encodeURIComponent(verified.userId)}&limit=1`
      );
      if (!lookup.ok) throw new Error('Lookup failed');
      const rows = await lookup.json();
      const item = rows?.[0];
      if (!item || item.status !== 'completed' || !item.storage_path) {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.status(404).send(renderDownloadNoticeHtml('导出文件不存在', '该导出记录不存在或文件尚未生成完成。'));
      }
      if (item.handled_note === 'rejected') {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.status(403).send(renderDownloadNoticeHtml('导出请求已拒绝', '该数据导出请求已被管理员拒绝，当前无法下载。'));
      }
      if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        return response.status(410).send(renderDownloadNoticeHtml('下载链接已过期', '该导出文件已超过 7 天有效期，请重新发起导出请求。'));
      }
      const signedUrl = await createSignedDownloadUrl(env, item);
      response.writeHead(302, { Location: signedUrl, 'Cache-Control': 'no-store' });
      return response.end();
    } catch {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.status(503).send(renderDownloadNoticeHtml('下载失败', '获取导出文件失败，请稍后重试或前往隐私门户下载。'));
    }
  }

  const authResult = await getAuthenticatedUser(request);
  if (authResult.error) return response.status(authResult.status).json({ error: authResult.error });
  const { user, env } = authResult;
  try {
    if (await privacyVerificationRequired(request, authResult)) {
      return response.status(403).json({ code: 'totp_required', error: '请先完成动态验证。' });
    }
  } catch {
    return response.status(503).json({ error: '动态验证服务暂不可用，请稍后重试。' });
  }


  try {
    if (request.method === 'GET') {
      const action = request.query?.action;
      if (action === 'download') {
        const exportId = request.query?.id;
        if (typeof exportId !== 'string' || !UUID_RE.test(exportId)) {
          return response.status(400).json({ error: '无效的导出记录编号。' });
        }
        const lookup = await supabaseRest(
          env,
          `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportId)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`
        );
        if (!lookup.ok) throw new Error('Lookup failed');
        const rows = await lookup.json();
        const item = rows?.[0];
        if (!item || item.status !== 'completed' || !item.storage_path) {
          return response.status(404).json({ error: '导出文件不存在或尚未生成完成。' });
        }
        if (item.handled_note === 'rejected') {
          return response.status(403).json({ error: '该数据导出请求已被拒绝，无法下载。' });
        }
        if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) {
          return response.status(410).json({ error: '该导出文件已过期，请重新发起导出请求。' });
        }

        const signedUrl = await createSignedDownloadUrl(env, item);
        return response.json({ ok: true, downloadUrl: signedUrl, expiresInSeconds: 900 });
      }

      const listRes = await supabaseRest(
        env,
        `/rest/v1/gpaway_export_requests?user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=20`
      );
      if (!listRes.ok) throw new Error('List failed');
      const items = await listRes.json();
      return response.json({
        user: { id: user.id, email: user.email },
        exports: items.map(item => ({
          id: item.id,
          status: item.status,
          createdAt: item.created_at,
          createdAtFormatted: formatBeijingTime(item.created_at),
          completedAt: item.completed_at,
          completedAtFormatted: item.completed_at ? formatBeijingTime(item.completed_at) : null,
          expiresAt: item.expires_at,
          expiresAtFormatted: item.expires_at ? formatBeijingTime(item.expires_at) : null,
          expired: Boolean(item.expires_at && new Date(item.expires_at).getTime() <= Date.now()),
          errorMessage: item.error_message || null
        }))
      });
    }

    const recentRes = await supabaseRest(
      env,
      `/rest/v1/gpaway_export_requests?user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=1`
    );
    if (recentRes.ok) {
      const recent = await recentRes.json();
      const latest = recent?.[0];
      if (latest && (latest.status === 'pending' || latest.status === 'processing')) {
        return response.status(409).json({ error: '已有正在处理中的导出任务，请稍候。' });
      }
      if (latest && Date.now() - new Date(latest.created_at).getTime() < 60_000) {
        return response.status(429).json({ error: '导出请求过于频繁，请 1 分钟后再试。' });
      }
    }

    const createRes = await supabaseRest(env, '/rest/v1/gpaway_export_requests', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: {
        user_id: user.id,
        email: user.email,
        status: 'processing',
        handled_status: 'unprocessed'
      }
    });
    if (!createRes.ok) throw new Error('Export request insert failed');
    const createdRows = await createRes.json();
    const exportRow = createdRows?.[0];

    try {
      const result = await generateExportArchive(env, exportRow, user);
      return response.status(201).json({
        ok: true,
        export: {
          id: exportRow.id,
          status: 'completed',
          completedAt: result.completedAt,
          completedAtFormatted: formatBeijingTime(result.completedAt),
          expiresAt: result.expiresAt,
          expiresAtFormatted: formatBeijingTime(result.expiresAt)
        }
      });
    } catch (err) {
      const failedAt = new Date().toISOString();
      const msg = err?.message || '导出文件打包失败';
      await supabaseRest(env, `/rest/v1/gpaway_export_requests?id=eq.${encodeURIComponent(exportRow.id)}`, {
        method: 'PATCH',
        body: { status: 'failed', error_message: msg.slice(0, 500) }
      }).catch(() => {});

      await sendAutomatedEmail(env, {
        eventKey: `export_failed:${exportRow.id}`,
        eventType: 'export_failed',
        to: user.email,
        variables: {
          email: user.email,
          export_id: exportRow.id,
          failed_at: formatBeijingTime(failedAt),
          error_message: msg,
          export_url: 'https://gpaway.cn/account/export'
        }
      }).catch(() => {});

      return response.status(500).json({ error: '数据导出处理失败，已发送邮件通知，请稍后重试。' });
    }
  } catch {
    return response.status(503).json({ error: '数据导出服务暂不可用，请稍后重试。' });
  }
};
