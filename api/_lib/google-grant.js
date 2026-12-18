const ticket = require('./ticket')
const name = '__Host-gpaway-google'
const cookie = value => name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(value ? 600 : 0)
function seal(token, subject, host, key) {
  if (!subject || !token) return ''
  return ticket.issue({subject,token}, 'google:'+host, key)
}
function read(value, host, subject, key) {
  if (!value || !subject) return null
  const grant=ticket.open(value,'google:'+host,key)
  return grant?.subject===subject ? grant.token : null
}
function current(value, host) {
  return value && ticket.open(value,'google:'+host)?.token
}
module.exports={name,cookie,seal,read,current}
