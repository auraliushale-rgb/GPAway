const { randomUUID } = require('node:crypto')
const { supabaseRest } = require('./supabase')
const portalUser = require('./portal-user')

function summary(data) {
  if (!data || !['US','China'].includes(data.system) || Object.keys(data).length!==7) return null
  const out={system:data.system}
  for(const key of ['gpa','minimum','completed','remaining','inProgress','unmatched']){
    const value=data[key]
    const grade=key==='gpa'||key==='minimum'
    if(grade && value===null) {out[key]=null;continue}
    if(!Number.isFinite(value)||value<0||value>(grade?4:1000)) return null
    if(key==='unmatched'&&!Number.isInteger(value)) return null
    out[key]=value
  }
  return out
}

async function run(input,quota,ask) {
  const slot=await quota('reserve')
  if(slot.status!=='ok') return slot
  let answer
  try {
    answer=await ask(input)
    if(typeof answer!=='string'||!answer.trim()) throw Error('Empty response')
  } catch {
    await quota('cancel')
    return {status:'unavailable',remaining:slot.remaining}
  }
  const done=await quota('finish')
  return done.status==='ok'?{...done,answer:answer.trim()}:done
}

async function ask(input) {
  const res=await fetch('https://api.deepseek.com/chat/completions',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(24000),
    headers:{Authorization:'Bearer '+process.env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({
      model:'deepseek-flash',thinking:{type:'disabled'},max_tokens:650,
      messages:[
        {role:'system',content:'你是 GPAway 学业助手。只依据本次单一课程体系的汇总数据，以中文纯文本写两至三段，最多260字。先解释当前进度，再提出可在预设成绩或课程导览中完成的具体下一步。US 美方，China 中方。gpa 累计绩点，minimum 专业最低绩点，completed 已获学分，remaining 计划要求尚缺学分，inProgress 在修学分，unmatched 待核对的成绩或学分条目数。null 表示未知，0 是有效数值。若有待核对项先提示，未提供的信息不要猜测。禁止混合不同体系、推算未提供的课程或校规、承诺毕业、使用链接或 Markdown。'},
        {role:'user',content:JSON.stringify(input)}
      ]
    })
  })
  if(!res.ok) throw Error('Provider unavailable')
  const choice=(await res.json()).choices?.[0]
  if(choice?.finish_reason!=='stop') throw Error('Incomplete response')
  return choice.message?.content
}

async function handle(req,res) {
  if(!req.headers.authorization?.startsWith('Bearer ')) return res.status(401).json({error:'请先登录'})
  const auth=await portalUser(req)
  if(auth.error) return res.status(auth.status).json({error:auth.error})
  const requestId=randomUUID()
  async function quota(action) {
    const response=await supabaseRest(auth.env,'/rest/v1/rpc/gpaway_analysis_quota',{
      method:'POST',body:{p_user:auth.user.id,p_action:action,p_request:requestId}
    })
    if(!response.ok) throw Error('Quota unavailable')
    const state=await response.json()
    if(!Number.isInteger(state?.remaining)||state.remaining<0||state.remaining>5) throw Error('Invalid quota')
    return state
  }
  try {
    if(req.method==='GET') return res.json({...await quota('status'),available:Boolean(process.env.DEEPSEEK_API_KEY)})
    if(!process.env.DEEPSEEK_API_KEY) return res.status(503).json({error:'智能分析尚未开放'})
    const input=summary(req.body?.summary)
    if(!input||req.body?.consent!==true) return res.status(400).json({error:'请核对汇总数据并确认发送'})
    const result=await run(input,quota,ask)
    if(result.status==='ok') return res.json(result)
    if(result.status==='limit') return res.status(429).json({...result,error:'今日次数已用完，北京时间零点恢复'})
    if(result.status==='busy') return res.status(409).json({...result,error:'正在分析，请稍后再试'})
    return res.status(503).json({...result,error:'暂时无法完成分析，未扣次数'})
  } catch {return res.status(503).json({error:'暂时无法确认分析状态，请稍后刷新'})}
}
module.exports={handle,run,summary}
