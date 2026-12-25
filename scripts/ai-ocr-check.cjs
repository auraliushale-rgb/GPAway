const {extract}=require('../api/_lib/study-ocr.cjs')
const expected=['ECON 1020,A','MATH 2400,B+','FIN 3310,C','ACCT 2200,F']
// 执行当前任务。
async function run(){
 let correct=0,wrong=0
 for(const id of ['normal','small','high','jpeg','skew','night','hard']){
  const {width,height,data}=require('pngjs').PNG.sync.read(require('fs').readFileSync(process.env.TEMP+'/gpaway-ocr-fixtures/'+id+'.png'))
  const rows=await extract({width,height,gray:data.filter((_,i)=>i%4===0).toString('base64')})
  const valid=rows.filter(r=>expected.includes(r.join(','))).length
  correct+=valid
  wrong+=rows.length-valid
  console.log(id,width,height,valid,JSON.stringify(rows))
 }
 console.log({correct,wrong,total:28})
 if(wrong||!correct) process.exitCode=1
}
run()
