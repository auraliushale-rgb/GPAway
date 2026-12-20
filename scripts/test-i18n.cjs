const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')

const DASH_RE = /[\u2013\u2014]/
const CJK_RE = /[\u4e00-\u9fff]/

test('i18n-core cleanEnTitle normalizes ALL-CAPS Kean titles and strips stray notes', () => {
  const core = require('../assets/i18n-core.js')
  assert.equal(core.cleanEnTitle('PRINCIPLES OF ACCOUNTING I'), 'Principles of Accounting I')
  assert.equal(core.cleanEnTitle('FINANCIAL INSTITUTIONS AND MARKETS'), 'Financial Institutions and Markets')
  assert.equal(core.cleanEnTitle('Corporate Finance I'), 'Corporate Finance I')
  assert.equal(core.cleanEnTitle('Accounting Information System （blan ket waiver of ACCT2232'), 'Accounting Information System')
  assert.equal(core.cleanEnTitle('PRECALCULUS FOR BUSINESS'), 'Precalculus for Business')
})

test('i18n-legal-en covers every block of legal-defaults.json with zero CJK and zero dashes', () => {
  const defaults = JSON.parse(fs.readFileSync('api/_lib/legal-defaults.json', 'utf8'))
  const { LEGAL_EN } = require('../assets/i18n-legal-en.js')

  for (const [docKey, defDoc] of Object.entries(defaults)) {
    assert.ok(LEGAL_EN[docKey]?.blocks, `Missing LEGAL_EN.${docKey}.blocks`)
    const expectedIds = Object.keys(defDoc.blocks)
    const actualIds = Object.keys(LEGAL_EN[docKey].blocks)
    assert.deepEqual(actualIds.sort(), expectedIds.sort(), `Block ID mismatch in LEGAL_EN.${docKey}`)
    for (const id of expectedIds) {
      const html = LEGAL_EN[docKey].blocks[id]
      assert.ok(html && html.length > 40, `Empty or short English legal block: ${docKey}.${id}`)
      assert.ok(!CJK_RE.test(html), `Stray CJK character in LEGAL_EN.${docKey}.${id}`)
      assert.ok(!DASH_RE.test(html), `Found em/en dash in LEGAL_EN.${docKey}.${id}`)
    }
  }
})

test('i18n-dict-en and welcome-i18n contain zero em-dashes or en-dashes in English outputs', () => {
  const { DICT_EN } = require('../assets/i18n-dict-en.js')
  for (const [zh, en] of Object.entries(DICT_EN.EXACT)) {
    assert.ok(!DASH_RE.test(en), `Dash in DICT_EN.EXACT[${zh}]: ${en}`)
  }
  for (const [zh, en] of DICT_EN.FRAGMENTS) {
    assert.ok(!DASH_RE.test(en), `Dash in DICT_EN.FRAGMENTS[${zh}]: ${en}`)
  }
  for (const [, rep] of DICT_EN.PATTERNS) {
    if (typeof rep === 'string') {
      assert.ok(!DASH_RE.test(rep), `Dash in DICT_EN.PATTERNS replacement: ${rep}`)
    }
  }

  const welcomeSrc = fs.readFileSync('assets/welcome-i18n.js', 'utf8')
  assert.ok(!DASH_RE.test(welcomeSrc), 'welcome-i18n.js must not contain em-dashes or en-dashes')
})

test('i18n-catalog-en applies official English titles and full metadata without CJK or dashes', () => {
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
        note: '六门固定必修。',
        groups: [{
          title: '必修',
          rule: '选两门。',
          rows: [['FIN 3310', '基础金融 I', 3, '可重复修读']]
        }]
      }
    ]
    cat.applyEnglishCatalog(courseCatalog, minorCatalog, keanMinors)
    assert.equal(courseCatalog['FIN 3310'][0], 'Corporate Finance I')
    assert.equal(courseCatalog['ACCT 2200'][0], 'Principles of Accounting I')
    assert.equal(minorCatalog[0].campus, 'Both Campuses')
    assert.equal(minorCatalog[1].campus, 'Wenzhou-Kean')
    assert.equal(keanMinors[0].name, 'Acting for the Camera')
    assert.equal(keanMinors[0].grade, 'Minimum grade C per course')
    assert.equal(keanMinors[0].note, '6 fixed required courses.')
    assert.equal(keanMinors[0].groups[0].title, 'Required')
    assert.equal(keanMinors[0].groups[0].rule, 'Choose 2 courses.')
    assert.equal(keanMinors[0].groups[0].rows[0][1], 'Corporate Finance I')
    assert.equal(keanMinors[0].groups[0].rows[0][3], 'Repeatable for credit')

    // Ensure every TEXT_MAP_EN value is CJK-free and dash-free
    for (const [k, v] of Object.entries(cat.TEXT_MAP_EN)) {
      assert.ok(!CJK_RE.test(v), `Stray CJK in TEXT_MAP_EN[${k}]: ${v}`)
      assert.ok(!DASH_RE.test(v), `Dash in TEXT_MAP_EN[${k}]: ${v}`)
    }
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

  for (const file of ['index.html', 'privacy.html', 'terms.html', 'suspended.html', 'appeal.html']) {
    const html = fs.readFileSync(file, 'utf8')
    assert.match(html, /\/assets\/i18n-dict-en\.js\?v=[0-9a-f]{12}/, `${file} missing i18n-dict-en.js`)
  }

  for (const file of ['index.html', 'privacy.html', 'terms.html']) {
    const html = fs.readFileSync(file, 'utf8')
    assert.match(html, /\/assets\/i18n-legal-en\.js\?v=[0-9a-f]{12}/, `${file} missing i18n-legal-en.js`)
  }

  const adminHtml = fs.readFileSync('admin.html', 'utf8')
  assert.ok(!adminHtml.includes('i18n-core.js'), 'admin.html must NOT load i18n-core.js')
  assert.ok(!adminHtml.includes('site-i18n.js'), 'admin.html must NOT load site-i18n.js')
  assert.ok(!adminHtml.includes('i18n-en.css'), 'admin.html must NOT load i18n-en.css')
  assert.ok(!adminHtml.includes('i18n-dict-en.js'), 'admin.html must NOT load i18n-dict-en.js')
  assert.ok(!adminHtml.includes('i18n-legal-en.js'), 'admin.html must NOT load i18n-legal-en.js')

  const welcomeHtml = fs.readFileSync('welcome.html', 'utf8')
  assert.ok(welcomeHtml.includes('id="lang-toggle"'))
  assert.match(welcomeHtml, /\/assets\/welcome-i18n\.js\?v=[0-9a-f]{12}/)
  assert.ok(welcomeHtml.includes('/assets/see-beyond-cn.svg'))

  const indexHtml = fs.readFileSync('index.html', 'utf8')
  assert.match(indexHtml, /\/assets\/i18n-catalog-en\.js\?v=[0-9a-f]{12}/)
  assert.ok(!indexHtml.includes('./assets/'), 'index.html should use root-relative /assets/ paths')

  const bundle = fs.readFileSync('assets/core-bundle.js', 'utf8')
  assert.ok(bundle.includes('applyEnglishCatalog'))

  const sitemap = fs.readFileSync('sitemap.xml', 'utf8')
  assert.ok(!sitemap.includes('.html'), 'sitemap.xml should only list extensionless canonical URLs')

  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))
  assert.ok(vercel.routes.some(r => r.has?.some(h => h.value === 'www.gpaway.cn')))
  assert.ok(vercel.routes.some(r => r.src === '^/legal$' && r.headers?.Location === 'https://gpaway.cn/legal/privacy'))
})
