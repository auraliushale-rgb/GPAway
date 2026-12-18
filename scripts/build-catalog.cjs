const fs=require('node:fs'),z=require('node:zlib')
let minorCatalog
{
 const data=z.gunzipSync(Buffer.from(fs.readFileSync('scripts/catalog.b64','ascii'),'base64'))
 if(JSON.parse(data).length!==4553)throw Error('Incomplete catalog')
 minorCatalog=JSON.parse(data).map(({id,subject,w,u})=>({
   code:id,subject,title:(w||u).cn||(w||u).en,en:(w||u).en,credits:Number.parseFloat((w||u).credit),
   campus:w?(u?'两校':'温肯'):'美肯',alias:w&&u?[u.cn,u.en].join(' '):''
 }))
 fs.writeFileSync('assets/course-data.json',data)
}
// Registration records must resolve course IDs before the first page renders.
const {refs,over}=require('./catalog-overrides.json')
const index=new Map(minorCatalog.map(r=>[r.code.replace(/\s/g,''),[r.title,r.credits,r.en]]))
const courseCatalog=Object.fromEntries(refs.map(code=>{
 const row=Object.assign([...(index.get(code.replace(/\s/g,''))||[])],over[code])
 if(!row[0]||(row[1]!==null&&!Number.isFinite(row[1])))throw Error('Invalid course '+code)
 return [code,row]
}))
const minors=JSON.parse(fs.readFileSync('assets/kean-minors.json','utf8'))
fs.writeFileSync('assets/core-bundle.js', 'const courseCatalog = '+JSON.stringify(courseCatalog)+';\nconst minorCatalog = '+JSON.stringify(minorCatalog)+';\nconst keanMinors = '+JSON.stringify(minors)+';\n'+require('../api/_lib/study-privacy').toString()+';\n'+fs.readFileSync('assets/core-app.js','utf8'))
