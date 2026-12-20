const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

test('i18n-core cleanEnTitle normalizes ALL-CAPS Kean titles and strips stray notes', () => {
  const core = require('../assets/i18n-core.js')
  assert.equal(core.cleanEnTitle('PRINCIPLES OF ACCOUNTING I'), 'Principles of Accounting I')
  assert.equal(core.cleanEnTitle('FINANCIAL INSTITUTIONS AND MARKETS'), 'Financial Institutions and Markets')
  assert.equal(core.cleanEnTitle('Corporate Finance I'), 'Corporate Finance I')
  assert.equal(core.cleanEnTitle('Accounting Information System （blan ket waiver of ACCT2232'), 'Accounting Information System')
  assert.equal(core.cleanEnTitle('PRECALCULUS FOR BUSINESS'), 'Precalculus for Business')
})

test('i18n-catalog-en applies official English titles to courseCatalog, minorCatalog, and keanMinors', () => {
  const core = require('../assets/i18n-core.js')
  const cat = require('../assets/i18n-catalog-en.js')
  global.window = { GPAwayI18n: { ...core, ...cat } }
  try {
    const courseCatalog = {
      'FIN 3310': ['基础金融 I', 3, 'Corporate Finance I'],
      'ACCT 2200': ['会计学原理 I', 3, 'PRINCIPLES OF ACCOUNTING I']
    }
    const minorCatalog = [
      { code: 'FIN 3310', title: '基础金融 I', en: 'Corporate Finance I', campus: '两校' },
      { code: 'ACCT 2200', title: '会计学原理 I', en: 'PRINCIPLES OF ACCOUNTING I', campus: '温肯' }
    ]
    const keanMinors = [
      {
        name: '影视表演',
        english: 'Acting for the Camera',
        grade: '单科≥C',
        groups: [{ title: '必修', rows: [['FIN 3310', '基础金融 I', 3]] }]
      }
    ]
    cat.applyEnglishCatalog(courseCatalog, minorCatalog, keanMinors)
    assert.equal(courseCatalog['FIN 3310'][0], 'Corporate Finance I')
    assert.equal(courseCatalog['ACCT 2200'][0], 'Principles of Accounting I')
    assert.equal(minorCatalog[0].campus, 'Both Campuses')
    assert.equal(minorCatalog[1].campus, 'WKU')
    assert.equal(keanMinors[0].name, 'Acting for the Camera')
    assert.equal(keanMinors[0].grade, 'Min. grade C per course')
    assert.equal(keanMinors[0].groups[0].title, 'Required')
    assert.equal(keanMinors[0].groups[0].rows[0][1], 'Corporate Finance I')
  } finally {
    delete global.window
  }
})

test('Built HTML pages wire i18n cleanly, exclude admin.html, keep calligraphy, and normalize paths', () => {
  const nonAdmin = ['welcome.html', 'index.html', 'privacy.html', 'terms.html', 'suspended.html', 'appeal.html']
  for (const file of nonAdmin) {
    const html = fs.readFileSync(file, 'utf8')
    assert.match(html, /\/assets\/i18n-core\.js\?v=[0-9a-f]{12}/, `${file} missing i18n-core.js`)
    assert.match(html, /\/assets\/i18n-en\.css\?v=[0-9a-f]{12}/, `${file} missing i18n-en.css`)
    assert.match(html, /<link rel="canonical" href="https:\/\//, `${file} missing canonical link`)
  }

  const adminHtml = fs.readFileSync('admin.html', 'utf8')
  assert.ok(!adminHtml.includes('i18n-core.js'), 'admin.html must NOT load i18n-core.js')
  assert.ok(!adminHtml.includes('site-i18n.js'), 'admin.html must NOT load site-i18n.js')
  assert.ok(!adminHtml.includes('i18n-en.css'), 'admin.html must NOT load i18n-en.css')

  const welcomeHtml = fs.readFileSync('welcome.html', 'utf8')
  assert.ok(welcomeHtml.includes('id="lang-toggle"'))
  assert.match(welcomeHtml, /\/assets\/welcome-i18n\.js\?v=[0-9a-f]{12}/)
  assert.ok(welcomeHtml.includes('/assets/see-beyond-cn.svg'))

  const indexHtml = fs.readFileSync('index.html', 'utf8')
  assert.match(indexHtml, /\/assets\/i18n-catalog-en\.js\?v=[0-9a-f]{12}/)
  assert.ok(!indexHtml.includes('./assets/'), 'index.html should use root-relative /assets/ paths')
  assert.ok(!indexHtml.includes('privacy.gpaway.cn/legal'), 'index.html should link canonical gpaway.cn/legal/privacy')

  const bundle = fs.readFileSync('assets/core-bundle.js', 'utf8')
  assert.ok(bundle.includes('applyEnglishCatalog'))

  const sitemap = fs.readFileSync('sitemap.xml', 'utf8')
  assert.ok(!sitemap.includes('.html'), 'sitemap.xml should only list extensionless canonical URLs')

  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))
  assert.ok(vercel.routes.some(r => r.has?.some(h => h.value === 'www.gpaway.cn')))
  assert.ok(vercel.routes.some(r => r.src === '^/legal$' && r.headers?.Location === 'https://gpaway.cn/legal/privacy'))
})
