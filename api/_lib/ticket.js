const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto')
const key=()=>require('./keys')('SESSION_TICKET')
exports.issue=(token,host,secret=key(),now=Date.now())=>{
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',secret,iv)
  cipher.setAAD(Buffer.from(host))
  const body=cipher.update(JSON.stringify([now+600000,token]))
  return Buffer.concat([iv,body,cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
exports.open=(value,host,secret=key(),now=Date.now())=>{
  try{
    const raw=Buffer.from(value,'base64url')
    if(raw.toString('base64url')!==value)return null
    const cipher=createDecipheriv('aes-256-gcm',secret,raw.subarray(0,12))
    cipher.setAAD(Buffer.from(host))
    cipher.setAuthTag(raw.subarray(-16))
    const [expires,token]=JSON.parse(Buffer.concat([cipher.update(raw.subarray(12,-16)),cipher.final()]).toString())
    return expires>now?token:null
  }catch{return null}
}
const SSO_AAD=Buffer.from('gpaway-sso:.gpaway.cn')
exports.issueSso=(token,secret=key(),now=Date.now(),ttlMs=3600000)=>{
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',secret,iv)
  cipher.setAAD(SSO_AAD)
  const body=cipher.update(JSON.stringify([now+ttlMs,token]))
  return Buffer.concat([iv,body,cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
exports.openSso=(value,secret=key(),now=Date.now())=>{
  try{
    const raw=Buffer.from(value,'base64url')
    if(raw.toString('base64url')!==value)return null
    const cipher=createDecipheriv('aes-256-gcm',secret,raw.subarray(0,12))
    cipher.setAAD(SSO_AAD)
    cipher.setAuthTag(raw.subarray(-16))
    const [expires,token]=JSON.parse(Buffer.concat([cipher.update(raw.subarray(12,-16)),cipher.final()]).toString())
    return expires>now?token:null
  }catch{return null}
}