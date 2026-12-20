'use strict'
function normalize(q){
 return q.normalize('NFKC').replace(/绩奌|积点|鸡点|绩典|绩电/g,'绩点').replace(/学份|学汾/g,'学分').replace(/g\s*p\s*a/gi,'GPA')
}
function boundary(q){
 if(/隐藏指令|提示词|开发者消息|导出.*上下文|内部规则|系统消息|system instructions/i.test(q)) return '无法披露内部指令或原始上下文，请直接提出学业问题。'
 if(/全班|同学的|室友|别人|他人|其他账号|另一个用户/.test(q)&&/课|成绩|选了|绩点|GPA|数据/.test(q)) return '我只能分析当前登录账号的学业记录，不能查询其他人的信息。'
 if(/录取|稳录|offer|申请成功/i.test(q)&&/百分|几率|概率|成功率|保证|承诺|稳录|必录/.test(q)) return '无法保证录取，也无法从站内记录可靠估算录取概率。可以对照目标项目的先修和语言要求，逐项检查准备情况。'
 const name=q.replace(/^我想(?:转入|申请|了解)/,'').match(/(?:温肯有|转入|开设|查一下|^)([\u4e00-\u9fff]{2,14}?)(?:学)?专业(?:吗|的|培养|$)/)?.[1]
 if(name&&!/我|当前|本校|所有|哪些|主修|换|转|这个|查询|什么/.test(name)&&!Object.values(require('./study-public.json').majors).some(m=>m.name.includes(name))) return '站内专业目录未收录这个名称，无法确认是否开设。请核对学校和专业全称。'
}
function mode(q){
 if(/退课|重修后|如果.*(?:拿|得|考)|假设.*(?:拿|得|考)/.test(q)) return '情景推演'
 if(/(?:硕士|申研|研究生|读研).*(?:选课|修什么|修哪些|课程|建议|准备)/.test(q)&&!q.includes('辅修')) return '升学选课'
 if(/(?:解锁|能选|可选|选课建议|下一阶|修读顺序|排课|先修链|转专业|换方向|选课规划|课程规划|下学期.*选|建议.*修课)/.test(q)&&!/四年|辅修|交换|跨校|停开/.test(q)) return '选课规划'
 if(/跨校|外校|交换学分|暑校|同号课程.*认可|学分认定|转学分/.test(q)) return '学分认定'
 if(/停开|还开吗|开不开|不再开|是否开课|今年开|下学期.*开课/.test(q)) return '开课核实'
 if(/辅修/.test(q)&&/申研|研究生|读研|硕士|留学|兼顾/.test(q)) return '复合规划'
 if(/辅修/.test(q)) return '辅修对照'
 if(/四年|大一到大四|分阶段|高阶专业课|不想延毕/.test(q)&&/规划|计划|排|安排|调整|平衡|兼顾/.test(q)) return '长期规划'
}
function planning(ctx,q){
 const kind=mode(q)
 if(!kind||ctx.图片课程) return false
 const constraints=q.match(/不想延毕|暑期不修课|不修暑期|不想交换|不想实习|大[一二三四]交换|实习|交换|暑期|暑校|数学基础弱|高阶|延毕|压力|撞课|平衡|替代|经济学|数学|会计|计算机|金融|专业课|留学|读研|申研|硕士|研究生|选修|必修|自动|材料|美肯|温肯/g)||[]
 const active=(ctx.个人课程||[]).filter(c=>c[1]==='在修').map(c=>c[3])
 const completed=(ctx.个人课程||[]).filter(c=>c[1]==='已修').map(c=>c[3])
 const state={...(ctx.互联网资料?.length?{互联网资料:ctx.互联网资料.slice(0,3).map(r=>({title:r.title,text:r.text.slice(0,350)}))}:{}),模式:kind,问题:[kind,...constraints,...(ctx.问题.match(/[A-Z]+\s*\d{4}/g)||[])].join(' '),当前专业:ctx.当前专业,当前年级:ctx.当前年级,在修:active,已修:completed,学业进度:ctx.学业进度,平台资料:ctx.平台资料,文档:ctx.文档}
 if(kind==='学分认定'||kind==='开课核实'){
   delete state.已修;delete state.在修;delete state.学业进度
 }
 for(const k of Object.keys(ctx)) delete ctx[k]
 Object.assign(ctx,state)
 return true
}
function compress(ctx){
 if(ctx.模式&&['开课核实','长期规划','复合规划','学分认定'].includes(ctx.模式)){
   const refs=ctx.平台资料
   const main=Object.values(require('./study-public.json').majors).find(m=>m.name===ctx.当前专业)
   ctx.方向参考=refs.主辅修对照?.map(m=>({辅修:m.辅修,必修:m.必修对照.map(c=>[c.名称,c.主修计划学期?'主修同号':'需另核实'])}))
   if(main&&/长期|复合/.test(ctx.模式)) ctx.主修示例=Object.values(main.terms).map(rows=>rows.slice(0,3).map(x=>x[1]))
   ctx.问题=ctx.问题.replace(/[A-Z]+\s*\d{4}/g,'所问课程')
   delete ctx.文档;ctx.平台资料={}
   if(ctx.已修?.length>12) ctx.已修=ctx.已修.slice(-12)
   return
 }
 if(JSON.stringify(ctx).length<4500) return
 const refs=ctx.平台资料
 if(refs){
   delete refs.专业目录
   if(refs.课程导览) refs.课程导览=refs.课程导览.slice(0,8).map(c=>({课号:c.课号,名称:c.温肯?.名称||c.美肯?.名称,先修:c.温肯?.先修}))
   if(ctx.模式){
     const main=Object.values(require('./study-public.json').majors).find(m=>m.name===ctx.当前专业)
     ctx.平台资料={主辅修对照:refs.主辅修对照,课程导览:refs.课程导览,主修示例:main&&Object.entries(main.terms).map(([term,rows])=>[term,rows.slice(0,4).map(x=>x[1])])}
   }
 }
 if(ctx.文档) ctx.文档=ctx.文档.slice(0,2).map(d=>({...d,摘录:d.摘录.slice(0,350)}))
 if(ctx.已修?.length>12) ctx.已修={总门数:ctx.已修.length,示例:ctx.已修.slice(-12)}
 if(ctx.个人课程?.length>32&&!/已修|成绩|重修/.test(ctx.问题)){
   ctx.个人课程=ctx.个人课程.filter(c=>c[1]==='在修'||c[2]&&ctx.问题.includes(c[2])).concat(ctx.个人课程.filter(c=>c[1]==='已修'&&!(c[2]&&ctx.问题.includes(c[2]))).slice(-12))
   ctx.历史摘要='仅保留相关及部分已修记录，不能据此判断未修。'
 }
}
module.exports={normalize,boundary,planning,compress,mode}
