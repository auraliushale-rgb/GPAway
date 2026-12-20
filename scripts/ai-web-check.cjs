'use strict'
const {search}=require('../api/_lib/study-search')
const web=require('../api/_lib/web-evidence')
;(async()=>{
 for(const q of ['2026年温州肯恩大学学费','2026年香港大学硕士申请截止日期','温州肯恩大学学费','香港大学硕士申请截止日期','香港大学图书馆']){
  try{
   const rows=await search({问题:q,最近对话:[],平台资料:{课程导览:[]}})
   const sources=[]
   const notice=web.volatile(q,rows,sources)
   console.log('AIWEB '+JSON.stringify([q,rows.map(x=>[new URL(x.url).hostname,web.label(x)]),notice?{links:sources.length,verified:notice.includes('官网摘录')}:null]))
  }catch{console.log('AIWEB '+q+' unavailable')}
 }
})()
