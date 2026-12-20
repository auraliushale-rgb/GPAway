'use strict'
// Only fixed-size grayscale pixels. No file decoder, metadata, URLs, or remote language downloads.
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
function pairs(text){
 const rows=new Map()
 for(const line of text.split(/\r?\n/)){
   const m=line.trim().match(/^([A-Z]{2,7})[ \t*-]*(\d{4}[A-Z]?)[ \t|:]+([A-D][+-]?|F|P|NP|W|I)$/)
   if(!m) continue
   const code=m[1]+' '+m[2]
   if(!require('./study').knownCourse(code)) continue
   if(rows.has(code)&&rows.get(code)!==m[3]) return []
   rows.set(code,m[3])
 }
 return rows.size>24?[]:[...rows]
}
async function recognize({width,height,gray}){
 const core=await require('tesseract.js-core/tesseract-core-lstm.wasm.js')({print:()=>{},printErr:()=>{}})
 const file=require.resolve('@tesseract.js-data/eng/4.0.0/eng.traineddata.gz')
 const trained=require('node:zlib').gunzipSync(require('node:fs').readFileSync(file))
 core.FS.writeFile('/eng.traineddata',trained)
 const api=new core.TessBaseAPI()
 if(api.Init('/','eng',1)!==0) throw Error('OCR unavailable')
 api.SetPageSegMode(6)
 const ptr=core._malloc(width*height)
 core.HEAPU8.set(Buffer.from(gray,'base64'),ptr)
 api.SetImage(ptr,width,height,1,width)
 const text=api.GetUTF8Text()
 return api.MeanTextConf()>=70?pairs(text):[]
}
function extract(scan){
 const {width,height,gray}=scan||{}
 if(![width,height].every(n=>Number.isInteger(n)&&n>=16&&n<=2000)||width*height>1500000||
    typeof gray!=='string'||gray.length!==4*Math.ceil(width*height/3)||!/^[A-Za-z0-9+/]+=*$/.test(gray)||
    Buffer.from(gray,'base64').length!==width*height) return Promise.resolve([])
 return new Promise(resolve=>{
   const worker=new Worker(__filename,{env:{},workerData:{width,height,gray}})
   const timer=setTimeout(()=>finish([]),8000)
   function finish(result){
     clearTimeout(timer)
     resolve(result)
     worker.terminate()
   }
   worker.once('message',finish)
   worker.once('error',()=>finish([]))
   worker.once('exit',()=>{clearTimeout(timer);resolve([])})
 })
}
if(!isMainThread&&parentPort&&workerData?.gray) recognize(workerData).then(r=>parentPort.postMessage(r)).catch(()=>parentPort.postMessage([]))
module.exports={extract,pairs}
