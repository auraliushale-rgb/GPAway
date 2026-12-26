'use strict'
const {getUserTier}=require('./ai-sessions')
const {supabaseRest}=require('./supabase')
const {calendar}=require('./plan-rules')
const {getRawAccountState,lookupCourseInfo}=require('./ai-tools')
async function handle(req,res,auth){
  res.setHeader('Cache-Control','private, no-store')
  const uid=auth.user.id
  const {code,op,note,favorite}=req.body||{}
  if(req.method!=='POST'||typeof code!=='string'||lookupCourseInfo(code)?.code!==code)
    return res.status(400).json({error:'invalid_course'})
  const table='/rest/v1/gpaway_ai_course_notes'
  const filter='?user_id=eq.'+uid+'&code=eq.'+encodeURIComponent(code)
  if(op==='delete'){
    const r=await supabaseRest(auth.env,table+filter,{method:'DELETE'})
    return res.status(r.ok?200:503).json({ok:r.ok})
  }
  if(await getUserTier(auth.env,uid)==='free')return res.status(403).json({error:'plus_required'})
  if(op==='get'){
    const r=await supabaseRest(auth.env,table+filter)
    if(!r.ok)return res.status(503).json({error:'unavailable'})
    const {state}=await getRawAccountState(auth)
    const [row]=await r.json()
    return res.json({note:row?.note||'',favorite:!!row?.favorite,terms:state?calendar.slice(Math.max(0,calendar.indexOf(state.currentTerm))):[]})
  }
  if(['preview','apply'].includes(op)){
    req.body.terms=[{term:req.body.term,courses:[{code}]}]
    return require('./ai-plan-apply').handlePlanApply(req,res,auth,{manual:true})
  }
  if(op!=='save'||typeof note!=='string'||note.length>1000||typeof favorite!=='boolean')
    return res.status(400).json({error:'invalid_note'})
  const r=await supabaseRest(auth.env,table+'?on_conflict=user_id,code',{method:'POST',
    headers:{Prefer:'resolution=merge-duplicates'},body:{user_id:uid,code,favorite,note}})
  return res.status(r.ok?200:503).json({ok:r.ok})
}
module.exports={handle}
