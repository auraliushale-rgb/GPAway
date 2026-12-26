'use strict'
const {supabaseRest}=require('./supabase')
const table='/rest/v1/gpaway_ai_model_cooldowns'
const local=new Map()
const delays={401:600,403:600,404:300,429:45,502:30,503:30,504:30}
async function recordFailure(env,model,status){
  if(!delays[status]||!model.slug)return
  const localExpiry=new Date(Date.now()+delays[status]*1000).toISOString()
  const retry_at=[401,403].includes(status)?'infinity':localExpiry
  local.set(model.slug,localExpiry)
  if(!env?.serviceKey)return
  try{
    const r=await supabaseRest(env,table+'?on_conflict=slug',{method:'POST',
      headers:{Prefer:'resolution=merge-duplicates'},body:{slug:model.slug,status,retry_at}})
    if(!r.ok)console.warn('model cooldown unavailable',r.status)
  }catch{console.warn('model cooldown unavailable')}
}
async function unavailableModels(env){
  const now=new Date().toISOString()
  for(const [slug,until] of local)if(until<=now)local.delete(slug)
  const blocked=new Set(local.keys())
  if(env?.serviceKey){
    try{
      const r=await supabaseRest(env,table+'?select=slug&retry_at=gt.'+encodeURIComponent(now))
      if(r.ok)for(const row of await r.json())blocked.add(row.slug)
    }catch{ /* 本地冷却仍有效 */ }
  }
  return blocked
}
async function clearFailure(env,slug){
  const r=await supabaseRest(env,table+'?slug=eq.'+encodeURIComponent(slug),{method:'DELETE'})
  if(!r.ok)throw Error('Model health update failed')
  local.delete(slug)
}
module.exports={recordFailure,unavailableModels,clearFailure}
