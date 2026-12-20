const esbuild = require('esbuild')
require('./sync-legal-static.cjs')
require('./inject-admin-ai.cjs')
require('./polish-welcome-hero.cjs')
require('./build-catalog.cjs')
require('./build-study.cjs')
require('./build-plugin.cjs')
esbuild.buildSync({
  entryPoints: ['assets/cloud-account-entry.js'], bundle: true, minify: true,
  format: 'iife', outfile: 'assets/cloud-account.js'
})
esbuild.buildSync({
  entryPoints: [require.resolve('sanitize-html')], bundle: true, platform: 'node',
  format: 'cjs', outfile: 'api/_lib/legal-sanitizer.cjs'
})

esbuild.buildSync({
  entryPoints:['assets/glisse-ui.jsx'],bundle:true,minify:true,format:'iife',
  define:{'process.env.NODE_ENV':'"production"'},outfile:'assets/glisse-ui.js'
})
const fs=require('node:fs')
fs.writeFileSync('assets/fonts/welcome-ext.woff2',Buffer.from(fs.readFileSync('scripts/welcome-ext.b64','ascii').replace(/\s+/g,''),'base64'))
const {createHash}=require('node:crypto')
const hashes=new Map()
function stamp(url,path){
  const file=path.replace(/^\.?\//,'')
  if(!fs.existsSync(file))throw Error('Missing local asset '+file)
  if(!hashes.has(file))hashes.set(file,createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0,12))
  return path+'?v='+hashes.get(file)
}
for(const page of fs.readdirSync('.').filter(file=>file.endsWith('.html'))){
  const html=fs.readFileSync(page,'utf8')
  const updated=html.replace(/(?<=(?:src|href)=["'])(\.?\/assets\/[\w./-]+\.(?:css|js|zip))(?:\?v=[\w.-]+)?(?=["'])/g,stamp)
  if(html!==updated)fs.writeFileSync(page,updated)
}

if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='stage3-ocr-db33072'&&process.env.VERCEL_GIT_COMMIT_MESSAGE?.startsWith('[compare]')){
 for(const flag of ['','--pro']){
   require('node:child_process').spawnSync(process.execPath,['scripts/ai-eval.cjs','--live',flag],{stdio:'inherit',timeout:210000})
 }
 require('node:child_process').execFileSync(process.execPath,['scripts/ai-web-check.cjs'],{stdio:'inherit'})
}
