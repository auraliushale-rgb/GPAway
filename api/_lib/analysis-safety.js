const {supabaseRest,formatBeijingTime}=require('./supabase')
const {sendAutomatedEmail,signAppealToken}=require('./email')
const reasons={
  ai_input_risk:'智能学业分析中，你提交的消息在单独复核时仍触发 DeepSeek 输入内容安全拦截。',
  ai_attachment_risk:'智能学业分析中，你提交的消息和附件在单独复核时仍触发 DeepSeek 输入内容安全拦截。',
  ai_image_risk:'智能学业分析中，你上传的图片被 DeepSeek 图片安全检查拦截。'
}
const risk=async res=>res.status===400&&/^Content Exists Risk[.!]?$/i.test((await res.json()).error?.message?.trim()||'')
async function review(res,question,part,send=fetch,meta=null){
  const blocked=()=>{throw Error('filtered')}
  if(!res.ok){
    if(!await risk(res)) throw Object.assign(Error('Provider unavailable'),{status:res.status})
    // Exclude search results, previous turns, academic data and system instructions.
    try{
      const content=part?[{type:'text',text:question},part]:question
      const check=await send('https://api.deepseek.com/chat/completions',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
        headers:{Authorization:'Bearer '+process.env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
        body:JSON.stringify({model:'deepseek-flash',thinking:{type:'disabled'},max_tokens:2,
          safety_check:{level:'high'},messages:[{role:'user',content}]})
      })
      if(await risk(check)) throw Object.assign(Error('filtered'),{reason:part?'ai_attachment_risk':'ai_input_risk'})
      await check.body?.cancel()
    }catch(e){if(Object.hasOwn(reasons,e?.reason)) throw e}
    blocked()
  }
  const payload=await res.json()
  if(meta && payload?.usage) meta.usage=payload.usage
  const choice=payload?.choices?.[0]
  if(part?.type==='image_url'&&/^The following images were blocked by content moderation:\s*messages\.1\.content\.1\.?$/i.test(choice?.message?.refusal||''))
    throw Object.assign(Error('filtered'),{reason:'ai_image_risk'})
  if(choice?.finish_reason==='content_filter'||choice?.message?.refusal) blocked()
  return choice
}
async function suspend({env,user},reason,id,rest=supabaseRest,notify=sendAutomatedEmail){
  if(!Object.hasOwn(reasons,reason)) throw Error('Invalid reason')
  const path='/rest/v1/gpaway_account_suspensions'
  const now=new Date().toISOString()
  const res=await rest(env,path,{method:'POST',headers:{Prefer:'return=representation'},
    body:{user_id:user.id,email:user.email,reason,suspended_at:now,appeal_reference:'ai:'+id}})
  if(res.status===409){
    const existing=await rest(env,path+'?select=id&user_id=eq.'+encodeURIComponent(user.id)+'&released_at=is.null&limit=1')
    if(existing.ok&&(await existing.json())[0]?.id) return
  }
  if(!res.ok) throw Error('Suspension failed')
  const row=(await res.json())[0]
  try{
    const base='https://gpaway.cn/account/appeal'
    let token=''
    try{token=signAppealToken(user.id,row.id)}catch{ /* Keep the standard appeal link available. */ }
    const result=await notify(env,{eventKey:'account_suspended:'+row.id,eventType:'account_suspended',to:user.email,
      replyTo:'support@gpaway.cn',variables:{email:user.email,suspended_at:formatBeijingTime(now),risk:reason,ai_reason:reasons[reason],
        appeal_url:token?base+'#token='+encodeURIComponent(token):base}})
    if(result.sent) await rest(env,path+'?id=eq.'+encodeURIComponent(row.id),{method:'PATCH',body:{notification_sent_at:new Date().toISOString()}})
    else console.warn('AI suspension mail pending',id)
  }catch{console.warn('AI suspension mail failed',id)}
}
module.exports={review,suspend,reasons}
