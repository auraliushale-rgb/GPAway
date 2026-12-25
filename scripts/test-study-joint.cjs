'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {student}=require('./ai-joint-cases.cjs')
const {academicState}=require('../api/_lib/academic-state')
const {prepare}=require('../api/_lib/study-grounding')
const {context}=require('../api/_lib/study')
const {claims}=require('../api/_lib/study-claims')
const {messages}=require('../api/_lib/study-prompt')
// 构造联合测试样本。
function make(question,state=student()){
 const ctx=context({question,history:[],...academicState(state,question)})
 const reasons=[]
 const verify=prepare(ctx,r=>reasons.push(r))
 return {ctx,verify,reasons}
}
test('Non-quantitative single counting question is valid; actual numerical cap is not',()=>{
 const {verify,reasons}=make('我想兼顾辅修经济学和申研')
 const s='需向院系确认重复课程是否仅计一次及毕业学分核定规则。'
 assert.match(verify(s),/仅计一次/)
 assert.deepEqual(reasons,[])
 assert.doesNotMatch(verify('辅修上限为 12 学分'),/上限为 12/)
})
test('Stable prompt and identical ordered facts across default GPA request',()=>{
 const {ctx,verify,reasons}=make('我的累计 GPA')
 assert.match(verify('[F0][F1]'),/美方累计 GPA.*中方累计 GPA/)
 assert.deepEqual(reasons,[])
 assert.match(verify('[F0]'),/中方累计 GPA/)
 assert.deepEqual(reasons,['citation'])
 assert.equal(messages(ctx)[0].content,messages(make('我下学期能选哪些课').ctx)[0].content)
})
test('Chinese relations require a directed public edge, not just familiar titles',()=>{
 const {ctx,verify,reasons}=make('我下学期能选 FIN 3311 吗')
 const graph=ctx.联合分析
 for(const text of ['基础金融 I 是基础金融 II 的先修','修基础金融 II 前必须先修基础金融 I'])
   assert.deepEqual(claims(text,graph),[])
 for(const text of ['会计学原理 I 是基础金融 II 的先修','修基础金融 II 前必须先修微积分','基础金融 II 是基础金融 I 的先修','火星探测学是外星贸易学的先修']){
   assert.ok(claims(text,graph).length)
   assert.doesNotMatch(verify(text),/基础金融|火星探测/)
 }
 assert.equal(reasons.length,4)
})
test('Retake flag and pass are independent and cannot override prerequisite status',()=>{
 for(const grade of ['F','C+','D']){
   const {ctx}=make('ECON 3020、FIN 4300、GE 1000 能选吗',student({grade}))
   const g=ctx.联合分析
   assert.equal(g.已解锁.includes('ECON 3020'),grade!=='F')
   assert.equal(ctx.用户状态.已修.find(c=>c[0]==='ECON 1020')[2],true)
   assert.ok(g.未核实.课号.includes('FIN 4300'))
   assert.ok(g.未核实.课号.includes('GE 1000'))
   assert.equal(ctx.用户状态.进度[1].计划尚缺学分,21)
   assert.equal(Object.keys(ctx.用户状态.学期绩点).length,2)
 }
})
test('What-if never mutates actual dashboard records',()=>{
 const state=student()
 const before=structuredClone(state)
 for(const [q,n,open] of [['如果拿 C 呢',82,true],['那退课呢',85,false]]){
   const {ctx}=make(q,state)
   assert.equal(ctx.用户状态.模拟.remaining,n)
   assert.equal(ctx.联合分析.模拟影响.find(c=>c.id==='FIN 3311').prerequisite_status,open?'unlocked':'locked')
   assert.equal(ctx.用户状态.进度[0].计划尚缺学分,85)
 }
 assert.deepEqual(state,before)
})

test('Check only injected edges and distinguish questions from prerequisite assertions',()=>{
 const {ctx}=make('我下学期能选 FIN 3311 吗')
 const graph=ctx.联合分析
 assert.deepEqual(JSON.parse(JSON.stringify(graph)),JSON.parse(messages(ctx)[1].content).联合分析)
 assert.deepEqual(claims('登录教务系统检索是否开班，并核对课程大纲中的先修要求',graph),[])
 assert.deepEqual(claims('先补 FIN 3310 才能修 FIN 3311',graph),[])
 assert.ok(claims('先补 FIN 3311 才能修 FIN 3310',graph).length)
 assert.ok(claims('FIN 3310 是 FIN 3380 的先修',{先修关系:[]}).length)
})

test('Permission alternative is present without certifying eligibility',()=>{
 const {ctx}=make('FIN 4300 能选吗')
 assert.match(ctx.核对结论[1],/FIN 3311 或.*许可.*教务确认/)
 assert.ok(ctx.联合分析.未核实.课号.includes('FIN 4300'))
 assert.deepEqual(claims('选择已确认开课且满足条件的课'),[])
 assert.ok(claims('FIN 4300 已确认开课').length)
 for(const lang of ['Respond in English','使用繁體中文']) assert.ok(messages(ctx,lang)[0].content.endsWith(lang))
})

test('An optional choice is not a numerical graduation requirement',()=>{
 const {verify,reasons}=make('经济学辅修怎么安排')
 verify('建议从已解锁的同号必修中选一门，先向教务核实。')
 assert.deepEqual(reasons,[])
 verify('毕业要求为一门课。')
 assert.deepEqual(reasons,['invalid'])
})

test('Checking a condition is not asserting a relation or an opening',()=>{
 for(const s of ['向教务核实其是否作为后续经济类核心课的前置条件','确认在修课中的先修是否通过','选取已确认开课的课程','再选已确认开课的课程']) assert.deepEqual(claims(s,{}),[])
 for(const s of ['基础金融 I 是基础金融 II 的先修','FIN 3310 已确认开课']) assert.ok(claims(s,{}).length)
})
