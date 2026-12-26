import {PGlite} from '@electric-sql/pglite'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const dir='supabase/migrations/'
const sql=prefix=>readFileSync(dir+readdirSync(dir).find(f=>f.startsWith(prefix)),'utf8')
try{
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
    create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);`)
  await db.exec(sql('20261204070000'))
  await db.exec(sql('20261221112000').split('create function')[0])
  await db.exec(sql('202612250002'))
  await db.exec(sql('202612250006'))
  await db.exec(sql('202612260001'))
  await db.exec(sql('202612260002'))
  const uid=crypto.randomUUID(),sid=crypto.randomUUID()
  await db.exec(`insert into auth.users values('${uid}');
    insert into gpaway_account_state(user_id,state) values('${uid}','{}');
    insert into gpaway_subscriptions values('${uid}','pro',now()+interval '1 day');
    insert into gpaway_ai_sessions(user_id,id) values('${uid}','${sid}');
    insert into gpaway_ai_messages(user_id,session_id,role,content) values('${uid}','${sid}','user','Finance');
    set role service_role;`)
  const change=async(rev,undo=null)=>(await db.query('select gpaway_plan_change($1,$2,$3,$4) as result',
    [uid,rev,JSON.stringify([{term:'2-春季',code:'FIN 3311'}]),undo])).rows[0].result
  const saved=await change(1)
  assert.equal(saved.revision,2)
  assert.deepEqual(saved.state.registrations['2-春季'],['FIN 3311'])
  assert.equal(await change(1),null)
  assert.deepEqual((await change(2,saved.snapshotId)).state,{})
  assert.equal(await change(3,saved.snapshotId),null)
  assert.equal((await db.query("select * from gpaway_archive_search($1,'finance',0)",[uid])).rows.length,1)
  await db.query('update gpaway_ai_sessions set archived=true where id=$1',[sid])
  assert.equal((await db.query("select * from gpaway_archive_search($1,'finance',0)",[uid])).rows.length,0)
  const send="insert into gpaway_ai_messages(user_id,session_id,role,content) values($1,$2,'user','Next')"
  await assert.rejects(db.query(send,[uid,sid]),/session unavailable/)
  await db.query('update gpaway_ai_sessions set archived=false where id=$1',[sid])
  await db.query(send,[uid,sid])
  await db.exec("reset role;update gpaway_subscriptions set tier='plus';set role service_role")
  assert.equal((await db.query("select * from gpaway_archive_search($1,'finance',0)",[uid])).rows.length,0)
  await db.exec('reset role')
  await db.exec(sql('202612260003'))
  await db.exec(sql('202612260004'))
  assert.equal((await db.query("select slug from gpaway_ai_model_cooldowns where retry_at>now()")).rows.length,2)
  await db.exec('set role service_role')
  await assert.rejects(db.query("select * from gpaway_archive_search($1,'finance',0)",[uid]),/permission denied/)
  await db.query("insert into gpaway_ai_prompt_presets(user_id,position,title,prompt) values($1,1,'test','prompt')",[uid])
  const insert="insert into gpaway_ai_shortcuts(user_id,title,prompt) values($1,'a','b')"
  for(let i=0;i<10;i++)await db.query(insert,[uid])
  await assert.rejects(db.query(insert,[uid]),/shortcut limit/)
  await db.exec('reset role;set role authenticated')
  await assert.rejects(change(3),/permission denied/)
  await assert.rejects(db.query(insert,[uid]),/permission denied/)
  console.log('PASS plan transaction, revision, undo, search, downgrade, shortcut cap, role isolation')
}finally{await db.close()}
