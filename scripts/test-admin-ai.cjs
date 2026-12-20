const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

test('Admin AI quota validation, RPC forwarding, and safety usage capture', async () => {
  const { review } = require('../api/_lib/analysis-safety')
  const meta = {}
  const mockProviderRes = {
    ok: true,
    json: async () => ({
      choices: [{ finish_reason: 'stop', message: { content: 'ok' } }],
      usage: { prompt_tokens: 120, completion_tokens: 45, total_tokens: 165 }
    })
  }
  const choice = await review(mockProviderRes, '测试', null, fetch, meta)
  assert.equal(choice.message.content, 'ok')
  assert.equal(meta.usage.total_tokens, 165)

  const supabasePath = require.resolve('../api/_lib/supabase')
  const adminAiPath = require.resolve('../api/_lib/admin-ai')
  const savedSupabase = require.cache[supabasePath]
  const savedAdminAi = require.cache[adminAiPath]
  const realSupabase = require(supabasePath)
  const calls = []

  try {
    require.cache[supabasePath] = {
      exports: {
        ...realSupabase,
        supabaseRest: async (env, path, opts) => {
          calls.push({ path, body: opts?.body })
          return {
            ok: true,
            json: async () => ({
              user_id: opts.body.p_user_id,
              mode: opts.body.p_mode,
              daily_limit: opts.body.p_daily_limit,
              unlimited: opts.body.p_mode === 'unlimited',
              updated_at: '2026-12-20T08:00:00.000Z'
            })
          }
        }
      }
    }
    delete require.cache[adminAiPath]
    const { handleAdminAi } = require(adminAiPath)

    const makeRes = () => ({
      code: 200,
      body: null,
      status(n) { this.code = n; return this },
      json(d) { this.body = d; return d }
    })
    const uid = '00000000-0000-4000-8000-000000000001'
    const session = { username: 'admin' }

    const badUserRes = makeRes()
    await handleAdminAi({ method: 'POST', body: { userId: 'bad', mode: 'default' } }, badUserRes, {}, session, 'ai-set-quota')
    assert.equal(badUserRes.code, 400)

    const badModeRes = makeRes()
    await handleAdminAi({ method: 'POST', body: { userId: uid, mode: 'other' } }, badModeRes, {}, session, 'ai-set-quota')
    assert.equal(badModeRes.code, 400)

    const lowLimitRes = makeRes()
    await handleAdminAi({ method: 'POST', body: { userId: uid, mode: 'custom', dailyLimit: -1 } }, lowLimitRes, {}, session, 'ai-set-quota')
    assert.equal(lowLimitRes.code, 400)

    const highLimitRes = makeRes()
    await handleAdminAi({ method: 'POST', body: { userId: uid, mode: 'custom', dailyLimit: 100001 } }, highLimitRes, {}, session, 'ai-set-quota')
    assert.equal(highLimitRes.code, 400)

    assert.equal(calls.length, 0)

    const unlimitedRes = makeRes()
    await handleAdminAi({ method: 'POST', body: { userId: uid, mode: 'unlimited' } }, unlimitedRes, {}, session, 'ai-set-quota')
    assert.equal(unlimitedRes.code, 200)
    assert.equal(unlimitedRes.body.ok, true)
    assert.equal(calls[0].path, '/rest/v1/rpc/gpaway_admin_set_ai_quota')
    assert.equal(calls[0].body.p_mode, 'unlimited')
    assert.equal(calls[0].body.p_daily_limit, null)

    const customRes = makeRes()
    await handleAdminAi(
      { method: 'POST', body: { userId: uid, mode: 'custom', dailyLimit: 25, resetToday: true, note: 'vip' } },
      customRes,
      {},
      session,
      'ai-set-quota'
    )
    assert.equal(customRes.code, 200)
    assert.equal(customRes.body.ok, true)
    assert.equal(calls[1].path, '/rest/v1/rpc/gpaway_admin_set_ai_quota')
    assert.equal(calls[1].body.p_mode, 'custom')
    assert.equal(calls[1].body.p_daily_limit, 25)
    assert.equal(calls[1].body.p_reset_today, true)
    assert.equal(calls[1].body.p_note, 'vip')
  } finally {
    if (savedSupabase) require.cache[supabasePath] = savedSupabase
    else delete require.cache[supabasePath]
    if (savedAdminAi) require.cache[adminAiPath] = savedAdminAi
    else delete require.cache[adminAiPath]
  }
})

test('Build outputs wire Admin AI panel, dynamic core-bundle quota UI, and homepage hero fade-in', () => {
  const adminHtml = fs.readFileSync('admin.html', 'utf8')
  assert.match(adminHtml, /data-dash-tab="ai"/)
  assert.match(adminHtml, /id="panel-ai"/)
  assert.match(adminHtml, /id="ai-quota-dialog"/)
  assert.match(adminHtml, /\/assets\/admin-ai\.js\?v=[0-9a-f]{12}/)
  assert.ok(adminHtml.includes('#ai-quota-dialog .ad-seg'))
  assert.ok(adminHtml.includes('#ai-modal-error:empty'))
  assert.ok(adminHtml.includes('ad-nav-divider'))
  assert.match(adminHtml, /dialog\.ad-modal::backdrop[\s\S]{0,120}backdrop-filter:\s*none/)
  assert.ok(adminHtml.includes('syncAdminStylesheets'))

  const coreBundle = fs.readFileSync('assets/core-bundle.js', 'utf8')
  assert.ok(coreBundle.includes('isUnlimited'))
  assert.ok(coreBundle.includes('dailyLimit'))
  assert.ok(coreBundle.includes("'无限次'"))

  const welcomeHtml = fs.readFileSync('welcome.html', 'utf8')
  assert.ok(welcomeHtml.includes('revealHero'))
  assert.ok(welcomeHtml.includes('class="hero-copy"'))
  assert.ok(welcomeHtml.includes('class="header-nav"'))
  assert.ok(welcomeHtml.includes('hero-headline-sub'))
  assert.ok(!welcomeHtml.includes('温肯学业规划'))
  assert.ok(welcomeHtml.includes('min-height:var(--desktop-height,100dvh)'))
  assert.ok(welcomeHtml.includes('现阶段仅面向温州肯恩大学推出'))
  assert.ok(welcomeHtml.includes('grid-template-columns:1fr auto 1fr'))
  assert.ok(welcomeHtml.includes('min-width:132px'))
  assert.ok(welcomeHtml.includes('function attach(el){return;'))
  assert.ok(!welcomeHtml.includes('.shell-scene.is-ready img'))
})
