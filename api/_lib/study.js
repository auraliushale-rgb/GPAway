'use strict'
const db=require('./study-public.json')
const kean=require('../../assets/kean-minors.json')
const norm=s=>String(s||'').toUpperCase().replace(/[\s*-]/g,'')
const catalog=[...require('../../assets/course-data.json'),...db.china]
const byCode=new Map(catalog.map(row=>[norm(row.id),row]))
const chinaNames=new Map(db.chinaPlan.flatMap(([,rows])=>rows.map(([id,name])=>[id,name])))
const index=catalog.map(row=>({
  row,code:norm(row.id),
  titles:[row.w?.cn,row.u?.cn,row.w?.en,row.u?.en,db.options[row.id]].filter(Boolean).map(norm)
}))
function course(row){
  function details(c){
    if(c) return {名称:c.cn,英文:c.en,学分:c.credit,先修:c.pre,共修:c.co,历史学期:c.terms}
  }
  return db.china.includes(row)?{课号:row.id,中方:details(row.w)}:
    {课号:row.id,温肯:details(row.w),美肯:details(row.u)}
}
function matches(q,item){
  return [item.name?.split('（')[0],item.english,item.source].some(s=>s&&q.includes(norm(s)))
}
function context({question,history,summaries,academic={}}){
  const q=norm(question)
  const refs={}
  const out={问题:question,最近对话:history,平台资料:refs}
  const plan=/规划|下学期|选课|培养|专业|毕业|计划|大[一二三四]/.test(q)
  const personal=plan||/成绩|绩点|重修|GPA|挂科|分数/.test(q)||/我|目前|当前|现在|进度|在修|这些|还差|解读|下一步/.test(q)
  const major=typeof academic.major==='string'&&Object.hasOwn(db.majors,academic.major)?db.majors[academic.major]:null
  const ids=new Set()
  if(personal){
    out.当前专业=major?.name
    if(typeof academic.term==='string'&&/^[0-9]-[春夏秋冬]季$/.test(academic.term)) out.当前学期=academic.term
    out.学业进度=summaries.map(s=>({体系:s.system==='US'?'美方':'中方',累计绩点:s.gpa,专业最低绩点:s.minimum,已获学分:s.completed,在修学分:s.inProgress,计划尚缺学分:s.remaining,待核对:s.unmatched}))
    out.个人课程=[]
    for(const entry of Array.isArray(academic.courses)?academic.courses.slice(0,160):[]){
      if(!Array.isArray(entry)) continue
      const [side,status,id,grade]=entry
      if(!['美方','中方'].includes(side)||![1,2,3].includes(status)||typeof id!=='string'||id.length>40) continue
      const row=byCode.get(norm(id))
      if(row&&db.china.includes(row)!==(side==='中方')) continue
      const name=row?.w?.cn||row?.u?.cn||(side==='中方'&&chinaNames.get(id))
      if(!name) continue
      out.个人课程.push([side,['','在修','已修','计划'][status],row?.id,name,
        status===2&&/成绩|绩点|重修|GPA|挂科|分数/.test(q)&&['string','number'].includes(typeof grade)&&/^(?:[A-FP][+-]?|100|\d{1,2}(?:\.\d{1,2})?)$/.test(String(grade))?grade:null])
      if(status===1&&row) ids.add(row)
    }
  }
  const lookup=q+(/这门|那门|它|还有呢|那先修|那学分/.test(q)?norm(history.at(-1)?.question):'')
  const hits=index.filter(x=>(x.code.length>=4&&lookup.includes(x.code))||x.titles.some(t=>t.length>=2&&lookup.includes(t)))
  if(!hits.length&&!plan&&!/辅修|绩点|进度|通识/.test(q)){
    const words=lookup.match(/[\u4e00-\u9fff]{2}|[A-Z]{2,}/g)||[]
    for(const x of index) if(words.some(w=>w===x.row.subject||x.titles.some(t=>t.includes(w)))) hits.push(x)
  }
  const selected=Object.values(db.majors).filter(m=>matches(lookup,m))
  if(plan||selected.length&&!/辅修/.test(q)){
    refs.培养方案=(selected.length?selected:major?[major]:[]).slice(0,2)
    refs.学期学分上限=db.caps
    if(!refs.培养方案.length) refs.专业目录=Object.values(db.majors).map(m=>m.name)
    for(const m of refs.培养方案) for(const [,courses] of Object.entries(m.terms))
      for(const [code] of courses) if(byCode.has(norm(code))) ids.add(byCode.get(norm(code)))
  }
  if(/辅修|MINOR/.test(lookup)){
    for(const [key,items] of [['温肯辅修',db.minors],['美肯辅修',kean]]){
      const found=items.filter(m=>matches(lookup,m))
      refs[key]=found.length?found.slice(0,2):items.map(m=>m.name)
    }
  }
  if(/通识|GE课|实验科学/.test(lookup)) refs.通识=db.ge.map(g=>({名称:g.name,课程:g.courses.map(c=>[c.code,c.title,c.credits])}))
  if(/中方|国情|体育|艺术课/.test(q)||plan) refs.中方计划=db.chinaPlan
  if(/绩点|换算|等级|GPA/.test(q)) refs.默认成绩换算={美方:db.grades.US,中方:db.grades.China}
  if(/重修|预设|注册|添加/.test(q)) refs.操作='在注册课程中选择学期添加课程。已修课程可安排重修，录入重修成绩后替代原绩点。预设成绩只用于模拟。'
  refs.课程导览=[...new Set([...hits.slice(0,10).map(x=>x.row),...ids])].slice(0,18).map(course)
  return out
}
module.exports={context}
