const GPAwayGE = (() => {
  'use strict'

  // 判断是否使用英文。
  const isEn = () => Boolean(typeof window !== 'undefined' && window.GPAwayI18n?.isEn?.())
  const GROUP_EN = {
    humanities: 'Humanities',
    'social-science': 'Social Sciences',
    math: 'Mathematics and Computer Science',
    'lab-science': 'Laboratory Sciences',
    'non-lab-science': 'Non-Laboratory Sciences'
  }
  const GE_EN_FALLBACK = {
    'AH 1700': 'Art History: Prehistoric to Medieval',
    'AH 1701': 'Art History: Renaissance to Modern',
    'ASL 1101': 'American Sign Language I',
    'ASL 1102': 'American Sign Language II',
    'CHIN 1101': 'Elementary Chinese I',
    'CHIN 1102': 'Elementary Chinese II',
    'CHIN 2101': 'Intermediate Chinese I',
    'CHIN 2102': 'Intermediate Chinese II',
    'ENG 2403': 'World Literature',
    'FA 1000': 'Introduction to Art',
    'FA 2150': 'Digital Multimedia Art',
    'FA 2300': 'Visual Thinking',
    'FA 2950': 'Creative Concepts in Art and Crafts',
    'FREN 1101': 'Elementary French I',
    'FREN 1102': 'Elementary French II',
    'FREN 2101': 'Intermediate French I',
    'FREN 2102': 'Intermediate French II',
    'GERM 1101': 'Elementary German I',
    'GERM 1102': 'Elementary German II',
    'GERM 2101': 'Intermediate German I',
    'GERM 2102': 'Intermediate German II',
    'HEBR 1101': 'Elementary Hebrew I',
    'HEBR 1102': 'Elementary Hebrew II',
    'HEBR 2101': 'Intermediate Hebrew I',
    'HEBR 2102': 'Intermediate Hebrew II',
    'ID 1300': 'Introduction to Women’s Studies',
    'ID 1500': 'Critical Reading and Community',
    'ID 3230': 'Understanding Visual Images',
    'ITAL 1101': 'Elementary Italian I',
    'ITAL 1102': 'Elementary Italian II',
    'ITAL 2101': 'Intermediate Italian I',
    'ITAL 2102': 'Intermediate Italian II',
    'MUS 1000': 'Music Survey',
    'MUS 1050': 'Foundations of Music',
    'MUS 1051': 'Classroom Music (Pre-K to Grade 5)',
    'MUS 2201': 'Music History I',
    'MUS 2202': 'Music History II',
    'MUS 2220': 'Music in World Cultures',
    'MUS 2950': 'Introduction to Music Therapy',
    'PHIL 1100': 'Introduction to Philosophy',
    'PHIL 2300': 'Introduction to Ethics',
    'PHIL 2505': 'Critical Thinking',
    'PORT 1101': 'Elementary Portuguese I',
    'PORT 1102': 'Elementary Portuguese II',
    'PORT 2101': 'Intermediate Portuguese I',
    'PORT 2102': 'Intermediate Portuguese II',
    'REL 1700': 'Introduction to World Religions',
    'REL 2700': 'Eastern Religions',
    'REL 2702': 'Western Religions',
    'SPAN 1101': 'Elementary Spanish I',
    'SPAN 1102': 'Elementary Spanish II',
    'SPAN 2101': 'Intermediate Spanish I',
    'SPAN 2102': 'Intermediate Spanish II',
    'THE 1100': 'Acting I',
    'THE 1000': 'Introduction to Theatre',
    'ANTH 1800': 'Cultural Anthropology',
    'ANTH 1900': 'Introduction to Archaeology',
    'ANTH 2805': 'African World Experience in Film',
    'ECO 1000': 'Economic Issues',
    'ECO 1020': 'Principles of Economics I',
    'ECO 1021': 'Principles of Economics II',
    'ES 1010': 'World Geography',
    'HIST 1062': 'World History',
    'ID 1350': 'Environmental Ethics',
    'ID 2415': 'Group Communication',
    'PS 1010': 'Introduction to Political Science',
    'PS 2100': 'American Government and Politics',
    'PS 2300': 'Introduction to Comparative Politics',
    'PS 2400': 'Introduction to International Relations',
    'PSY 1000': 'General Psychology',
    'PSY 1005': 'General Psychology (Honors)',
    'SOC 1000': 'Introduction to Sociology',
    'SOC 1001': 'Introduction to Sociology (Honors)',
    'SOC 2052': 'Social Research Methods',
    'SOC 2100': 'Sociology of the Family',
    'SOC 2300': 'Race and Ethnicity in America',
    'SOC 2500': 'Introduction to Global Studies',
    'CPS 1032': 'Microcomputer Applications',
    'CPS 1231': 'Fundamentals of Computer Science',
    'MATH 1010': 'Foundations of Mathematics',
    'MATH 1016': 'Statistics',
    'MATH 1030': 'Problem Solving',
    'MATH 1054': 'Precalculus',
    'BIO 1000': 'Principles of Biology',
    'BIO 2402': 'Human Anatomy and Physiology',
    'CHEM 1030': 'Essentials of Chemistry',
    'CHEM 1030L': 'Essentials of Chemistry Laboratory',
    'CHEM 1010': 'Preparatory Chemistry',
    'CHEM 1083': 'Chemistry I',
    'CHEM 1084': 'Chemistry II',
    'ENV 1100': 'Introduction to Environmental Science',
    'ES 1100': 'Introduction to Astronomy',
    'ES 1200': 'Introduction to Geology',
    'ES 1300': 'Introduction to Meteorology',
    'PHYS 2091': 'General Physics I',
    'PHYS 2092': 'General Physics II',
    'PHYS 2095': 'Physics I',
    'PHYS 2096': 'Physics II',
    'BIO 1200': 'Biology and Society',
    'CHEM 1200': 'Chemistry in Your Life',
    'ES 1000': 'Observing the Earth',
    'FSC 1000': 'Introduction to Forensic Science',
    'ID 1400': 'Computing in Modern Society',
    'PHYS 1050': 'Energy, Physics, and the Environment',
    'SUST 1000': 'Introduction to Sustainability Science'
  }

  // 确定通识课标题。
  function resolveGeTitle(code, zhTitle) {
    if (!isEn()) return zhTitle
    const resolved = window.GPAwayI18n?.resolveEnCourse?.(code, '')
    if (resolved && !/[\u4e00-\u9fff]/.test(resolved)) return resolved
    return GE_EN_FALLBACK[code] || zhTitle
  }

  // Kean's approved GE distribution list, updated September 2019.
  // Keep `groups`..`catalogByCode` pure for scripts/build-study.cjs and `catalogByCode`..`escapeText` pure for scripts/build-academics.cjs.
  const groups = [
    ['humanities', '人文学科', `
AH 1700|艺术史：史前至中世纪
AH 1701|艺术史：文艺复兴至现代
ASL 1101|美国手语 I|companion
ASL 1102*|美国手语 II
CHIN 1101|基础汉语 I|companion
CHIN 1102*|基础汉语 II
CHIN 2101|中级汉语 I|companion
CHIN 2102*|中级汉语 II
ENG 2403**|世界文学
FA 1000|艺术导论
FA 2150|数字多媒体艺术
FA 2300|视觉思维
FA 2950|艺术与手工艺的创意构思
FREN 1101|基础法语 I|companion
FREN 1102*|基础法语 II
FREN 2101|中级法语 I|companion
FREN 2102*|中级法语 II
GERM 1101|基础德语 I|companion
GERM 1102*|基础德语 II
GERM 2101|中级德语 I|companion
GERM 2102*|中级德语 II
HEBR 1101|初级希伯来语 I|companion
HEBR 1102*|初级希伯来语 II
HEBR 2101|中级希伯来语 I|companion
HEBR 2102*|中级希伯来语 II
ID 1300|女性研究导论
ID 1500|批判性阅读与社区
ID 3230|图像解读
ITAL 1101|基础意大利语 I|companion
ITAL 1102*|基础意大利语 II
ITAL 2101|中级意大利语 I|companion
ITAL 2102*|中级意大利语 II
MUS 1000|音乐概论
MUS 1050|音乐基础
MUS 1051|学前至五年级课堂音乐
MUS 2201|音乐史 I
MUS 2202|音乐史 II
MUS 2220|音乐与世界文化
MUS 2950|音乐治疗导论
PHIL 1100|哲学导论
PHIL 2300|伦理学导论
PHIL 2505|批判性思维
PORT 1101|基础葡萄牙语 I|companion
PORT 1102*|基础葡萄牙语 II
PORT 2101|中级葡萄牙语 I|companion
PORT 2102*|中级葡萄牙语 II
REL 1700|世界宗教导论
REL 2700|东方宗教
REL 2702|西方宗教
SPAN 1101|基础西班牙语 I|companion
SPAN 1102*|基础西班牙语 II
SPAN 2101|中级西班牙语 I|companion
SPAN 2102*|中级西班牙语 II
THE 1100|表演 I
THE 1000|戏剧导论
    `],
    ['social-science', '社会科学', `
ANTH 1800|文化人类学
ANTH 1900|考古学导论
ANTH 2805|电影中的非洲世界经验
ECO 1000|经济议题
ECO 1020|经济学原理 I
ECO 1021|经济学原理 II
ES 1010|世界地理
HIST 1062**|世界历史
ID 1350|环境伦理学
ID 2415|群体沟通
PS 1010|政治学导论
PS 2100|美国政府与政治
PS 2300|比较政治学导论
PS 2400|国际关系导论
PSY 1000|普通心理学
PSY 1005|普通心理学（荣誉）
SOC 1000|社会学导论
SOC 1001|社会学导论（荣誉）
SOC 2052|社会研究方法
SOC 2100|家庭社会学
SOC 2300|美国种族与族群
SOC 2500|全球研究导论
    `],
    ['math', '数学与计算机科学', `
CPS 1032|微型计算机应用
CPS 1231|计算机科学基础
MATH 1010|数学基础
MATH 1016|统计学
MATH 1030|问题求解
MATH 1054|预备微积分
    `],
    ['lab-science', '实验科学', `
BIO 1000|生物学原理
BIO 2402|人体生理学与解剖学
CHEM 1030|化学基础
CHEM 1030L|化学基础实验
CHEM 1010|化学预备课程
CHEM 1083|化学 I
CHEM 1084|化学 II
ENV 1100|环境科学导论
ES 1100|天文学导论
ES 1200|地质学导论
ES 1300|气象学导论
PHYS 2091|普通物理学 I
PHYS 2092|普通物理学 II
PHYS 2095|物理学 I
PHYS 2096|物理学 II
    `],
    ['non-lab-science', '非实验科学', `
BIO 1200|生物学与社会
CHEM 1200|生活中的化学
ES 1000|观测地球
FSC 1000|法庭科学导论
ID 1400|现代社会中的计算技术
PHYS 1050|能源、物理与环境
SUST 1000|可持续性科学导论
    `]
  ]

  const catalog = new Map(groups.map(([key, name, rows]) => [key, {
    name,
    courses: rows.trim().split('\n').map(row => {
      const [number, title, type] = row.split('|')
      const required = number.endsWith('**')
      const language = !required && number.endsWith('*')
      const code = number.replace(/\*+$/, '')
      // The reference lists chemistry and its lab together for four credits.
      const pairedChemistry = code === 'CHEM 1030' || code === 'CHEM 1030L'
      const credits = code === 'CHEM 1030L' ? 0 : key === 'lab-science' || code === 'CPS 1231' ? 4 : 3
      return { code, title, required, group: key, credits, pairedChemistry, language: language || type === 'companion' }
    })
  }]))

  const catalogByCode = new Map()
  const pairs = new Map()
  for (const { courses } of catalog.values()) {
    for (const course of courses) {
      catalogByCode.set(course.code, course)
      if (!course.language && !course.pairedChemistry) continue
      const title = course.pairedChemistry ? '化学基础' : course.title.replace(/ II?$/, '')
      const key = course.group + ':' + title
      if (!pairs.has(key)) pairs.set(key, { title, courses: [], credits: 0 })
      course.pair = pairs.get(key)
      course.pair.courses.push(course)
      course.pair.credits += course.credits
    }
  }

  // 转义文本。
  function escapeText(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
    return String(value).replace(/[&<>"']/g, character => entities[character])
  }

  // 判断是否使用繁体。
  const isTc = () => Boolean(typeof window !== 'undefined' && window.GPAwayI18n?.isZhHant?.())
  // 转换为繁体。
  const toTC = value => (typeof window !== 'undefined' && window.GPAwayI18n?.toTraditional ? window.GPAwayI18n.toTraditional(value) : value)
  // 选择本地化内容。
  const loc = value => (isTc() ? toTC(value) : value)

  for (const [key, entry] of catalog) {
    if (isEn()) entry.name = GROUP_EN[key] || entry.name
    else if (isTc()) entry.name = toTC(entry.name)
    for (const course of entry.courses) {
      course.en = GE_EN_FALLBACK[course.code] || course.title
      if (isEn()) course.title = resolveGeTitle(course.code, course.title)
      else if (isTc()) course.title = toTC(course.title)
    }
  }
  if (isEn()) {
    for (const pair of pairs.values()) {
      pair.title = pair.title === '化学基础'
        ? 'Essentials of Chemistry'
        : (pair.courses[0]?.title.replace(/ II?$/, '') || pair.title)
    }
  } else if (isTc()) {
    for (const pair of pairs.values()) {
      pair.title = toTC(pair.title)
    }
  }

  // 生成课程文本。
  function courseText({ code, title, credits }) {
    const unit = isEn() ? (credits === 1 ? ' credit' : ' credits') : loc(' 学分')
    return `<strong>${escapeText(title)}</strong><span class="ge-course-meta">
      <span class="course-code-block">${escapeText(code)}</span><span>${credits}${unit}</span>
    </span>`
  }

  // 创建课程选项。
  function courseOption(course, currentCode, selected) {
    const alreadySelected = selected.has(course.code)
    const pickedLabel = isEn() ? 'Selected' : loc('已选')
    return `<li><label class="ge-entry ge-choice" ${alreadySelected ? 'data-picked' : ''}>
      <input type="radio" name="ge-course" value="${escapeText(course.code)}" ${alreadySelected ? `disabled aria-description="${pickedLabel}"` : course.code === currentCode ? 'checked' : ''}>
      <span class="ge-choice-copy">${courseText(course)}</span>
    </label></li>`
  }

  // 渲染课程页面。
  function renderCourses(key, courses, currentCode, choosing = false, selected = new Set()) {
    const en = isEn()
    const seriesNames = new Set(courses.filter(course => course.title.endsWith(' II'))
      .map(course => course.title.slice(0, -3)))
    const regular = []
    const series = []
    const language = []
    const lab = []
    const required = []
    for (const course of courses) {
      if (course.required) required.push(course)
      else if (course.pairedChemistry) lab.push(course)
      else if (course.language) language.push(course)
      else if (seriesNames.has(course.title.replace(/ II?$/, ''))) series.push(course)
      else regular.push(course)
    }

    // 渲染目录分区。
    function renderSection(id, heading, items, note = '') {
      if (!items.length) return ''
      const level = choosing ? 'h3' : 'h4'
      return `<section class="ge-section" ${heading ? `aria-labelledby="${key}-${id}"` : ''}>
        ${heading ? `<${level} id="${key}-${id}">${heading}</${level}>` : ''}
        ${note ? `<p class="ge-section-note">${note}</p>` : ''}
        <ul class="ge-grid" role="list">
          ${items.map(course => {
            if (!choosing) return `<li><div class="ge-entry">${courseText(course)}</div></li>`
            return courseOption(course, currentCode, selected)
          }).join('')}
        </ul>
      </section>`
    }

    const otherHeading = series.length || language.length || lab.length || required.length
      ? (en ? 'Other Courses' : loc('其他课程'))
      : ''
    return renderSection('regular', otherHeading, regular) +
      renderSection('series', en ? 'Course Sequences' : loc('系列课程'), series) +
      renderSection('language', en ? 'Foreign Language Sequences' : loc('外语系列课程'), language, en ? 'Both courses in a foreign language sequence must be completed to earn credit.' : loc('每个外语系列必须修满两门才计学分。')) +
      renderSection('lab', en ? 'Paired Laboratory' : loc('配套实验'), lab, en ? 'Both Essentials of Chemistry and Essentials of Chemistry Laboratory must be completed to earn credit.' : loc('化学基础和化学基础实验必须修满两门才计学分。')) +
      renderSection('required', en ? 'Required General Education' : loc('通识必修'), required)
  }

  const reference = document.getElementById('ge-catalog-dialog')
  const list = document.getElementById('ge-catalog-groups')
  document.getElementById('ge-catalog-open').addEventListener('click', () => {
    if (reference.open) return
    if (!list.firstElementChild) {
      list.innerHTML = Array.from(catalog, ([key, { name, courses }]) => `
        <section class="ge-group" aria-labelledby="ge-group-${key}">
          <h3 id="ge-group-${key}">${name}</h3>
          ${renderCourses('ge-reference-' + key, courses)}
        </section>
      `).join('')
    }
    window.__gpawayOpenDialog(reference)
    list.scrollTop = 0
  })

  const picker = document.getElementById('registration-dialog')
  const primary = document.getElementById('registration-form')
  const form = document.getElementById('ge-picker-form')
  const options = document.getElementById('ge-picker-options')
  const submit = document.getElementById('ge-picker-submit')
  const error = document.getElementById('ge-picker-error')
  let eligible = []
  let saveChoice
  let returnFocus
  // 打开面板。
  function showPanel(next, animated = false) {
    const previous = next === form ? primary : form
    previous.hidden = true
    previous.inert = true
    next.hidden = false
    next.inert = false
    picker.setAttribute('aria-labelledby', next === form ? 'ge-picker-title' : 'registration-title')
    if (animated) window.__gpawayRevealPanel(next, 0)
  }

  // 返回上一层。
  function back() {
    if (form.inert || form.hidden || picker.dataset.closing) return false
    showPanel(primary, true)
    if (returnFocus?.isConnected) {
      const target = returnFocus.disabled ? returnFocus.nextElementSibling : returnFocus
      target?.focus({ preventScroll: true })
    }
    return true
  }

  // 打开选择器。
  function openPicker(group, { currentCode, pair, selected, alternatives, title, requirement }, trigger, save) {
    if (!picker.open || primary.inert || picker.dataset.closing) return
    const en = isEn()
    const entry = catalog.get(group)
    const visible = alternatives || entry.courses.filter(course => !course.required && (!pair || course.pair === pair))
    eligible = visible.filter(course => !selected.has(course.code))
    saveChoice = save
    returnFocus = trigger
    document.getElementById('ge-picker-title').textContent = alternatives ? loc(title) : (en ? 'Choose ' + entry.name + ' Elective' : loc('选择') + entry.name + loc('选修课'))
    options.innerHTML = alternatives ? `<ul class="ge-grid" role="list">
      ${visible.map(course => courseOption(course, currentCode, selected)).join('')}
    </ul>` : renderCourses('ge-picker', visible, currentCode, true, selected)
    options.classList.toggle('minor-picker', !!requirement)
    if (requirement) {
      const grid = options.querySelector('ul')
      const search = document.createElement('input')
      search.type = 'search'
      search.placeholder = en ? 'Search by course name or code' : loc('搜索课程名称或课号')
      search.setAttribute('aria-label', search.placeholder)
      search.style.width = '100%'
      const note = document.createElement('p')
      note.textContent = loc(requirement)
      options.prepend(note, search)
      // 规范化输入。
      const normalize = text => text.toLowerCase().replace(/\s/g, '')
      // 筛选当前条目。
      const filter = () => {
        const term = normalize(search.value)
        const checked = form.elements['ge-course']?.value
        window.__gpawayRevealPanel(grid, 0)
        const matches = visible.filter(c => normalize([c.code, c.title, c.en].join(' ')).includes(term))
        grid.innerHTML = matches.map(c => courseOption(c, checked, selected)).join('') || `<li>${en ? 'No matching courses found' : loc('暂无符合要求的课程')}</li>`
        submit.disabled = !matches.some(c => c.code === checked)
        error.hidden = true
      }
      search.addEventListener('input', filter)
      search.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault() })
      if (!visible.length) filter()
    }
    submit.disabled = !eligible.some(course => course.code === form.elements['ge-course']?.value)
    error.hidden = true
    showPanel(form, true)
    form.querySelector('.dialog-body').scrollTop = 0
    form.querySelector('[data-ge-back]').focus({ preventScroll: true })
  }

  form.addEventListener('change', () => {
    submit.disabled = !eligible.some(course => course.code === form.elements['ge-course']?.value)
    error.hidden = true
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    if (submit.disabled || picker.dataset.closing) return
    const selected = eligible.find(course => course.code === form.elements['ge-course']?.value)
    if (!selected) return
    submit.disabled = true
    try {
      saveChoice(selected)
      back()
    } catch (failure) {
      error.textContent = loc(failure.message)
      error.hidden = false
      submit.disabled = false
    }
  })
  form.querySelectorAll('[data-ge-back]').forEach(button => button.addEventListener('click', back))
  // 重置选择器。
  const resetPicker = () => showPanel(primary)
  picker.addEventListener('close', resetPicker)
  return { openPicker, back, resetPicker, /* 查找匹配项 */ find: code => catalogByCode.get(code) }
})()
