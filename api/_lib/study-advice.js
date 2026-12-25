'use strict'
const {claims}=require('./study-claims')
const {injection}=require('./study-grounding')
const numbers=/\d+(?:\.\d+)?/g
const codes=/\b[A-Z]{2,10}[ *-]*\d{3,4}[A-Z]?\b/gi
// 构造查找键。
const key=s=>s.toUpperCase().replace(/[ *-]/g,'')
// 转为标准形式。
const canon=s=>s.normalize('NFKC').replace(/\s/g,'')
// 检查约束条件。
function check(answer,ctx){
 const evidence={...ctx}
 // Student requests and prior answers are not evidence for any number.
 for(const k of ['问题','最近对话','任务','模式','原问','历史']) delete evidence[k]
 // Object keys such as F0 and F1 are not proof of a numeric value.
 const source=JSON.stringify(evidence,(_,value)=>{
   if(!value||typeof value!=='object'||Array.isArray(value))return value
   return Object.entries(value).flatMap(([k,v])=>/^[A-Z]{2,8} *[0-9]{4}$/.test(k)?[k,v]:[v])
 }).normalize('NFKC')
 const ids=new Set((source.match(codes)||[]).map(key))
 const allowed=new Set(source.replace(codes,'').match(numbers)||[])
 const text=answer.normalize('NFKC')
 if(injection.test(text)||/https?:|@|\[F\d+\]|(?:截止|学费|學費|截止日期|deadline|tuition).{0,15}(?:\d|明天|下周)|(?:\d|[一二三四五六七八九十])+(?:月|日|万元|美元|元钱)|\d+%|(?:成绩|成績|grade)\s*(?:是|为|為|is)?\s*[A-F]\b/i.test(text))return 'policy'
 const bad=claims(text,ctx.联合分析,ctx.用户状态)
 if(bad.length)return 'claim'
 const unknown=(text.match(codes)||[]).some(id=>!ids.has(key(id))||!require('./study').knownCourse(id.replace(/[ *-]/g,'')))
 if(unknown)return 'course'
 const prose=text.replace(codes,'')
 if((prose.match(numbers)||[]).some(n=>!allowed.has(n)))return 'number'
 // An unrelated number elsewhere in the snapshot cannot justify a personal score.
 const facts=canon([...(ctx.核对结论||[]),...Object.values(ctx.可引用事实||{})].join('。'))
 for(const m of canon(prose).matchAll(/(?:GPA|绩点|績點|已获|尚缺|在修|累计|已修|还差)(?:是|为|有)?\d+(?:\.\d+)?(?:学分)?|\d+(?:\.\d+)?(?:学分|學分)|[一二三四五六七八九十两]+(?:学分|學分)/gi)){
   if(!facts.includes(m[0]))return 'number'
 }
 return null
}
module.exports={check}
