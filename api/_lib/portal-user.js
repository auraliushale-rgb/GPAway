const {getAuthenticatedUser,supabaseRest}=require('./supabase')
module.exports=async function portalUser(request,...args){
 const auth=await getAuthenticatedUser(request,...args)
 if(!auth?.user)return auth
 const query=async table=>{
   const result=await supabaseRest(auth.env,'/rest/v1/'+table+'?select=user_id&user_id=eq.'+encodeURIComponent(auth.user.id)+'&limit=1')
   if(!result.ok)throw Error()
   const rows=await result.json()
   return rows[0]?.user_id===auth.user.id
 }
 try{
   if(await query('gpaway_agreement_consents'))return auth
   const meta=auth.user.user_metadata||{}
   if(meta.gpaway_agreement&&meta.gpaway_privacy_version&&await query('gpaway_account_state'))return auth
   return {status:403,error:'请先在 GPAway 主站完成注册并同意协议，再使用隐私门户。'}
 }catch{return {status:503,error:'暂时无法确认主站注册状态，请稍后重试。'}}
}