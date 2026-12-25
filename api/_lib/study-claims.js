'use strict'
const {guide}=require('./study-joint')
// 归一化输入。
const norm=s=>s.normalize('NFKC').toUpperCase().replace(/[\s《》*]/g,'')
const aliases=new Map()
for(const [id,row] of guide){
 for(const name of [id,row?.cn]){
   if(!name||name.length<3) continue
   const key=norm(name)
   if(!aliases.has(key)) aliases.set(key,new Set())
   aliases.get(key).add(id)
 }
}
const names=[...aliases.keys()].sort((a,b)=>b.length-a.length)
// 识别陈述对象。
function identify(s){
 const n=norm(s)
 const match=names.find(k=>n.includes(k))
 if(match&&aliases.get(match).size===1) return [...aliases.get(match)][0]
}
// 提取待核实的陈述。
function claims(text,graph,student){
 const edges=new Map(graph?.先修关系||[])
 const bad=[]
 for(const line of text.normalize('NFKC').split(/[。！？；;\n]/)){
   const s=line.replace(/\*|《|》/g,'').trim()
   const forward=s.match(/(.+?)(?:是(?!否|核对|确认|查)|(?<!是否作)为(?!了|核对)|属于)([^,。;]+?)的(?:必备)?(?:先修|前置)(?!动作|步骤)/)
   const reverse=s.match(/(?:学习|选修|修读|修)?(.+?)(?:之?前(?:必须|需要|须|要)?(?:先修|修完|完成)|的?(?:先修|前置)(?:课程|条件|课|要求)?(?:是(?!否)|为|包括|:)|必须先(?:修|完成)|(?<!不)依赖于?)(.+)/)
   const conditional=s.match(/(?:修完|先补|先修|通过|完成)(.{1,32}?)(?:方可|才能|才可)(.+)/)
   if(conditional){
     const a=identify(conditional[1]),b=identify(conditional[2])
     if((a||b)&&(!a||!b||!edges.get(b)?.includes(a))) bad.push('unsupported prerequisite')
   }else if(forward||reverse){
     const a=identify(forward?forward[1]:reverse[2])
     const b=identify(forward?forward[2]:reverse[1])
     if((a||b||forward||/必须先修|的先修.*[是为]/.test(s))&&(!a||!b||!edges.get(b)?.includes(a))) bad.push('unsupported prerequisite')
   }else if((identify(s)||/必须先修|无需先修|无先修要求/.test(s))&&/(?:修完|先修|通过|完成).{1,32}(?:方可|才能|才可|是.{1,24}前提)|必须先修|无需先修|无先修要求/.test(s)) bad.push('unverified condition')
   if(/(?<!选择|选取|再选|优先选|只选|改选|查找)(?:已确认|确定|一定|学校已|本学期已)(?:开课|停开|开设)|(?:可直接|自动)(?:认定|抵扣|计入)|(?<!不能|无法|不)保证录取/.test(s)) bad.push('unsupported policy')
   if(graph&&/(?:已修完|你已经完成|你已修|你正在修读|你目前在修|已经解锁)/.test(s)){
     const id=identify(s)
     if(id&&!(/在修|正在修读/.test(s)?student?.在修:/解锁/.test(s)?graph.已解锁:graph.已满足必修)?.includes(id)) bad.push('wrong student state')
   }
 }
 return [...new Set(bad)]
}
module.exports={claims,identify}
