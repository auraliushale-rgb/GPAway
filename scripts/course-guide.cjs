const fs=require('node:fs'),z=require('node:zlib')
const offline=process.argv.includes('--local')
const root=offline?'':'assets/'
const edit=(path,changes)=>{
 let s=fs.readFileSync(path,'utf8').replace(/\r\n/g,'\n')
 for(const [from,to] of changes){
  if(s.split(from).length!==2)throw Error('Unexpected markup in '+path+': '+from)
  s=s.replace(from,()=>to)
 }
 return s
}
const core=edit(offline?'core.js':'assets/core-app.js',[
 ["view === 'planned' || view === 'minor'","view === 'planned' || view === 'minor' || view === 'guide'"],
 ["let system = 'US'", "let system = 'US', chinaGuide = false"],
 ["system = key\n", "system = key\n    chinaGuide = false\n"],
 ["button.dataset.system === system : button.dataset.usview", "button.dataset.system === system && Boolean(button.dataset.cnGuide) === chinaGuide : button.dataset.usview"],
 ["if (action.system && (page !== 'courses' || action.system !== system)) {","if (action.system && (page !== 'courses' || action.system !== system || chinaGuide !== Boolean(action.cnGuide))) {\n      chinaGuide = Boolean(action.cnGuide)"],
 ["if (system === 'US') usView = nextView","if (system === 'US') usView = nextView\n    else chinaGuide = false"],
 ["    system = 'US'\n    usView = 'registered'", "    system = 'US'\n    chinaGuide = false\n    usView = 'registered'"],
 ['    if (showingMinor) {',`    $('cg-cn-mobile').hidden = system !== 'China'
    for(const b of $('cg-cn-mobile').querySelectorAll('button')) b.setAttribute('aria-selected', String(Boolean(b.dataset.cnGuide)===chinaGuide))
    if(system === 'China' ? chinaGuide : usView === 'guide'){
      $('china-search-wrap').hidden = true
      $('us-search-wrap').hidden = true
      $('course-search-results').hidden = true
      $('course-feedback').textContent = ''
      list.hidden = false
      window.renderCourseGuide(list,system === 'China')
      return
    }
    if (showingMinor) {`],
 ['function filterCourses() {',"function filterCourses() {\n    if(system === 'China' ? chinaGuide : usView === 'guide') return"]
])
const page=edit('index.html',[
 ['compliance-auth-patch.js?v=20261211-login-feedback','compliance-auth-patch.js?v=landing1'],
 ['<button data-system="China">中方课程</button>', '<div class="nav-branch"><div class="nav-branch-label">中方课程</div><div class="course-navigation-views" role="group" aria-label="中方课程分类"><button data-system="China">课程记录</button><button data-system="China" data-cn-guide="1">课程导览</button></div></div>'],
 ['<div class="m-subpills-wrap" id="m-us-subpills-wrap">','<div id="cg-cn-mobile" role="group" aria-label="中方课程分类" hidden><button type="button" class="m-pill" data-system="China">课程记录</button><button type="button" class="m-pill" data-system="China" data-cn-guide="1">课程导览</button></div><div class="m-subpills-wrap" id="m-us-subpills-wrap">'],
 ['<button data-usview="minor"', '<button data-usview="guide">课程导览</button>\n              <button data-usview="minor"'],
 ['<button type="button" class="m-pill" data-m-view="minor"', '<button type="button" class="m-pill" data-m-view="guide" aria-selected="false">课程导览</button>\n              <button type="button" class="m-pill" data-m-view="minor"'],
 ['</head>', '<link rel="stylesheet" href="./assets/guide.css?v=11"></head>'],
 ['<script src="./assets/core-app.js?v=20261212-actions" defer></script>','<script src="./assets/guide.js?v=12" defer></script><script src="./assets/core-app.js?v=20261213-search" defer></script>']
])
let minorCatalog=[]
if(!offline){
 const data=z.gunzipSync(Buffer.from(fs.readFileSync('scripts/catalog.b64','ascii'),'base64'))
 if(JSON.parse(data).length!==4553)throw Error('Incomplete catalog')
 minorCatalog=JSON.parse(data).map(({id,subject,w,u})=>({
   code:id,subject,title:(w||u).cn||(w||u).en,en:(w||u).en,credits:Number.parseFloat((w||u).credit),
   campus:w?(u?'两校':'温肯'):'美肯',alias:w&&u?[u.cn,u.en].join(' '):''
 }))
 fs.writeFileSync('assets/course-data.json',data)
}
// Registration records must resolve course IDs before the first page renders.
const minors=JSON.parse(fs.readFileSync('assets/kean-minors.json','utf8'))
fs.writeFileSync(offline?'core-test.js':'assets/core-app.js', 'const minorCatalog = '+JSON.stringify(minorCatalog)+';\nconst keanMinors = '+JSON.stringify(minors)+';\n'+core)
fs.writeFileSync(offline?'guide-test.html':'index.html',page)

const router=edit(offline?'auth10.js':'assets/compliance-auth-patch.js',[
 ["} else if (p === '/courses/china') {",`} else if (p === '/courses/us/guide') {
          document.querySelector('#course-navigation [data-usview="guide"]')?.click();
        } else if (p === '/courses/china/guide') {
          document.querySelector('#course-navigation [data-cn-guide]')?.click();
        } else if (p === '/courses/china') {`],
 ["else if (t.matches('[data-usview=\"minor\"],",`else if (t.matches('[data-usview="guide"], [data-m-view="guide"]')) setAppPath('/courses/us/guide');
      else if (t.matches('[data-cn-guide]')) setAppPath('/courses/china/guide');
      else if (t.matches('[data-usview="minor"],`]
])
fs.writeFileSync(offline?'router-test.js':'assets/compliance-auth-patch.js',router)
if(!offline)for(const route of ['courses/us/guide','courses/china/guide']){
 fs.mkdirSync(route,{recursive:true})
 fs.writeFileSync(route+'/index.html',page)
}
