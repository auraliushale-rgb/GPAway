const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto')
// 获取会话票据专用密钥。
const key=()=>require('./keys')('SESSION_TICKET')
// 签发票据。
exports.issue=(token,host,secret=key(),now=Date.now())=>{
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',secret,iv)
  cipher.setAAD(Buffer.from(host))
  const body=cipher.update(JSON.stringify([now+600000,token]))
  return Buffer.concat([iv,body,cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
// 核对票据绑定的主机和过期时间，验证失败时返回空值。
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
// 签发单点登录票据。
exports.issueSso=(token,secret=key(),now=Date.now(),ttlMs=3600000)=>{
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',secret,iv)
  cipher.setAAD(SSO_AAD)
  const body=cipher.update(JSON.stringify([now+ttlMs,token]))
  return Buffer.concat([iv,body,cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
// 校验单点登录票据。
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