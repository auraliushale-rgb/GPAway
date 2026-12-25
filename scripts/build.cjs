const esbuild = require('esbuild')
const fs = require('node:fs')
const aiUpgrade = require('./inject-ai-upgrade.cjs')
aiUpgrade.patchPreBuild()
require('./sync-legal-static.cjs')
require('./inject-admin-ai.cjs')
aiUpgrade.patchAdmin()
require('./inject-admin-security.cjs')
require('./polish-welcome-hero.cjs')
require('./inject-user-security.cjs')
require('./inject-i18n.cjs')
aiUpgrade.patchPostBuild()
require('./build-catalog.cjs')
require('./build-study.cjs')
require('./build-plugin.cjs')

// Apply surgical OAuth resilience patches when bundling cloud-account.js without mutating source
{
  let entry = fs.readFileSync('assets/cloud-account-entry.js', 'utf8').replace(/\r\n/g, '\n')
  const patchOnce = (from, to, label) => {
    const parts = entry.split(from)
    if (parts.length !== 2) throw Error('Expected 1 match for ' + label + ', got ' + (parts.length - 1))
    entry = parts[0] + to + parts[1]
  }
  patchOnce(
    'sessionStorage.setItem(googleRequestKey, JSON.stringify({ verifier, nonce, state, returnTo, startedAt: Date.now() }));',
    `const reqPayload = JSON.stringify({ verifier, nonce, state, returnTo, startedAt: Date.now() });
      try { sessionStorage.setItem(googleRequestKey, reqPayload); } catch {}
      try {
        const domainAttr = isGpawayDomain() ? '; Domain=.gpaway.cn' : '';
        const secureAttr = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = \`gpaway_oauth_req=\${encodeURIComponent(reqPayload)}; Path=/\${domainAttr}\${secureAttr}; SameSite=Lax; Max-Age=600\`;
      } catch {}`,
    'google oauth cookie fallback'
  )
  patchOnce(
    'async function initialize() {',
    `let _resolveCloudReady;
window.__gpawayCloudReady = new Promise(resolve => { _resolveCloudReady = resolve; });
async function initialize() {`,
    'cloud ready promise init'
  )
  patchOnce(
    '  if (sessionStorage.getItem(pendingKey)) {',
    `  _resolveCloudReady?.(true);
  if (sessionStorage.getItem(pendingKey)) {`,
    'cloud ready promise resolve'
  )
  patchOnce(
    'initialize().catch(() => {',
    `initialize().catch(() => {
  _resolveCloudReady?.(false);`,
    'cloud ready promise reject fallback'
  )
  const tmpEntry = 'assets/.cloud-account-entry.build.js'
  fs.writeFileSync(tmpEntry, entry)
  try {
    esbuild.buildSync({
      entryPoints: [tmpEntry], bundle: true, minify: true,
      format: 'iife', outfile: 'assets/cloud-account.js'
    })
  } finally {
    if (fs.existsSync(tmpEntry)) fs.unlinkSync(tmpEntry)
  }
}

esbuild.buildSync({
  entryPoints: [require.resolve('sanitize-html')], bundle: true, platform: 'node',
  format: 'cjs', outfile: 'api/_lib/legal-sanitizer.cjs'
})

esbuild.buildSync({
  entryPoints:['assets/glisse-ui.jsx'],bundle:true,minify:true,format:'iife',
  define:{'process.env.NODE_ENV':'"production"'},outfile:'assets/glisse-ui.js'
})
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