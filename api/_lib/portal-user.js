const {getAuthenticatedUser,supabaseRest}=require('./supabase')
// 获取门户用户。
module.exports=async function portalUser(request,...args){
 const auth=await getAuthenticatedUser(request,...args)
 if(!auth?.user)return auth
 const version=encodeURIComponent(require('./consent-release.json').version)
   // 执行查询。
   const query=async table=>{
   const result=await supabaseRest(auth.env,'/rest/v1/'+table+'?select=user_id&user_id=eq.'+encodeURIComponent(auth.user.id)+'&terms_version=eq.'+version+'&privacy_version=eq.'+version+'&limit=1')
   if(!result.ok)throw Error()
   const rows=await result.json()
   return rows[0]?.user_id===auth.user.id
 }
 try{
   if(await query('gpaway_agreement_consents'))return auth
   return {status:403,error:'请先在 GPAway 主站完成注册并同意协议，再使用隐私门户。'}
 }catch{return {status:503,error:'暂时无法确认主站注册状态，请稍后重试。'}}
}