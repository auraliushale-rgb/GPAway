(() => {
  'use strict';

  const MAJOR_EN = {
    finance: 'Finance (International Finance)',
    'industrial-design': 'Industrial Design',
    'interior-design': 'Interior Design',
    architecture: 'Architecture',
    'graphic-design': 'Graphic Design',
    'environmental-science': 'Environmental Science',
    'computer-science': 'Computer Science',
    biology: 'Biology (Cell & Molecular)',
    'data-analytics': 'Mathematical Sciences (Data Analytics)',
    chemistry: 'Chemistry',
    'public-relations': 'Communication (Public Relations)',
    'film-media': 'Communication (Film & Media)',
    psychology: 'Psychology',
    english: 'English (International Studies)',
    entrepreneurship: 'Management (Entrepreneurship)',
    'supply-chain': 'Management (Supply Chain & Information Management)',
    'business-analytics': 'Management (Business Analytics)',
    'global-business': 'Global Business',
    accounting: 'Accounting (International Accounting)',
    economics: 'Economics',
    marketing: 'Marketing (International)'
  };

  const COLLEGE_EN = {
    '商务与公共管理学院': 'College of Business and Public Management',
    '建筑与设计学院': 'College of Architecture and Design',
    '理工学院': 'College of Science, Mathematics and Technology',
    '人文学院': 'College of Liberal Arts'
  };

  const CATEGORY_EN = {
    '通识选修': 'Gen Ed Elective',
    '自由选修': 'Free Elective',
    '专业选修': 'Major Elective',
    '核心必修': 'Major Core',
    '通识课': 'General Education',
    '英语与学术写作': 'English & Composition',
    '必修': 'Required',
    '选修': 'Elective',
    '国情': 'General Studies',
    '体育': 'Physical Education',
    '艺术': 'Arts',
    '温肯': 'WKU',
    '美肯': 'Kean USA',
    '两校': 'Both Campuses'
  };

  // Official English course names for WKU Chinese-side courses (synced from assets/guide.js)
  const CHINA_TITLE_EN = {
    '辨与思': 'Arguing and Thinking',
    '我与社会': 'Social Concerns',
    '古与今': 'Approaching History',
    '文化传承与国际化': 'The Inheritance and Internationalization of Chinese Culture',
    '习近平新时代中国特色社会主义思想概论': 'Xi Jinping Thought on Socialism with Chinese Characteristics for a New Era',
    '形势与政策': 'Situation and Policies',
    '国家安全教育': 'National Security Education',
    '汉语一': 'Chinese I',
    '汉语二': 'Chinese II',
    '汉语三': 'Chinese III',
    '汉语四': 'Chinese IV',
    '中国概况一': 'China Panorama I',
    '中国概况二': 'China Panorama II',
    '中国道路与中国模式': "China's Path & China's Model",
    '篮球': 'Beginning Basketball',
    '排球': 'Beginning Volleyball',
    '足球': 'Soccer',
    '网球': 'Tennis',
    '乒乓球': 'Pingpong',
    '瑜伽': 'Yoga',
    '有氧健身操': 'Aerobics',
    '羽毛球': 'Badminton',
    '棒球': 'Baseball',
    '定向运动': 'Orienteering',
    '女子防身术': 'Women Self-Defense Technique',
    '太极拳': 'Tai Chi',
    '跆拳道': 'Taekwondo',
    '极限飞盘': 'Ultimate Frisbee',
    '壁球': 'Squash',
    '体适能': 'Physical Fitness',
    '游泳（男）': 'Swimming (Male)',
    '游泳（女）': 'Swimming (Female)',
    '自由搏击': 'Free Sparring',
    '吉他': 'Guitar (Beginning)',
    '吉他2': 'Guitar (Intermediate)',
    '茶艺': 'Chinese Tea Ceremony (Beginning)',
    '茶艺2': 'Chinese Tea Ceremony (Intermediate)',
    '花艺': 'Floral Design',
    '美妆': 'Beauty Make-up',
    '尤克里里': 'Ukulele',
    '普通话语言表达技巧及实践': 'Mandarin Skills & Practice',
    '播音主持艺术': 'Broadcasting and Hosting Art',
    '形体艺术': 'Aerobic Art',
    '音乐鉴赏': 'Music Appreciation',
    '当代艺术创造': 'Modern Art Creation',
    '创意美术': 'Creative Arts',
    '影视鉴赏': 'Film Appreciation',
    '舞蹈鉴赏': 'Dance Appreciation',
    '基础芭蕾': 'Ballet',
    '基础芭蕾2': 'Ballet (Intermediate)',
    '现代舞': 'Contemporary Dance',
    '戏剧鉴赏': 'Drama Appreciation',
    '导演': 'Directing',
    '摄影': 'Photography',
    '艺术鉴赏（美术馆方向）': 'Art Appreciation (Art Museum)',
    '中国舞蹈史': 'Dance History of China',
    '中国音乐史': 'Music History of China',
    '西方音乐史': 'A History of Western Music',
    '中外美术史': 'CHN and Int. Art History',
    '音乐与健康': 'Music and Health',
    'AI影像创作': 'AI Filmmaking',
    '多声部流行音乐演唱': 'Multi-Voice Pop Vocal Performance'
  };

  // Fallback official names for placeholder/elective rows inside 4-year plans
  const PLACEHOLDER_EN = {
    '通识人文选修': 'Gen Ed Humanities Elective',
    '通识社科选修': 'Gen Ed Social Science Elective',
    '通识科学选修': 'Gen Ed Science Elective',
    '通识科学实验选修': 'Gen Ed Lab Science Elective',
    '通识数学选修': 'Gen Ed Math Elective',
    '通识选修': 'Gen Ed Elective',
    '自由选修': 'Free Elective',
    '专业选修': 'Major Elective',
    '专业必修': 'Major Required Course',
    '学术口语演讲 I': 'Academic Speaking & Listening I',
    '学术口语演讲 II': 'Academic Speaking & Listening II',
    '学术书面用语 I': 'Academic Writing I',
    '学术书面用语 II': 'Academic Writing II',
    '过渡到肯恩': 'Transition to Kean',
    '研究与技术': 'Research & Technology',
    '口语交流': 'Speech Communication'
  };

  const courseKey = code => String(code || '').toUpperCase().replace(/[\s*\-]+/g, '');
  const cleanEn = raw => {
    const fn = (typeof window !== 'undefined' && window.GPAwayI18n?.cleanEnTitle) || (s => String(s || '').trim());
    return fn(raw);
  };

  function translateGroupTitle(title) {
    if (!title) return title;
    return String(title)
      .replace(/必修/g, 'Required')
      .replace(/选修/g, 'Elective')
      .replace(/按主修分流/g, 'Track Selection')
      .replace(/戏剧主修/g, 'Theatre Majors')
      .replace(/传播学主修/g, 'Communication Majors')
      .replace(/其他主修/g, 'All Other Majors')
      .replace(/核心课程/g, 'Core Courses')
      .replace(/(\d+)\s*门/g, '$1 courses')
      .replace(/(\d+)\s*学分/g, '$1 cr');
  }

  function translateGradeReq(grade) {
    if (!grade) return grade;
    return String(grade)
      .replace(/单科≥([A-F][+-]?)/g, 'Min. grade $1 per course')
      .replace(/平均GPA≥([\d.]+)/gi, 'Min. GPA $1')
      .replace(/GPA≥([\d.]+)/gi, 'Min. GPA $1');
  }

  function translateCreditsLabel(text) {
    if (!text) return text;
    return String(text).replace(/(\d+(?:\.\d+)?)\s*学分/g, '$1 Credits');
  }

  let enByCode = new Map();

  function buildEnMap(courseCatalog, minorCatalog) {
    const map = new Map();
    if (Array.isArray(minorCatalog)) {
      for (const item of minorCatalog) {
        if (!item?.code || !item?.en) continue;
        const cleaned = cleanEn(item.en);
        if (cleaned) map.set(courseKey(item.code), cleaned);
      }
    }
    if (courseCatalog && typeof courseCatalog === 'object') {
      for (const [code, entry] of Object.entries(courseCatalog)) {
        if (!Array.isArray(entry) || !entry[2]) continue;
        const key = courseKey(code);
        if (!map.has(key)) {
          const cleaned = cleanEn(entry[2]);
          if (cleaned) map.set(key, cleaned);
        }
      }
    }
    enByCode = map;
    return map;
  }

  function resolveEnCourse(code, currentTitle) {
    if (code) {
      const hit = enByCode.get(courseKey(code));
      if (hit) return hit;
    }
    if (currentTitle) {
      if (CHINA_TITLE_EN[currentTitle]) return CHINA_TITLE_EN[currentTitle];
      if (PLACEHOLDER_EN[currentTitle]) return PLACEHOLDER_EN[currentTitle];
    }
    return currentTitle;
  }

  function applyEnglishCatalog(courseCatalog, minorCatalog, keanMinors) {
    buildEnMap(courseCatalog, minorCatalog);

    if (courseCatalog && typeof courseCatalog === 'object') {
      for (const [code, entry] of Object.entries(courseCatalog)) {
        if (!Array.isArray(entry)) continue;
        const en = enByCode.get(courseKey(code)) || cleanEn(entry[2]);
        if (en) entry[0] = en;
      }
    }

    if (Array.isArray(minorCatalog)) {
      for (const item of minorCatalog) {
        if (!item) continue;
        const en = cleanEn(item.en) || enByCode.get(courseKey(item.code));
        if (en) item.title = en;
        if (CATEGORY_EN[item.campus]) item.campus = CATEGORY_EN[item.campus];
      }
    }

    if (Array.isArray(keanMinors)) {
      for (const m of keanMinors) {
        if (!m) continue;
        if (m.english) m.name = m.english;
        if (m.grade) m.grade = translateGradeReq(m.grade);
        if (Array.isArray(m.groups)) {
          for (const g of m.groups) {
            if (!g) continue;
            if (g.title) g.title = translateGroupTitle(g.title);
            if (Array.isArray(g.rows)) {
              for (const row of g.rows) {
                if (!Array.isArray(row)) continue;
                row[1] = resolveEnCourse(row[0], row[1]);
              }
            }
          }
        }
      }
    }
  }

  function applyEnglishAppPlans() {
    if (typeof GPAwayMajors !== 'undefined' && GPAwayMajors && typeof GPAwayMajors === 'object') {
      for (const [key, major] of Object.entries(GPAwayMajors)) {
        if (!major) continue;
        if (MAJOR_EN[key]) major.name = MAJOR_EN[key];
        if (major.college && COLLEGE_EN[major.college]) major.college = COLLEGE_EN[major.college];
        if (major.terms && typeof major.terms === 'object') {
          for (const rows of Object.values(major.terms)) {
            if (!Array.isArray(rows)) continue;
            for (const row of rows) {
              if (!Array.isArray(row)) continue;
              row[1] = resolveEnCourse(row[0], row[1]);
            }
          }
        }
      }
    }

    if (typeof minorPlans !== 'undefined' && Array.isArray(minorPlans)) {
      for (const m of minorPlans) {
        if (!m) continue;
        if (m.source) m.name = m.source;
        if (m.credits) m.credits = translateCreditsLabel(m.credits);
        if (Array.isArray(m.groups)) {
          for (const g of m.groups) {
            if (!g) continue;
            if (g.title) g.title = translateGroupTitle(g.title);
            if (Array.isArray(g.courses)) {
              for (const row of g.courses) {
                if (!Array.isArray(row)) continue;
                row[1] = resolveEnCourse(row[0], row[1]);
              }
            }
          }
        }
      }
    }
  }

  const ext = {
    MAJOR_EN,
    COLLEGE_EN,
    CATEGORY_EN,
    CHINA_TITLE_EN,
    PLACEHOLDER_EN,
    translateGroupTitle,
    translateGradeReq,
    applyEnglishCatalog,
    applyEnglishAppPlans,
    resolveEnCourse
  };

  if (typeof window !== 'undefined') {
    window.GPAwayI18n = Object.assign(window.GPAwayI18n || {}, ext);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ext;
  }
})();
