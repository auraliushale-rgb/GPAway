'use strict'
const {getUserTier}=require('./ai-sessions')
const {supabaseRest}=require('./supabase')
const {lookupCourseInfo}=require('./ai-tools')
async function handle(req,res,auth){
  res.setHeader('Cache-Control','private, no-store')
  const uid=auth.user.id
  const {code,op,favorite}=req.body||{}
  if(req.method!=='POST'||(op!=='list'&&(typeof code!=='string'||lookupCourseInfo(code)?.code!==code)))
    return res.status(400).json({error:'invalid_course'})
  const table='/rest/v1/gpaway_ai_course_notes'
  const filter='?user_id=eq.'+uid+'&code=eq.'+encodeURIComponent(code)
  if(op==='delete'){
    const r=await supabaseRest(auth.env,table+filter,{method:'DELETE'})
    return res.status(r.ok?200:503).json({ok:r.ok})
  }
  if(await getUserTier(auth.env,uid)==='free')return res.status(403).json({error:'plus_required'})
  if(op==='list'){
    const codes=[]
    for(;;){
      const r=await supabaseRest(auth.env,table+'?user_id=eq.'+uid+'&select=code&favorite=eq.true&order=code&limit=200&offset='+codes.length)
      if(!r.ok)return res.status(503).json({error:'unavailable'})
      const rows=await r.json()
      codes.push(...rows.map(row=>row.code))
      if(rows.length<200)return res.json({codes})
    }
  }
  if(op!=='save'||typeof favorite!=='boolean')
    return res.status(400).json({error:'invalid_note'})
  const r=await supabaseRest(auth.env,table+'?on_conflict=user_id,code',{method:'POST',
    headers:{Prefer:'resolution=merge-duplicates'},body:{user_id:uid,code,favorite}})
  return res.status(r.ok?200:503).json({ok:r.ok})
}
module.exports={handle}
