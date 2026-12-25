const {createHmac}=require('node:crypto')
// Separate deployment variables take priority. Domain separation supports staged rotation.
// 按用途派生密钥。
module.exports=function purposeKey(purpose){
  const explicit=process.env['GPAWAY_'+purpose+'_KEY']
  if(explicit) return createHmac('sha256',explicit).update('gpaway/'+purpose).digest()
  const root=process.env.GPAWAY_KEY_ROOT || process.env.GPAWAY_SUSPENDED_CODE_SECRET ||
    process.env.GPAWAY_ADMIN_SESSION_SECRET || process.env.GPAWAY_SUPABASE_SERVICE_ROLE_KEY
  if(!root) throw Error('Missing server secret')
  return createHmac('sha256',root).update('gpaway/v2/'+purpose).digest()
}
