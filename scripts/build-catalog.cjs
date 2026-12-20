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

function replaceOnce(src,from,to,label){
 const parts=src.split(from)
 if(parts.length!==2)throw Error('Expected exactly 1 match for '+label+', got '+(parts.length-1))
 return parts[0]+to+parts[1]
}

let coreApp=fs.readFileSync('assets/core-app.js','utf8').replace(/\r\n/g,'\n')
coreApp=replaceOnce(
 coreApp,
 '    let busy=false,remaining=null',
 '    let busy=false,remaining=null,dailyLimit=5,isUnlimited=false',
 'quota state init'
)
coreApp=replaceOnce(
 coreApp,
 `    function sync(){
      const localOnly=remaining===0&&(studyPrivacyReply(field.value)||(!file&&studyLocalAnswer(field.value,[],web.getAttribute('aria-pressed')==='true')))
      send.disabled=busy||reading||(!file&&!field.value.trim())||(remaining===0&&!localOnly)
      web.disabled=toggle.disabled=slider.disabled=add.disabled=chip.querySelector('button').disabled=busy||reading
      model.disabled=busy
      for(const prompt of prompts) prompt.disabled=busy || reading || remaining===0
      counter.textContent=remaining===null?'':remaining?'剩余 '+remaining+'/5':'今日已用完'
    }`,
 `    function sync(){
      const exhausted=!isUnlimited&&remaining===0
      const localOnly=exhausted&&(studyPrivacyReply(field.value)||(!file&&studyLocalAnswer(field.value,[],web.getAttribute('aria-pressed')==='true')))
      send.disabled=busy||reading||(!file&&!field.value.trim())||(exhausted&&!localOnly)
      web.disabled=toggle.disabled=slider.disabled=add.disabled=chip.querySelector('button').disabled=busy||reading
      model.disabled=busy
      for(const prompt of prompts) prompt.disabled=busy || reading || exhausted
      counter.textContent=isUnlimited?'无限次':remaining===null?'':remaining?'剩余 '+remaining+'/'+dailyLimit:'今日已用完'
    }`,
 'quota sync function'
)
coreApp=replaceOnce(
 coreApp,
 '      if(question&&!local&&remaining===0) return',
 '      if(question&&!local&&!isUnlimited&&remaining===0) return',
 'quota send guard'
)
coreApp=replaceOnce(
 coreApp,
 '        if(Number.isInteger(result.remaining)) remaining=result.remaining',
 `        if(typeof result.unlimited==='boolean') isUnlimited=result.unlimited
        if(Number.isInteger(result.limit)&&result.limit>=0) dailyLimit=result.limit
        if(isUnlimited) remaining=null
        else if(Number.isInteger(result.remaining)) remaining=result.remaining`,
 'quota response update'
)

const i18nBootstrap = "if(typeof window!=='undefined'&&window.GPAwayI18n?.isEn?.()){window.GPAwayI18n.applyEnglishCatalog?.(courseCatalog,minorCatalog,keanMinors);window.GPAwayI18n.applyEnglishAppPlans?.();}\n"
fs.writeFileSync('assets/core-bundle.js', 'const courseCatalog = '+JSON.stringify(courseCatalog)+';\nconst minorCatalog = '+JSON.stringify(minorCatalog)+';\nconst keanMinors = '+JSON.stringify(minors)+';\n'+i18nBootstrap+require('../api/_lib/study-privacy').toString()+';\n'+coreApp)
