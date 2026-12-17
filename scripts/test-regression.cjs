const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

function loadFunction(file, name, context) {
  const src = readFileSync(file, 'utf8')
  const start = src.indexOf('function ' + name + '(')
  assert.notEqual(start, -1)
  const end = src.indexOf('\n' + (name === 'flushSave' ? '' : '  ') + '}', start)
  assert.ok(end > start)
  return vm.runInNewContext('(' + (name === 'flushSave' ? 'async ' : '') +
    src.slice(start, src.indexOf('}', end) + 1) + ')', context)
}

test('slow saves drain new edits, stop on conflict and never follow an account switch', async () => {
  for (const mode of ['normal', 'conflict', 'switch', 'offline']) {
    let raw = '1'
    const writes = []
    const account = { revision: null }
    const ctx = { active: account, saveInFlight: null, table: 'mock', notify() {},
      localStorage: {getItem: () => raw, setItem() {}},
      client: {from: () => query} }
    const query = {
      insert({state}) { writes.push(state); return query },
      update({state}) { writes.push(state); return query },
      eq(key, value) { assert.equal(value, 1); return query },
      select() { return query },
      async maybeSingle() {
        assert.ok(writes.length <= 2)
        await Promise.resolve()
        if (mode === 'offline') throw Error('offline')
        return { data: mode === 'conflict' ? null : { revision: writes.length } }
      }
    }
    const save = loadFunction('assets/cloud-account-entry.js', 'flushSave', ctx)
    const first = save()
    raw = '2'
    const next = save()
    if (mode === 'switch') ctx.active = null
    await Promise.all([first, next])
    assert.deepEqual(writes, mode === 'normal' ? [1,2] : [1])
    if (mode === 'normal') assert.equal(account.synced, '2')
    if (mode === 'conflict') assert.equal(account.conflict, true)
  }
})

test('completed extra registrations count once for US GPA and leave degree plan unchanged', () => {
  const extra = {status:2, grade:'F', credits:3, id:'extra'}
  const courses = [{id:'plan', point:4, credits:3}]
  const ctx = {data:{US:{}, registrations:{a:['plan','extra','excluded','pending'], b:['extra']}},
    registrationCourse: id => ({...extra,id,status:id === 'pending'?1:2}),
    courseCreditNote: c => c.id === 'excluded', normalizeCode: x => x,
    courseIdentity: c => ({code:c.id}), parseRules: () => [],
    Core: {courseResult: () => ({point:0})}}
  const include = loadFunction('assets/core-app.js','withRegisteredGrades',ctx)
  const graded = include('US',courses)
  assert.equal(graded.length,2)
  assert.equal(graded[1].id,'extra')
  assert.equal(courses.length,1)
  assert.equal(include('China',courses),courses)
})

test('login log errors never masquerade as duplicates', async t => {
  process.env.GPAWAY_ADMIN_APPROVER_EMAIL = 'test@example.invalid'
  const db = require('../api/_lib/supabase')
  t.mock.method(db,'applyCors',()=>{})
  t.mock.method(db,'getClientIp',()=> '127.0.0.1')
  t.mock.method(db,'getAuthenticatedUser',async()=>({user:{id:'mock'},env:{}}))
  let result
  t.mock.method(db,'supabaseRest',async (_,url)=>url.includes('/rpc/') ? result : Response.json([]))
  const handler = require('../api/account-status')
  for (const [rpc,code,duplicate] of [[Response.json(true),200,false],[Response.json(false),200,true],
    [new Response('',{status:500}),503],[new Response('invalid'),503],[Response.json(null),503]]) {
    result = rpc
    const res = { code:200, status(n){this.code=n;return this}, json(obj){this.body=obj} }
    await handler({method:'POST',headers:{}},res)
    assert.equal(res.code,code)
    assert.equal(res.body.deduped,duplicate)
    assert.equal(res.body.ok,code===200)
  }
})
