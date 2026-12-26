'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const models=require('../api/_lib/ai-models')
const budget=require('../api/_lib/ai-budget')
const health=require('../api/_lib/model-health')
function model(id,provider='scnet',caps={}){
  return {model_id:id,slug:provider+':'+id,provider,family:id.split('-')[0],effective_enabled:true,
    display_name:id,capabilities:{type:'chat',tools:true,streaming:true,...caps}}
}
const ok=()=>Response.json({choices:[{message:{content:'done'},finish_reason:'stop'}],usage:{prompt_tokens:5,completion_tokens:2,total_tokens:7}})
function fixture(t,entries,respond){
  const calls=[]
  t.mock.method(models,'getModelRegistry',async()=>({_rawModels:entries,defaults:{chat:entries[0].slug}}))
  t.mock.method(models,'resolveCredentials',()=>({baseUrl:'https://example.invalid',apiKey:'fixture'}))
  const fx={rate:7,source:'test'}
  t.mock.method(budget,'reserveScnetBudget',async()=>({allowed:true,fx}))
  t.mock.method(budget,'releaseScnetBudget',async()=>({ok:true}))
  t.mock.method(budget,'settleScnetBudget',async()=>({ok:true}))
  t.mock.method(budget,'getFxRateCnyPerUsd',async()=>fx)
  t.mock.method(global,'fetch',async(_,opts)=>{
    const body=JSON.parse(opts.body)
    calls.push(body)
    return respond(body,calls.length)
  })
  delete require.cache[require.resolve('../api/_lib/ai-provider')]
  const {invokeChatModel}=require('../api/_lib/ai-provider')
  return {calls,run:(extra={})=>invokeChatModel({},{
    messages:[{role:'user',content:'test'}],requestedSlug:entries[0].slug,stream:true,
    tools:[{type:'function',function:{name:'catalog'}}],...extra
  })}
}
for(const [from,to] of [['GLM-5.4','GLM-5.2'],['Kimi-K3.1-Pro','Kimi-K3']]){
  test(from+' 401 cools down and uses compatible sibling',async t=>{
    const {calls,run}=fixture(t,[model(from),model(to)],(_,n)=>n===1?new Response('',{status:401}):ok())
    const result=await run()
    assert.equal(result.model,to)
    assert.equal(result.fallbackInfo.fromModel,from)
    assert.deepEqual(calls.map(c=>c.model),[from,to])
    assert.ok((await health.unavailableModels({})).has('scnet:'+from))
  })
}
test('unsupported stream_options retries without losing tools',async t=>{
  const {calls,run}=fixture(t,[model('X')],(_,n)=>n===1?new Response('unsupported stream_options',{status:422}):ok())
  assert.equal((await run()).content,'done')
  assert.equal(calls[1].stream_options,undefined)
  assert.equal(calls[1].stream,true)
  assert.deepEqual(calls[0].tools,calls[1].tools)
})
test('disabled, unauthorized and non-vision fallbacks excluded',async t=>{
  const {calls,run}=fixture(t,[model('X-1','scnet',{vision:true}),model('X-2'),{...model('X-3','scnet',{vision:true}),effective_enabled:false},model('DeepSeek','deepseek',{vision:true})],()=>new Response('',{status:503}))
  await assert.rejects(run({requireVision:true,authorizedProviders:['scnet']}),/兼容模型/)
  assert.equal(calls.length,1)
})
test('content refusal and abort never retry',async t=>{
  const {calls,run}=fixture(t,[model('A-1'),model('A-2')],()=>new Response('content_policy_violation',{status:403}))
  await assert.rejects(run(),/filtered/)
  await assert.rejects(run({signal:AbortSignal.abort()}),{name:'AbortError'})
  assert.equal(calls.length,1)
})
test('empty result hands usage to quota collector before fallback',async t=>{
  const {run}=fixture(t,[model('B-1'),model('B-2')],(_,n)=>n===1?Response.json({choices:[{message:{content:''}}],usage:{total_tokens:6}}):ok())
  let tokens=0
  const result=await run({onEmptyUsage:u=>{tokens+=u.total_tokens}})
  assert.equal(result.content,'done')
  assert.equal(tokens+result.usage.total_tokens,13)
})
