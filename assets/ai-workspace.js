(() => {
  'use strict'

  const ICONS = {
    sidebar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>',
    newChat: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M7 11v9H4v-9h3Zm3 9h7.5a2 2 0 0 0 2-1.6l1.1-5.4a2 2 0 0 0-2-2.4H14l.8-3.8a1.5 1.5 0 0 0-2.8-1L7 11"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M17 13V4h3v9h-3Zm-3-9H6.5a2 2 0 0 0-2 1.6L3.4 11a2 2 0 0 0 2 2.4H10l-.8 3.8a1.5 1.5 0 0 0 2.8 1L17 13"/></svg>',
    regen: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    checkCircle: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>',
    cap: '<svg viewBox="0 0 24 24"><path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5"/></svg>',
    database: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 15-5-5L5 19"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>'
  }

  function esc(s) {
    return String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;')
  }

  function safeUrl(raw) {
    try {
      const u = new URL(String(raw || ''))
      if (u.protocol === 'https:' || u.protocol === 'http:') return u.href
    } catch {}
    return null
  }

  function isEn() {
    const lang = String(document.documentElement.lang || '').toLowerCase()
    return lang.startsWith('en')
  }

  function translateYear(label, en) {
    if (!en) return String(label || '')
    const map = { '大一': 'Freshman', '大二': 'Sophomore', '大三': 'Junior', '大四': 'Senior' }
    return map[String(label || '').trim()] || String(label || '')
  }

  function translateTerm(label, en) {
    if (!en || !label) return String(label || '')
    return String(label)
      .replaceAll('大一', 'Freshman')
      .replaceAll('大二', 'Sophomore')
      .replaceAll('大三', 'Junior')
      .replaceAll('大四', 'Senior')
      .replaceAll('秋季学期', 'Fall Semester')
      .replaceAll('春季学期', 'Spring Semester')
      .replaceAll('夏季学期', 'Summer Semester')
      .replaceAll('冬季学期', 'Winter Semester')
      .replaceAll('秋季', 'Fall Semester')
      .replaceAll('春季', 'Spring Semester')
      .replaceAll('夏季', 'Summer Semester')
      .replaceAll('冬季', 'Winter Semester')
      .replaceAll('·', ' · ')
      .replace(/\s{2,}/g, ' ')
      .trim()
  }

  function tr(en) {
    if (en) {
      return {
        overview: 'Academic Overview',
        collapse: 'Collapse',
        expand: 'Expand',
        usShort: 'US',
        cnShort: 'CN',
        usCourses: 'United States Courses',
        cnCourses: 'Chinese-Side Courses',
        cumGpa: 'Cumulative GPA',
        earnedCredits: 'Earned Credits',
        completedPct: 'Completed',
        details: 'Credits and Semester Details',
        inProgress: 'In-Progress Credits',
        remainingIncl: 'Remaining Credits (Incl. In Progress)',
        curTermGpa: 'Current Term GPA',
        setCurrentTerm: 'Set current semester',
        majorMinGpa: 'Major Minimum GPA',
        officialPlan: 'See official plan',
        creditsByYear: 'Credits by Academic Year',
        policyTitle: 'Situation and Policies',
        sessionsAttended: 'Sessions Attended',
        sessionsUnit: 'sessions',
        totalTime: 'Total Time',
        minutesUnit: 'minutes',
        unmatchedRules: n => `${n} course(s) need GPA grading rules configured.`,
        manageCourses: 'Manage Courses',
        askAiShort: 'Analyze',
        analyzeOverviewPrompt: track => track === 'China'
          ? 'Analyze my Chinese-side courses, remaining credits, and Situation & Policies progress.'
          : 'Analyze my current United States academic status, GPA, credits, and graduation progress.',
        histSearch: 'Search conversations',
        histLabel: ret => `History · ${ret}`,
        retPro: 'Long-term',
        retPlus: '1 year',
        retFree: '24 hours',
        trash: 'Deleted',
        backList: 'Back',
        noHistory: 'No conversations yet',
        emptyTrash: 'No deleted conversations',
        newChatTitle: 'New chat',
        renamePrompt: 'Rename conversation:',
        restore: 'Restore',
        rename: 'Rename',
        del: 'Delete',
        today: 'Today',
        yesterday: 'Yesterday',
        last7: 'Last 7 days',
        earlier: 'Earlier',
        sidebarAria: 'Academic overview and conversation history',
        toggleSidebar: 'Toggle sidebar',
        newChatBtn: 'New chat',
        quotaTitle: 'Remaining 24-hour / monthly shared quota',
        quotaPill: (h, m) => `24h ${h}% · Mo ${m}%`,
        // Onboarding
        onboard1TitleRe: 'GPAway AI terms updated',
        onboard1Title: 'Meet GPAway AI',
        onboard1Lead: 'A calm academic planning workspace grounded in your real coursework, dual-campus guides, and verified shared knowledge base.',
        cap1Title: 'Deterministic GPA analysis',
        cap1Desc: 'Calculates current GPA, target-GPA grade requirements, and scenario comparisons with exact formulas.',
        cap2Title: 'Term-by-term course planning',
        cap2Desc: 'Checks prerequisites, credit caps, and offering records to draft editable schedules you approve.',
        cap3Title: 'Graduation progress audit',
        cap3Desc: 'Reviews major, minor, and GE requirements to clearly separate completed, remaining, and unverified items.',
        cap4Title: 'Graduate admissions prep',
        cap4Desc: 'Matches official requirements, competitive benchmarks, and candidate WKU prerequisite equivalents.',
        notNow: 'Not now',
        next: 'Continue',
        back: 'Back',
        onboard2Title: 'Data & privacy',
        onboard2Lead: 'Review how your authorized academic records are handled before enabling AI. Continuing does not grant consent.',
        priv1Title: 'Scoped to your request',
        priv1Desc: 'Only when you ask a question do we read your authorized courses, grades, GPA, major, and term records.',
        priv2Title: 'Images, files & strict isolation',
        priv2Desc: 'With consent and a vision-capable model, original images can be sent directly without forced grayscale. Your private files never enter the global knowledge base.',
        priv3Title: 'Authorized model providers',
        priv3Desc: 'Requests default to SCNet LLM services and fall back to official DeepSeek models when needed for budget or availability.',
        priv4Title: 'Withdraw anytime',
        priv4Desc: 'Manage or withdraw consent anytime in Settings or the Privacy Portal. All non-AI features remain available.',
        readPrivacyPrefix: 'Read the full ',
        privacyPolicy: 'Privacy Policy',
        termsDoc: 'Terms of Service & AI Terms',
        privacyDoc: 'Privacy Policy & Third-Party Disclosures',
        portalLink: 'Privacy Portal',
        onboard3Title: 'Review & confirm',
        onboard3Lead: 'AI processing unlocks only after you actively check the agreement box and confirm below.',
        effectiveVer: 'Active consent version',
        visionToggle: 'Allow sending original images directly when uploading photos to a vision-capable model (can be changed anytime).',
        acceptToggle: 'I have read and agree to the GPAway AI Terms, Privacy Policy, and third-party model processing disclosure (SCNet / DeepSeek).',
        acceptErr: 'Please check the agreement box before enabling GPAway AI.',
        startAi: 'Start using GPAway AI',
        declinedTitle: 'GPAway AI is not enabled',
        declinedLead: 'Your full academic overview and all non-AI tools stay available below. You can enable GPAway AI whenever you are ready.',
        enableAi: 'Enable GPAway AI',
        // Chat
        greetTitle: 'What would you like to plan today?',
        greetSub: 'Grounded in your authorized coursework, dual-campus guides, and shared knowledge base.',
        quickPrompts: [
          'Analyze my current academic status.',
          'How can I raise my GPA effectively?',
          'Plan my courses for next semester.',
          'Audit my remaining graduation requirements.',
          'Check gaps for my target graduate programs.'
        ],
        composerPlaceholder: 'Ask about your grades, courses, graduation audit, or grad schools…',
        addAttachment: 'Add attachment',
        uploadImage: 'Upload image',
        uploadFile: 'Upload file',
        plusOnly: 'Plus+',
        proOnly: 'Pro',
        imgTitleOn: 'Upload an original image for analysis',
        imgTitleOff: 'Available on Plus and Pro plans',
        fileTitleOn: 'Upload a document for analysis',
        fileTitleOff: 'Available on Pro plan',
        web: 'Web',
        webTitle: 'Checks internal knowledge base first, then combines public web results',
        chooseModel: 'Select model',
        noModels: 'No available models',
        reasoning: 'Reasoning effort',
        send: 'Send',
        stop: 'Stop',
        visionWarn: name => `${name} does not support image vision. Sending will try a vision-capable model or prompt you to switch.`,
        statusReady: 'Parsed',
        statusFailed: 'Failed',
        statusUploading: 'Uploading',
        remove: 'Remove',
        copy: 'Copy',
        copied: 'Copied to clipboard',
        like: 'Helpful',
        dislike: 'Not helpful',
        regen: 'Regenerate',
        stepsDone: n => `Completed ${n} verification step(s)`,
        sourcesLabel: n => `Sources (${n})`,
        officialTag: 'Official · ',
        analyzing: 'Analyzing…',
        stopped: '(Generation stopped)',
        sendFailed: msg => `⚠ ${msg || 'Analysis could not complete. Your draft and attachments are preserved.'}`,
        savePlanConfirm: 'Save the courses in this draft to your official planned courses?',
        savePlanOk: 'Saved to your planned courses',
        savePlanFail: 'Failed to save plan',
        undoPlanOk: 'Plan change undone',
        undoPlanFail: 'Failed to undo',
        confirmSavePlan: 'Save to planned courses',
        undoSavePlan: 'Undo save',
        loginFirst: 'Please sign in to your GPAway account first.',
        imgTierToast: 'Image uploads are available on Plus and Pro plans',
        fileTierToast: 'File uploads are available on the Pro plan',
        sessionErr: 'Unable to load this conversation',
        uploadErr: 'Attachment upload failed',
        consentErrDefault: 'Failed to save consent',
        consentNeed: 'Please complete GPAway AI authorization first',
        reqFailed: 'Request failed; quota was not charged',
        effort: { off: 'Fast', low: 'Light', high: 'High', max: 'Max' },
        settingsConsentOk: v => `Authorized (version ${v}) · Withdraw anytime`,
        settingsConsentRe: 'Terms updated — re-confirmation required',
        settingsConsentOff: 'Not enabled or withdrawn',
        withdrawConfirm: 'Withdraw GPAway AI consent? Future AI processing stops immediately while all non-AI features remain available.',
        withdrawOk: 'GPAway AI consent withdrawn',
        withdrawFail: 'Failed to withdraw consent',
        detTag: 'Deterministic',
        curGpaLabel: 'Current GPA',
        gradedCredits: 'Graded Credits',
        targetGpa: 'Target GPA',
        avgNeeded: n => `Needed avg (${n} cr)`,
        auditTag: 'Live audit',
        metCourses: 'Met',
        inProgCourses: 'In progress',
        unmetCourses: 'Unmet',
        pendingReview: 'Needs review',
        unmetSample: 'Unmet examples: ',
        gradTitleTag: g => `GPA ${g}`,
        gradNoData: 'No published structured hard-requirement records yet.',
        prereqHead: 'WKU candidate prerequisite matches (not officially approved)',
        takenTag: 'Taken',
        candTag: 'Candidate',
        metTag: 'Met',
        unmetTag: 'Unmet',
        unknownTag: 'Unverified',
        draftSaved: 'Saved to plan',
        draftPending: 'Draft — confirm to save',
        creditsShort: 'cr',
        rawReq: 'Original requirement',
        scale4: '4.0 scale',
        refLabel: 'ref'
      }
    }
    return {
      overview: '学业概览',
      collapse: '收起',
      expand: '展开',
      usShort: '美方',
      cnShort: '中方',
      usCourses: '美方课程',
      cnCourses: '中方课程',
      cumGpa: '累计绩点',
      earnedCredits: '已获学分',
      completedPct: '完成率',
      details: '学分与学期详情',
      inProgress: '在修学分',
      remainingIncl: '剩余学分（含在修）',
      curTermGpa: '当前学期绩点',
      setCurrentTerm: '设置当前学期',
      majorMinGpa: '专业最低绩点',
      officialPlan: '见官方计划',
      creditsByYear: '各学年学分进度',
      policyTitle: '形势与政策',
      sessionsAttended: '参加次数',
      sessionsUnit: '次',
      totalTime: '累计时长',
      minutesUnit: '分钟',
      unmatchedRules: n => `${n} 门课程的成绩待配置绩点规则。`,
      manageCourses: '管理课程',
      askAiShort: 'AI 分析',
      analyzeOverviewPrompt: track => track === 'China'
        ? '分析我目前的中方课程进度、剩余学分及形势与政策完成情况。'
        : '分析我目前的美方学业情况、GPA、学分进度及毕业要求。',
      histSearch: '搜索历史对话',
      histLabel: ret => `历史记录 · ${ret}`,
      retPro: '长期保留',
      retPlus: '保留 1 年',
      retFree: '保留 1 天',
      trash: '已删除',
      backList: '返回列表',
      noHistory: '暂无历史对话',
      emptyTrash: '回收站为空',
      newChatTitle: '新对话',
      renamePrompt: '重命名对话：',
      restore: '恢复',
      rename: '重命名',
      del: '删除',
      today: '今天',
      yesterday: '昨天',
      last7: '最近 7 天',
      earlier: '更早',
      sidebarAria: '学业概览与对话历史',
      toggleSidebar: '展开或收起侧栏',
      newChatBtn: '新建对话',
      quotaTitle: '剩余 24 小时 / 每月共享额度',
      quotaPill: (h, m) => `24h ${h}% · 月 ${m}%`,
      // Onboarding
      onboard1TitleRe: 'GPAway AI 条款已更新',
      onboard1Title: '认识 GPAway AI',
      onboard1Lead: '你的个人学业规划工作区，结合你授权的真实修读记录、双校课程库与共享知识库，提供可核验的分析与建议。',
      cap1Title: '确定性 GPA 分析',
      cap1Desc: '使用确定性程序计算当前 GPA、目标所需成绩及不同方案对比。',
      cap2Title: '分学期选课规划',
      cap2Desc: '结合培养方案、先修条件与学分上限，生成可预览调整并确认保存的草案。',
      cap3Title: '毕业资格审核',
      cap3Desc: '对照主修、辅修与通识要求，清晰区分已满足、未完成及待确认项目。',
      cap4Title: '研究生申请辅助',
      cap4Desc: '匹配院校硬性门槛、竞争性建议与温肯候选等价先修课程。',
      notNow: '暂不启用',
      next: '下一步',
      back: '上一步',
      onboard2Title: '数据与隐私',
      onboard2Lead: '启用前请了解数据读取范围与第三方处理方式。点击「下一步」不代表已授权。',
      priv1Title: '按需读取授权数据',
      priv1Desc: '仅在你主动发起请求时，读取当前账号已授权的课程、成绩、GPA、专业及学期记录。',
      priv2Title: '原图视觉与严格隔离',
      priv2Desc: '获得授权且模型支持视觉识别时，可直接发送原图，不再强制灰度转换；私人附件绝不进入全局共享知识库。',
      priv3Title: '已披露模型服务',
      priv3Desc: '默认优先使用 SCNet 超算互联网模型服务，预算上限或异常时回退至 DeepSeek 官方模型。',
      priv4Title: '随时可撤回授权',
      priv4Desc: '可随时在设置或隐私门户撤回授权；撤回后立即停止后续 AI 数据处理，不影响非 AI 功能。',
      readPrivacyPrefix: '详阅 ',
      privacyPolicy: '《隐私权政策》',
      termsDoc: '《服务条款与 AI 使用条款》',
      privacyDoc: '《隐私权政策与第三方披露》',
      portalLink: '隐私门户',
      onboard3Title: '确认使用条款',
      onboard3Lead: '只有主动勾选同意并点击确认后，服务端才会记录授权并解锁 AI 工作区。',
      effectiveVer: '当前有效授权版本',
      visionToggle: '允许在上传图片且模型支持视觉识别时，将原图直接发送给已授权的模型服务（可随时关闭）。',
      acceptToggle: '我已阅读并同意 GPAway AI 使用条款、隐私权政策及第三方模型服务（SCNet / DeepSeek）数据处理说明。',
      acceptErr: '请先勾选同意条款后再启用 GPAway AI。',
      startAi: '开始使用 GPAway AI',
      declinedTitle: 'GPAway AI 尚未启用',
      declinedLead: '你的完整学业概览与所有非 AI 功能仍可在下方正常使用；随时可以重新启用智能助手。',
      enableAi: '启用 GPAway AI',
      // Chat
      greetTitle: '你好，今天想规划什么？',
      greetSub: '结合你的真实修读记录、双校课程导览与共享知识库',
      quickPrompts: [
        '分析我目前的学业情况。',
        '我应该如何提高 GPA？',
        '帮我规划下学期选课。',
        '检查我距离毕业还有哪些要求。',
        '分析我申请目标院校的条件缺口。'
      ],
      composerPlaceholder: '输入你的学业问题、选课疑问或目标院校…',
      addAttachment: '添加附件',
      uploadImage: '上传图片',
      uploadFile: '上传文件',
      plusOnly: 'Plus+',
      proOnly: 'Pro',
      imgTitleOn: '上传原图进行分析',
      imgTitleOff: '仅 Plus 及 Pro 用户可用',
      fileTitleOn: '上传文档进行解析分析',
      fileTitleOff: '仅 Pro 用户可用',
      web: '联网',
      webTitle: '开启后先查询站内知识库，再结合公开网络检索',
      chooseModel: '选择模型',
      noModels: '暂无可用模型',
      reasoning: '推理强度',
      send: '发送',
      stop: '停止生成',
      visionWarn: name => `当前模型 ${name} 不支持图片视觉识别，发送时将尝试切换至支持视觉的模型或提示你更换。`,
      statusReady: '已解析',
      statusFailed: '解析失败',
      statusUploading: '上传中',
      remove: '移除',
      copy: '复制',
      copied: '已复制到剪贴板',
      like: '点赞',
      dislike: '点踩',
      regen: '重新生成',
      stepsDone: n => `已完成 ${n} 个核查步骤`,
      sourcesLabel: n => `参考来源（${n}）`,
      officialTag: '官方 · ',
      analyzing: '正在分析…',
      stopped: '（已停止生成）',
      sendFailed: msg => `⚠ ${msg || '分析未能完成，已保留你的输入与附件。'}`,
      savePlanConfirm: '确认将这份规划草案中的课程保存至你的正式计划课程吗？',
      savePlanOk: '已保存至个人计划课程',
      savePlanFail: '保存失败',
      undoPlanOk: '已撤销本次计划变更',
      undoPlanFail: '撤销失败',
      confirmSavePlan: '确认保存至计划',
      undoSavePlan: '撤销保存',
      loginFirst: '请先登录 GPAway 账号。',
      imgTierToast: '上传图片仅 Plus 及 Pro 用户可用',
      fileTierToast: '上传文件仅 Pro 用户可用',
      sessionErr: '无法读取该会话',
      uploadErr: '附件上传失败',
      consentErrDefault: '授权保存失败',
      consentNeed: '请先完成 AI 使用授权',
      reqFailed: '请求失败，未扣额度',
      effort: { off: '快速', low: '轻度', high: '高', max: '最高' },
      settingsConsentOk: v => `已授权（版本 ${v}）· 可随时撤回`,
      settingsConsentRe: '条款已更新，需重新确认授权',
      settingsConsentOff: '尚未授权或已撤回',
      withdrawConfirm: '确认撤回 GPAway AI 授权？撤回后将立即禁止后续 AI 数据处理，但不影响非 AI 功能。',
      withdrawOk: '已撤回 GPAway AI 授权',
      withdrawFail: '撤回失败',
      detTag: '确定性计算',
      curGpaLabel: '当前 GPA',
      gradedCredits: '已计入绩点学分',
      targetGpa: '目标 GPA',
      avgNeeded: n => `未来 ${n} 学分需均达`,
      auditTag: '实时核对',
      metCourses: '已满足课程',
      inProgCourses: '在修课程',
      unmetCourses: '尚未满足',
      pendingReview: '待人工确认',
      unmetSample: '未完成示例：',
      gradTitleTag: g => `个人 GPA ${g}`,
      gradNoData: '知识库暂无已发布的结构化硬性门槛记录。',
      prereqHead: '温肯候选先修课程对照（非正式认可）',
      takenTag: '已修',
      candTag: '候选参考',
      metTag: '已满足',
      unmetTag: '尚未满足',
      unknownTag: '无法确认',
      draftSaved: '已保存至个人计划',
      draftPending: '草案待确认',
      creditsShort: '学分',
      rawReq: '原始要求',
      scale4: '4.0制',
      refLabel: '参考'
    }
  }

  function renderMarkdown(md) {
    const src = String(md || '').replace(/\r\n/g, '\n')
    const blocks = []
    let text = src.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const id = blocks.length
      blocks.push(`<pre><code class="lang-${esc(lang)}">${esc(code)}</code></pre>`)
      return `\u0000BLOCK${id}\u0000`
    })

    const inline = s => {
      let out = esc(s)
      out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>')
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      return out
    }

    const lines = text.split('\n')
    const html = []
    let inUl = false, inOl = false, inTable = false
    const closeLists = () => {
      if (inUl) { html.push('</ul>'); inUl = false }
      if (inOl) { html.push('</ol>'); inOl = false }
    }
    const closeTable = () => {
      if (inTable) { html.push('</tbody></table>'); inTable = false }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (/^\u0000BLOCK(\d+)\u0000$/.test(line.trim())) {
        closeLists(); closeTable()
        html.push(blocks[Number(line.trim().match(/\d+/)[0])])
        continue
      }
      if (/^\|.+\|$/.test(line.trim()) && lines[i + 1] && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
        closeLists()
        const headCells = line.trim().slice(1, -1).split('|').map(c => `<th>${inline(c.trim())}</th>`).join('')
        html.push(`<table><thead><tr>${headCells}</tr></thead><tbody>`)
        inTable = true
        i++
        continue
      }
      if (inTable) {
        if (/^\|.+\|$/.test(line.trim())) {
          const cells = line.trim().slice(1, -1).split('|').map(c => `<td>${inline(c.trim())}</td>`).join('')
          html.push(`<tr>${cells}</tr>`)
          continue
        } else closeTable()
      }
      if (/^###\s+/.test(line)) { closeLists(); html.push(`<h4>${inline(line.replace(/^###\s+/, ''))}</h4>`); continue }
      if (/^##\s+/.test(line)) { closeLists(); html.push(`<h3>${inline(line.replace(/^##\s+/, ''))}</h3>`); continue }
      if (/^#\s+/.test(line)) { closeLists(); html.push(`<h2>${inline(line.replace(/^#\s+/, ''))}</h2>`); continue }
      if (/^\s*[-*]\s+/.test(line)) {
        if (!inUl) { closeLists(); html.push('<ul>'); inUl = true }
        html.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ''))}</li>`)
        continue
      }
      if (/^\s*\d+\.\s+/.test(line)) {
        if (!inOl) { closeLists(); html.push('<ol>'); inOl = true }
        html.push(`<li>${inline(line.replace(/^\s*\d+\.\s+/, ''))}</li>`)
        continue
      }
      if (!line.trim()) { closeLists(); continue }
      closeLists()
      html.push(`<p>${inline(line)}</p>`)
    }
    closeLists(); closeTable()
    return html.join('\n')
  }

  function groupSessionsByTime(sessions, t) {
    const now = new Date()
    const todayStr = now.toISOString().slice(0, 10)
    const yestStr = new Date(Date.now() - 86400_000).toISOString().slice(0, 10)
    const weekAgo = Date.now() - 7 * 86400_000
    const groups = [
      { label: t.today, items: [] },
      { label: t.yesterday, items: [] },
      { label: t.last7, items: [] },
      { label: t.earlier, items: [] }
    ]
    for (const s of sessions || []) {
      const ts = Date.parse(s.updated_at || s.created_at || '') || Date.now()
      const day = new Date(ts).toISOString().slice(0, 10)
      if (day === todayStr) groups[0].items.push(s)
      else if (day === yestStr) groups[1].items.push(s)
      else if (ts >= weekAgo) groups[2].items.push(s)
      else groups[3].items.push(s)
    }
    return groups.filter(g => g.items.length)
  }

  function renderRing(pct) {
    const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)))
    const r = 22
    const c = 2 * Math.PI * r
    const offset = c * (1 - p / 100)
    return `<div class="gp-ai-ring" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100">
      <svg viewBox="0 0 54 54" aria-hidden="true">
        <circle class="gp-ai-ring-track" cx="27" cy="27" r="${r}"/>
        <circle class="gp-ai-ring-fill" cx="27" cy="27" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
      </svg>
      <span class="gp-ai-ring-val">${p}%</span>
    </div>`
  }

  function getOverviewData(bridge) {
    if (typeof bridge.getAcademicOverview === 'function') {
      const ov = bridge.getAcademicOverview()
      if (ov && ov.us && ov.china) return ov
    }
    const snap = bridge.getSnapshot?.() || []
    const fallback = (key) => {
      const s = snap.find(x => x.system === key) || {}
      const completed = Number(s.completed) || 0
      const remaining = Number(s.remaining) || 0
      const total = completed + remaining
      return {
        system: key,
        gpa: s.gpa ?? null,
        gpaText: s.gpa != null ? Number(s.gpa).toFixed(2) : '—',
        completed,
        total,
        percent: total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0,
        inProgress: Number(s.inProgress) || 0,
        remaining,
        unmatched: s.unmatched || 0,
        minimumGpa: s.minimum ?? null,
        years: [],
        policyVisits: 0,
        policyMinutes: 0
      }
    }
    return { majorName: '', us: fallback('US'), china: fallback('China') }
  }

  async function apiFetch(bridge, action, options = {}) {
    const token = await bridge.getAccessToken()
    const uid = bridge.getUserId()
    if (!token || !uid) throw new Error(tr(isEn()).loginFirst)
    const headers = new Headers(options.headers || {})
    headers.set('Authorization', 'Bearer ' + token)
    headers.set('X-GPAway-Account', uid)
    if (options.body && typeof options.body !== 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    const qs = options.query ? '&' + new URLSearchParams(options.query).toString() : ''
    return fetch(`/api/account-status?action=${encodeURIComponent(action)}${qs}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
      signal: options.signal
    })
  }

  function mount(host, owner, bridge) {
    if (host.firstElementChild?.studyOwner === owner) {
      host.firstElementChild.__refresh?.()
      return
    }

    const state = {
      sidebarOpen: window.innerWidth > 1080,
      acadOpen: true,
      acadTrack: 'US',
      acadDetailsOpen: false,
      declinedDetailsUS: false,
      declinedDetailsCN: false,
      consentLoaded: false,
      consentValid: false,
      requiresReconsent: false,
      consentVersion: 'ai-v1.0',
      declined: false,
      onboardStep: 1,
      allowVisionRawImage: true,
      tier: 'free',
      models: [],
      selectedModel: '',
      effort: 'off',
      online: false,
      sessions: [],
      showDeleted: false,
      historyQuery: '',
      currentSessionId: null,
      messages: [],
      openSteps: new Set(),
      openSources: new Set(),
      drafts: new Map(),
      attachments: [],
      risks: [],
      busy: false,
      abortCtrl: null,
      meter: null,
      plusOpen: false,
      modelPopOpen: false
    }

    const root = document.createElement('div')
    root.className = 'gp-ai-shell is-onboarding'
    root.setAttribute('data-i18n-skip', '')
    root.studyOwner = owner
    host.replaceChildren(root)

    function renderTrackDetails(trackData, isUS, t, en) {
      if (isUS) {
        const termHint = trackData.currentTermLabel
          ? esc(translateTerm(trackData.currentTermLabel, en))
          : `<button type="button" data-open-settings>${esc(t.setCurrentTerm)}</button>`
        const minText = trackData.minimumGpa != null ? Number(trackData.minimumGpa).toFixed(2) : esc(t.officialPlan)
        const yearsHtml = Array.isArray(trackData.years) && trackData.years.length
          ? `<div class="gp-ai-subhead">${esc(t.creditsByYear)}</div>
             ${trackData.years.map(y => {
               const tot = Number(y.total) || 0
               const comp = Number(y.completed) || 0
               const w = tot > 0 ? Math.min(100, Math.round((comp / tot) * 100)) : 0
               return `<div class="gp-ai-year-row">
                 <div class="gp-ai-year-top"><span>${esc(translateYear(y.year, en))}</span><span>${comp} / ${tot}</span></div>
                 <div class="gp-ai-bar"><span style="width:${w}%"></span></div>
               </div>`
             }).join('')}`
          : ''
        return `
          <div class="gp-ai-kv-row"><span>${esc(t.inProgress)}</span><strong>${trackData.inProgress}</strong></div>
          <div class="gp-ai-kv-row"><span>${esc(t.remainingIncl)}</span><strong>${trackData.remaining}</strong></div>
          <div class="gp-ai-kv-row"><span>${esc(t.curTermGpa)}</span><strong>${esc(trackData.currentTermGpaText || '—')}</strong></div>
          <div class="gp-ai-kv-hint">${termHint}</div>
          <div class="gp-ai-kv-row"><span>${esc(t.majorMinGpa)}</span><strong>${minText}</strong></div>
          ${yearsHtml}
          ${trackData.unmatched ? `<div class="gp-ai-kv-hint" style="margin-top:4px;">${esc(t.unmatchedRules(trackData.unmatched))}</div>` : ''}`
      }
      const visits = Number(trackData.policyVisits) || 0
      const mins = Number(trackData.policyMinutes) || 0
      return `
        <div class="gp-ai-kv-row"><span>${esc(t.inProgress)}</span><strong>${trackData.inProgress}</strong></div>
        <div class="gp-ai-kv-row"><span>${esc(t.remainingIncl)}</span><strong>${trackData.remaining}</strong></div>
        <div class="gp-ai-subhead">${esc(t.policyTitle)}</div>
        <div class="gp-ai-kv-row"><span>${esc(t.sessionsAttended)}</span><strong>${visits} / 12 ${esc(t.sessionsUnit)}</strong></div>
        <div class="gp-ai-kv-row"><span>${esc(t.totalTime)}</span><strong>${mins.toLocaleString(en ? 'en-US' : 'zh-CN')} / 1,350 ${esc(t.minutesUnit)}</strong></div>
        ${trackData.unmatched ? `<div class="gp-ai-kv-hint" style="margin-top:4px;">${esc(t.unmatchedRules(trackData.unmatched))}</div>` : ''}`
    }

    function renderAcademicSidebar(t, en) {
      const ov = getOverviewData(bridge)
      const isUS = state.acadTrack !== 'China'
      const cur = isUS ? ov.us : ov.china
      const topRisk = state.risks[0]

      if (!state.acadOpen) {
        return `<section class="gp-ai-acad" aria-label="${esc(t.overview)}">
          <button type="button" class="gp-ai-acad-toggle" data-acad-toggle aria-expanded="false">
            <span>${esc(t.overview)}</span>
            <span class="gp-ai-acad-caret">${esc(t.expand)}</span>
          </button>
          <div class="gp-ai-acad-compact">
            <span>${esc(t.usShort)} <strong>${ov.us.percent}%</strong> · ${ov.us.completed}/${ov.us.total}</span>
            <span>${esc(t.cnShort)} <strong>${ov.china.percent}%</strong></span>
          </div>
        </section>`
      }

      return `<section class="gp-ai-acad" aria-label="${esc(t.overview)}">
        <button type="button" class="gp-ai-acad-toggle" data-acad-toggle aria-expanded="true">
          <span>${esc(t.overview)}</span>
          <span class="gp-ai-acad-caret">${esc(t.collapse)}</span>
        </button>
        <div class="gp-ai-track-seg" role="group" aria-label="${esc(t.overview)}">
          <button type="button" class="gp-ai-track-btn" data-acad-track="US" aria-pressed="${isUS}">${esc(t.usShort)} · ${ov.us.percent}%</button>
          <button type="button" class="gp-ai-track-btn" data-acad-track="China" aria-pressed="${!isUS}">${esc(t.cnShort)} · ${ov.china.percent}%</button>
        </div>
        <div class="gp-ai-acad-hero">
          <div class="gp-ai-acad-metrics">
            <div class="gp-ai-acad-metric">
              <small>${esc(t.cumGpa)}</small>
              <strong>${esc(cur.gpaText || '—')}</strong>
            </div>
            <div class="gp-ai-acad-metric">
              <small>${esc(t.earnedCredits)}</small>
              <strong>${cur.completed} <span>/ ${cur.total}</span></strong>
            </div>
          </div>
          ${renderRing(cur.percent)}
        </div>
        <button type="button" class="gp-ai-acad-detail-btn" data-acad-details aria-expanded="${state.acadDetailsOpen}">
          <span>${esc(t.details)}</span>
          <span>${esc(state.acadDetailsOpen ? t.collapse : t.expand)}</span>
        </button>
        ${state.acadDetailsOpen ? `<div class="gp-ai-acad-details">${renderTrackDetails(cur, isUS, t, en)}</div>` : ''}
        ${topRisk ? `<button type="button" class="gp-ai-risk-pill ${topRisk.severity === 'high' ? 'is-high' : ''}" data-risk-prompt="${esc(topRisk.actionPrompt || '')}">${esc(topRisk.title)}</button>` : ''}
        <div class="gp-ai-acad-actions">
          <button type="button" class="gp-ai-acad-link" data-open-courses="${isUS ? 'US' : 'China'}">${esc(t.manageCourses)}</button>
          <button type="button" class="gp-ai-acad-link is-primary" data-analyze-overview="${isUS ? 'US' : 'China'}">${esc(t.askAiShort)}</button>
        </div>
      </section>`
    }

    function renderDeclinedOverview(t, en) {
      const ov = getOverviewData(bridge)
      const panel = (key, data, open, toggleAttr) => {
        const isUS = key === 'US'
        return `<section class="gp-ai-acad-panel">
          <div class="gp-ai-acad-panel-head">
            <h3>${esc(isUS ? t.usCourses : t.cnCourses)}</h3>
            <button type="button" class="gp-ai-acad-link" data-open-courses="${key}">${esc(t.manageCourses)}</button>
          </div>
          <div class="gp-ai-acad-hero">
            <div class="gp-ai-acad-metrics">
              <div class="gp-ai-acad-metric">
                <small>${esc(t.cumGpa)}</small>
                <strong>${esc(data.gpaText || '—')}</strong>
              </div>
              <div class="gp-ai-acad-metric">
                <small>${esc(t.earnedCredits)}</small>
                <strong>${data.completed} <span>/ ${data.total}</span></strong>
              </div>
            </div>
            ${renderRing(data.percent)}
          </div>
          <button type="button" class="gp-ai-acad-detail-btn" ${toggleAttr} aria-expanded="${open}">
            <span>${esc(t.details)}</span>
            <span>${esc(open ? t.collapse : t.expand)}</span>
          </button>
          ${open ? `<div class="gp-ai-acad-details">${renderTrackDetails(data, isUS, t, en)}</div>` : ''}
        </section>`
      }
      return `<div class="gp-ai-acad-grid">
        ${panel('US', ov.us, state.declinedDetailsUS, 'data-declined-detail="US"')}
        ${panel('China', ov.china, state.declinedDetailsCN, 'data-declined-detail="China"')}
      </div>`
    }

    function renderSidebar(t, en) {
      const groups = groupSessionsByTime(state.sessions, t)
      const listHtml = groups.length
        ? groups.map(g => `
            <div class="gp-ai-hist-group">${esc(g.label)}</div>
            ${g.items.map(s => `
              <div class="gp-ai-hist-item ${s.id === state.currentSessionId ? 'is-active' : ''}">
                <button type="button" class="gp-ai-hist-title" data-open-session="${esc(s.id)}" title="${esc(s.title)}">${esc(s.title || t.newChatTitle)}</button>
                ${state.showDeleted
                  ? `<button type="button" class="gp-ai-hist-act" data-restore-session="${esc(s.id)}" title="${esc(t.restore)}">↺</button>`
                  : `<button type="button" class="gp-ai-hist-act" data-rename-session="${esc(s.id)}" title="${esc(t.rename)}">✎</button>
                     <button type="button" class="gp-ai-hist-act" data-delete-session="${esc(s.id)}" title="${esc(t.del)}">×</button>`
                }
              </div>`).join('')}
          `).join('')
        : `<div class="gp-ai-hist-empty">${esc(state.showDeleted ? t.emptyTrash : t.noHistory)}</div>`

      const retLabel = state.tier === 'pro' ? t.retPro : state.tier === 'plus' ? t.retPlus : t.retFree
      return `<aside class="gp-ai-sidebar" aria-label="${esc(t.sidebarAria)}">
        <div class="gp-ai-sidebar-inner">
          ${renderAcademicSidebar(t, en)}
          <input type="search" class="gp-ai-hist-search" placeholder="${esc(t.histSearch)}" value="${esc(state.historyQuery)}" data-hist-search>
          <div class="gp-ai-hist-toolbar">
            <span>${esc(t.histLabel(retLabel))}</span>
            <button type="button" data-toggle-deleted>${esc(state.showDeleted ? t.backList : t.trash)}</button>
          </div>
          <div class="gp-ai-hist-list">${listHtml}</div>
        </div>
      </aside>
      ${state.sidebarOpen && window.innerWidth <= 960 ? '<div class="gp-ai-sidebar-backdrop" data-close-sidebar></div>' : ''}`
    }

    function renderOnboarding(t, en) {
      if (state.declined) {
        return `<div class="gp-ai-onboard-scroll">
          <div class="gp-ai-onboard-stage is-declined">
            <div class="gp-ai-onboard-hero">
              <div class="gp-ai-brand-mark"><img src="/assets/gpaway-logo.svg" alt="GPAway"><span class="gp-ai-brand-pill">AI</span></div>
              <h1 class="gp-ai-onboard-title">${esc(t.declinedTitle)}</h1>
              <p class="gp-ai-onboard-lead">${esc(t.declinedLead)}</p>
              <button type="button" class="gp-ai-btn gp-ai-btn-primary" data-restart-onboard>${esc(t.enableAi)}</button>
            </div>
            ${renderDeclinedOverview(t, en)}
          </div>
        </div>`
      }

      const step = state.onboardStep
      const dots = `<div class="gp-ai-step-dots" aria-label="Step ${step} of 3">
        <span class="${step === 1 ? 'is-active' : ''}"></span>
        <span class="${step === 2 ? 'is-active' : ''}"></span>
        <span class="${step === 3 ? 'is-active' : ''}"></span>
      </div>`

      if (step === 1) {
        return `<div class="gp-ai-onboard-scroll">
          <div class="gp-ai-onboard-stage">
            <div class="gp-ai-onboard-hero">
              <div class="gp-ai-brand-mark"><img src="/assets/gpaway-logo.svg" alt="GPAway"><span class="gp-ai-brand-pill">AI</span></div>
              <h1 class="gp-ai-onboard-title">${esc(state.requiresReconsent ? t.onboard1TitleRe : t.onboard1Title)}</h1>
              <p class="gp-ai-onboard-lead">${esc(t.onboard1Lead)}</p>
            </div>
            <div class="gp-ai-onboard-sheet">
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.calc}</span><div><strong>${esc(t.cap1Title)}</strong><span>${esc(t.cap1Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.calendar}</span><div><strong>${esc(t.cap2Title)}</strong><span>${esc(t.cap2Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.checkCircle}</span><div><strong>${esc(t.cap3Title)}</strong><span>${esc(t.cap3Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.cap}</span><div><strong>${esc(t.cap4Title)}</strong><span>${esc(t.cap4Desc)}</span></div></div>
            </div>
            <div class="gp-ai-onboard-foot">
              ${dots}
              <div class="gp-ai-onboard-btns">
                <button type="button" class="gp-ai-btn gp-ai-btn-secondary" data-decline-ai>${esc(t.notNow)}</button>
                <button type="button" class="gp-ai-btn gp-ai-btn-primary" data-onboard-next>${esc(t.next)}</button>
              </div>
            </div>
          </div>
        </div>`
      }

      if (step === 2) {
        return `<div class="gp-ai-onboard-scroll">
          <div class="gp-ai-onboard-stage">
            <div class="gp-ai-onboard-hero">
              <div class="gp-ai-brand-mark"><img src="/assets/gpaway-logo.svg" alt="GPAway"><span class="gp-ai-brand-pill">AI</span></div>
              <h1 class="gp-ai-onboard-title">${esc(t.onboard2Title)}</h1>
              <p class="gp-ai-onboard-lead">${esc(t.onboard2Lead)}</p>
            </div>
            <div class="gp-ai-onboard-sheet">
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.database}</span><div><strong>${esc(t.priv1Title)}</strong><span>${esc(t.priv1Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.image}</span><div><strong>${esc(t.priv2Title)}</strong><span>${esc(t.priv2Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.shield}</span><div><strong>${esc(t.priv3Title)}</strong><span>${esc(t.priv3Desc)}</span></div></div>
              <div class="gp-ai-onboard-row"><span class="gp-ai-row-icon" aria-hidden="true">${ICONS.sliders}</span><div><strong>${esc(t.priv4Title)}</strong><span>${esc(t.priv4Desc)}</span></div></div>
            </div>
            <p class="gp-ai-onboard-note">${esc(t.readPrivacyPrefix)}<a class="gp-ai-inline-link" href="/legal/privacy" target="_blank" rel="noopener noreferrer">${esc(t.privacyPolicy)}</a> · <a class="gp-ai-inline-link" href="https://privacy.gpaway.cn/portal/ai" target="_blank" rel="noopener noreferrer">${esc(t.portalLink)}</a></p>
            <div class="gp-ai-onboard-foot">
              ${dots}
              <div class="gp-ai-onboard-btns">
                <button type="button" class="gp-ai-btn gp-ai-btn-secondary" data-onboard-prev>${esc(t.back)}</button>
                <button type="button" class="gp-ai-btn gp-ai-btn-primary" data-onboard-next>${esc(t.next)}</button>
              </div>
            </div>
          </div>
        </div>`
      }

      return `<div class="gp-ai-onboard-scroll">
        <div class="gp-ai-onboard-stage">
          <div class="gp-ai-onboard-hero">
            <div class="gp-ai-brand-mark"><img src="/assets/gpaway-logo.svg" alt="GPAway"><span class="gp-ai-brand-pill">AI</span></div>
            <h1 class="gp-ai-onboard-title">${esc(t.onboard3Title)}</h1>
            <p class="gp-ai-onboard-lead">${esc(t.onboard3Lead)}</p>
          </div>
          <div class="gp-ai-onboard-sheet">
            <div class="gp-ai-consent-meta">
              <span>${esc(t.effectiveVer)}: <strong>${esc(state.consentVersion)}</strong></span>
              <span><a class="gp-ai-inline-link" href="/legal/terms" target="_blank" rel="noopener noreferrer">${esc(t.termsDoc)}</a> · <a class="gp-ai-inline-link" href="/legal/privacy" target="_blank" rel="noopener noreferrer">${esc(t.privacyDoc)}</a></span>
            </div>
            <label class="gp-ai-consent-row">
              <input type="checkbox" id="gp-ai-vision-toggle" ${state.allowVisionRawImage ? 'checked' : ''}>
              <span>${esc(t.visionToggle)}</span>
            </label>
            <label class="gp-ai-consent-row">
              <input type="checkbox" id="gp-ai-accept-check">
              <span>${esc(t.acceptToggle)}</span>
            </label>
          </div>
          <p id="gp-ai-consent-err" class="gp-ai-consent-err" hidden></p>
          <div class="gp-ai-onboard-foot">
            ${dots}
            <div class="gp-ai-onboard-btns">
              <button type="button" class="gp-ai-btn gp-ai-btn-secondary" data-onboard-prev>${esc(t.back)}</button>
              <button type="button" class="gp-ai-btn gp-ai-btn-primary" data-consent-submit>${esc(t.startAi)}</button>
            </div>
          </div>
        </div>
      </div>`
    }

    function renderCard(card, msgIdx, cardIdx, t) {
      if (!card || typeof card !== 'object') return ''
      if (card.type === 'gpa_analysis') {
        const comps = Array.isArray(card.comparisons) && card.comparisons.length
          ? `<div style="display:grid;gap:5px;">${card.comparisons.map(c => `<div class="gp-ai-plan-course"><span>${esc(c.label)} (+${c.extraCredits} ${esc(t.creditsShort)})</span><strong>${c.projectedGpa != null ? c.projectedGpa.toFixed(2) : '—'}${c.delta != null ? ` (${c.delta >= 0 ? '+' : ''}${c.delta.toFixed(2)})` : ''}</strong></div>`).join('')}</div>` : ''
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag is-ok">${esc(t.detTag)}</span></div>
          <div class="gp-ai-card-grid">
            <div class="gp-ai-kv"><small>${esc(t.curGpaLabel)}</small><b>${card.currentGpa != null ? card.currentGpa.toFixed(2) : '—'}</b></div>
            <div class="gp-ai-kv"><small>${esc(t.gradedCredits)}</small><b>${card.gradedCredits ?? 0}</b></div>
            ${card.targetGpa != null ? `<div class="gp-ai-kv"><small>${esc(t.targetGpa)}</small><b>${card.targetGpa.toFixed(2)}</b></div>` : ''}
            ${card.requiredLetter ? `<div class="gp-ai-kv"><small>${esc(t.avgNeeded(card.plannedCredits))}</small><b style="font-size:14px;">${esc(card.requiredLetter)}</b></div>` : ''}
          </div>
          ${comps}
        </div>`
      }
      if (card.type === 'graduation_audit') {
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag">${esc(t.auditTag)}</span></div>
          <div class="gp-ai-card-grid">
            <div class="gp-ai-kv"><small>${esc(t.metCourses)}</small><b>${card.metCount ?? 0}</b></div>
            <div class="gp-ai-kv"><small>${esc(t.inProgCourses)}</small><b>${card.inProgressCount ?? 0}</b></div>
            <div class="gp-ai-kv"><small>${esc(t.unmetCourses)}</small><b>${card.unmetCount ?? 0}</b></div>
            <div class="gp-ai-kv"><small>${esc(t.pendingReview)}</small><b>${card.unverifiedCount ?? 0}</b></div>
          </div>
          ${card.unmet?.length ? `<div style="font-size:12.5px;color:var(--ink-secondary);">${esc(t.unmetSample)}${card.unmet.slice(0, 8).map(c => esc(c.code)).join('、')}</div>` : ''}
          <div style="font-size:11.5px;color:var(--ink-secondary);">${esc(card.disclaimer || '')}</div>
        </div>`
      }
      if (card.type === 'grad_admissions') {
        const reqs = (card.hardRequirements || []).map(r => {
          const badgeCls = r.status === 'met' ? 'is-ok' : r.status === 'unmet' ? 'is-miss' : 'is-warn'
          const badgeTxt = r.status === 'met' ? t.metTag : r.status === 'unmet' ? t.unmetTag : t.unknownTag
          return `<div class="gp-ai-plan-course">
            <span><strong>${esc(r.program)}</strong> (${esc(r.year)}) · ${esc(t.rawReq)}: ${esc(r.gpaRaw)}${r.gpa4Scale != null ? ` · ${esc(t.scale4)} ${r.gpa4Scale} (${esc(r.gpaConversionSource || t.refLabel)})` : ''}</span>
            <span class="gp-ai-card-tag ${badgeCls}">${esc(badgeTxt)}</span>
          </div>`
        }).join('')
        const prereqs = (card.prereqMappings || []).map(p => `<div class="gp-ai-plan-course">
          <span>${esc(p.targetRequirement)} → <strong>${esc(p.wkuCode || '—')}</strong> ${esc(p.wkuCn)} ${p.wkuEn ? `(${esc(p.wkuEn)})` : ''} ${p.credits != null ? `· ${p.credits} ${esc(t.creditsShort)}` : ''}${p.confidence != null ? ` · ${Math.round(p.confidence * 100)}%` : ''}</span>
          <span class="gp-ai-card-tag ${p.taken ? 'is-ok' : 'is-warn'}">${esc(p.taken ? t.takenTag : t.candTag)}</span>
        </div>`).join('')
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag">${esc(t.gradTitleTag(card.studentGpa != null ? Number(card.studentGpa).toFixed(2) : '—'))}</span></div>
          ${reqs || `<div style="font-size:13px;color:var(--ink-secondary);">${esc(t.gradNoData)}</div>`}
          ${prereqs ? `<div style="font-size:12.5px;font-weight:700;color:var(--ink-strong);">${esc(t.prereqHead)}</div>${prereqs}` : ''}
          <div style="font-size:11.5px;color:var(--ink-secondary);">${esc(card.disclaimer || '')}</div>
        </div>`
      }
      if (card.type === 'plan_draft') {
        const termsHtml = (card.terms || []).map((tm, ti) => `
          <div>
            <div style="font-size:12.5px;font-weight:700;margin-bottom:4px;">${esc(tm.term)} (${tm.totalCredits} ${esc(t.creditsShort)})</div>
            <div style="display:grid;gap:4px;">
              ${(tm.courses || []).map((c, ci) => `
                <div class="gp-ai-plan-course">
                  <span><strong>${esc(c.code)}</strong> ${esc(c.cn)} · ${c.credits} ${esc(t.creditsShort)} · <small style="color:var(--ink-secondary);">${esc(c.offeringLabel || '')}</small></span>
                  ${card.confirmed ? '' : `<button type="button" data-remove-plan-course="${msgIdx}:${cardIdx}:${ti}:${ci}" title="${esc(t.remove)}">×</button>`}
                </div>`).join('')}
            </div>
          </div>`).join('')
        return `<div class="gp-ai-card">
          <div class="gp-ai-card-head"><strong>${esc(card.title)}</strong><span class="gp-ai-card-tag ${card.confirmed ? 'is-ok' : 'is-warn'}">${esc(card.confirmed ? t.draftSaved : t.draftPending)}</span></div>
          ${termsHtml}
          <div class="gp-ai-plan-actions">
            <span style="font-size:11.5px;color:var(--ink-secondary);margin-right:auto;">${esc(card.note || '')}</span>
            ${card.snapshotId ? `<button type="button" class="gp-ai-btn gp-ai-btn-secondary" data-undo-plan="${esc(card.snapshotId)}" data-msg-card="${msgIdx}:${cardIdx}">${esc(t.undoSavePlan)}</button>` : ''}
            ${card.confirmed ? '' : `<button type="button" class="gp-ai-btn gp-ai-btn-primary" data-apply-plan="${msgIdx}:${cardIdx}">${esc(t.confirmSavePlan)}</button>`}
          </div>
        </div>`
      }
      return ''
    }

    function renderMessages(t) {
      return state.messages.map((m, idx) => {
        if (m.role === 'user') {
          const thumbs = (m.attachments || []).filter(a => a.kind === 'image' && a.previewUrl)
          const files = (m.attachments || []).filter(a => a.kind === 'file')
          return `<div class="gp-ai-msg-user">
            ${thumbs.length ? `<div class="gp-ai-msg-thumbs">${thumbs.map(th => `<img src="${esc(th.previewUrl)}" alt="${esc(th.fileName)}" data-lightbox="${esc(th.previewUrl)}">`).join('')}</div>` : ''}
            ${files.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px;">${files.map(f => `<span class="gp-ai-card-tag">📎 ${esc(f.fileName)}</span>`).join('')}</div>` : ''}
            ${esc(m.content)}
          </div>`
        }
        const stepsOpen = m.streaming || state.openSteps.has(idx)
        const stepsHtml = m.steps?.length
          ? `<div class="gp-ai-steps">
              <button type="button" class="gp-ai-steps-toggle" data-toggle-steps="${idx}" aria-expanded="${stepsOpen}">
                ${m.streaming ? '<span class="gp-ai-dot-run"></span>' : '<span class="gp-ai-dot-done"></span>'}
                <span>${m.streaming ? esc(m.steps[m.steps.length - 1].label) : esc(t.stepsDone(m.steps.length))}</span>
              </button>
              ${stepsOpen ? `<ul class="gp-ai-steps-list">${m.steps.map(s => `<li><span class="${s.status === 'running' ? 'gp-ai-dot-run' : 'gp-ai-dot-done'}"></span><span>${esc(s.label)}</span></li>`).join('')}</ul>` : ''}
            </div>` : ''
        const cardsHtml = (m.cards || []).map((c, ci) => renderCard(c, idx, ci, t)).join('')
        const sourcesOpen = state.openSources.has(idx)
        const sourcesHtml = m.sources?.length
          ? `<div class="gp-ai-sources">
              <button type="button" class="gp-ai-sources-toggle" data-toggle-sources="${idx}" aria-expanded="${sourcesOpen}">${esc(t.sourcesLabel(m.sources.length))}</button>
              ${sourcesOpen ? `<div class="gp-ai-sources-list">${m.sources.map(s => {
                const href = safeUrl(s.url)
                const label = `${s.official ? t.officialTag : ''}${s.title}${s.year ? ' (' + s.year + ')' : ''}${s.page ? ' ' + s.page : ''}`
                return href
                  ? `<a class="gp-ai-source-chip" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
                  : `<span class="gp-ai-source-chip">${esc(label)}</span>`
              }).join('')}</div>` : ''}
            </div>` : ''
        const fallbackHtml = m.fallbackInfo?.message
          ? `<div class="gp-ai-fallback-note">${esc(m.fallbackInfo.message)}</div>` : ''
        const metaHtml = m.modelLabel || m.model
          ? `<div class="gp-ai-model-meta"><span>${esc(m.modelLabel || m.model)}${m.modelVersion ? ' · ' + esc(m.modelVersion) : ''}</span>${m.provider ? `<span class="gp-ai-card-tag">${esc(m.provider.toUpperCase())}</span>` : ''}</div>` : ''
        return `<div class="gp-ai-msg-assistant">
          ${metaHtml}
          ${fallbackHtml}
          ${stepsHtml}
          <div class="gp-ai-prose">${renderMarkdown(m.content || (m.streaming ? t.analyzing : ''))}</div>
          ${cardsHtml}
          ${sourcesHtml}
          ${!m.streaming ? `<div class="gp-ai-actions">
            <button type="button" class="gp-ai-act-btn" data-copy-msg="${idx}" title="${esc(t.copy)}" aria-label="${esc(t.copy)}">${ICONS.copy}</button>
            <button type="button" class="gp-ai-act-btn" data-vote-msg="${idx}:1" aria-pressed="${m.vote === 1}" title="${esc(t.like)}" aria-label="${esc(t.like)}">${ICONS.up}</button>
            <button type="button" class="gp-ai-act-btn" data-vote-msg="${idx}:-1" aria-pressed="${m.vote === -1}" title="${esc(t.dislike)}" aria-label="${esc(t.dislike)}">${ICONS.down}</button>
            <button type="button" class="gp-ai-act-btn" data-regen-msg="${idx}" title="${esc(t.regen)}" aria-label="${esc(t.regen)}">${ICONS.regen}</button>
          </div>` : ''}
        </div>`
      }).join('')
    }

    function currentDraftKey() { return state.currentSessionId || '__new__' }

    function renderComposer(t) {
      const selected = state.models.find(m => m.slug === state.selectedModel) || state.models[0]
      const draft = state.drafts.get(currentDraftKey()) || ''
      const supportedEfforts = Array.isArray(selected?.capabilities?.reasoning_levels) ? selected.capabilities.reasoning_levels : ['off']
      const effortIdx = Math.max(0, supportedEfforts.indexOf(state.effort))
      const canImage = ['plus', 'pro'].includes(state.tier)
      const canFile = state.tier === 'pro'
      const hasImageAttached = state.attachments.some(a => a.kind === 'image')
      const visionWarning = hasImageAttached && selected && !selected.capabilities?.vision
        ? `<div class="gp-ai-fallback-note">${esc(t.visionWarn(selected.display_name))}</div>` : ''

      return `<div class="gp-ai-composer-wrap">
        <div class="gp-ai-composer">
          ${visionWarning}
          ${state.attachments.length ? `<div class="gp-ai-attach-strip">
            ${state.attachments.map((a, i) => a.kind === 'image' && a.previewUrl
              ? `<div class="gp-ai-thumb"><img src="${esc(a.previewUrl)}" alt="${esc(a.fileName)}"><button type="button" data-rm-att="${i}" aria-label="${esc(t.remove)}">×</button></div>`
              : `<div class="gp-ai-file-chip"><span>${esc(a.fileName)} · ${esc(a.parseStatus === 'ready' ? t.statusReady : a.parseStatus === 'failed' ? t.statusFailed : t.statusUploading)}</span><button type="button" data-rm-att="${i}" aria-label="${esc(t.remove)}">×</button></div>`
            ).join('')}
          </div>` : ''}
          <textarea rows="1" placeholder="${esc(t.composerPlaceholder)}" data-composer-input ${state.busy ? 'disabled' : ''}>${esc(draft)}</textarea>
          <div class="gp-ai-toolbar">
            <div class="gp-ai-add-wrap">
              <input type="file" id="gp-ai-img-input" accept="image/png,image/jpeg,image/webp" hidden>
              <input type="file" id="gp-ai-file-input" accept=".pdf,.docx,.xlsx,.csv,.txt,.md,.json" hidden>
              <button type="button" class="gp-ai-tool-pill" data-plus-toggle aria-label="${esc(t.addAttachment)}" title="${esc(t.addAttachment)}" style="width:32px;padding:0;justify-content:center;">${ICONS.plus}</button>
              ${state.plusOpen ? `<div class="gp-ai-plus-menu">
                <button type="button" data-upload-image class="${canImage ? '' : 'is-locked'}" title="${esc(canImage ? t.imgTitleOn : t.imgTitleOff)}">
                  <span>${esc(t.uploadImage)}</span>
                  ${canImage ? '' : `<span>${ICONS.lock} <span class="gp-ai-tier-badge">${esc(t.plusOnly)}</span></span>`}
                </button>
                <button type="button" data-upload-file class="${canFile ? '' : 'is-locked'}" title="${esc(canFile ? t.fileTitleOn : t.fileTitleOff)}">
                  <span>${esc(t.uploadFile)}</span>
                  ${canFile ? '' : `<span>${ICONS.lock} <span class="gp-ai-tier-badge">${esc(t.proOnly)}</span></span>`}
                </button>
              </div>` : ''}
            </div>
            <button type="button" class="gp-ai-tool-pill" data-web-toggle aria-pressed="${state.online}" title="${esc(t.webTitle)}">${ICONS.globe}<span>${esc(t.web)}</span></button>
            <span class="gp-ai-spacer"></span>
            <div class="gp-ai-model-wrap">
              <button type="button" class="gp-ai-tool-pill" data-model-toggle>${esc(selected?.display_name || t.chooseModel)} · ${esc(t.effort[state.effort] || t.effort.off)}</button>
              ${state.modelPopOpen ? `<div class="gp-ai-model-pop">
                <div class="gp-ai-model-list">
                  ${state.models.map(m => {
                    const caps = m.capabilities || {}
                    const tags = [
                      m.provider?.toUpperCase(),
                      caps.context_window ? Math.round(caps.context_window / 1000) + 'K' : '',
                      caps.vision ? 'Vision' : '',
                      caps.tools ? 'Tools' : ''
                    ].filter(Boolean).join(' · ')
                    return `<button type="button" class="gp-ai-model-opt" data-pick-model="${esc(m.slug)}" aria-pressed="${m.slug === selected?.slug}">
                      <strong>${esc(m.display_name)}</strong>
                      <small>${esc(tags)}${m.version_label && m.version_label !== m.display_name ? ' · ' + esc(m.version_label) : ''}</small>
                    </button>`
                  }).join('') || `<div style="font-size:12px;color:var(--ink-secondary);padding:8px;">${esc(t.noModels)}</div>`}
                </div>
                ${supportedEfforts.length > 1 ? `<div class="gp-ai-effort-row">
                  <div style="display:flex;justify-content:space-between;"><span>${esc(t.reasoning)}</span><strong>${esc(t.effort[supportedEfforts[effortIdx]] || t.effort.off)}</strong></div>
                  <input type="range" min="0" max="${supportedEfforts.length - 1}" step="1" value="${effortIdx}" data-effort-slider>
                </div>` : ''}
              </div>` : ''}
            </div>
            <button type="button" class="gp-ai-send-btn ${state.busy ? 'is-stop' : ''}" data-send-or-stop aria-label="${esc(state.busy ? t.stop : t.send)}">${state.busy ? ICONS.stop : ICONS.send}</button>
          </div>
        </div>
      </div>`
    }

    function syncSettingsConsent(t) {
      const descEl = document.getElementById('profile-ai-consent-desc')
      const withdrawBtn = document.getElementById('profile-ai-withdraw-btn')
      if (descEl) {
        descEl.textContent = state.consentValid
          ? t.settingsConsentOk(state.consentVersion)
          : state.requiresReconsent
            ? t.settingsConsentRe
            : t.settingsConsentOff
      }
      if (withdrawBtn) {
        withdrawBtn.hidden = !state.consentValid
        withdrawBtn.onclick = async () => {
          if (!confirm(t.withdrawConfirm)) return
          try {
            const r = await apiFetch(bridge, 'ai-consent', { method: 'POST', body: { op: 'withdraw' } })
            if (!r.ok) throw new Error(t.withdrawFail)
            state.consentValid = false
            state.declined = false
            state.onboardStep = 1
            syncSettingsConsent(t)
            bridge.toast(t.withdrawOk)
            render()
          } catch (err) { bridge.toast(err.message || t.withdrawFail) }
        }
      }
    }

    function render() {
      const en = isEn()
      const t = tr(en)

      // Strict Onboarding Isolation: NO AI sidebar and NO top-left AI chrome before consent
      if (!state.consentLoaded) {
        root.className = 'gp-ai-shell is-onboarding'
        root.innerHTML = `<div class="gp-ai-main"><div class="gp-ai-onboard-scroll"><div class="gp-ai-onboard-stage"><span class="gp-ai-spinner" aria-label="Loading"></span></div></div></div>`
        syncSettingsConsent(t)
        return
      }

      if (!state.consentValid) {
        root.className = 'gp-ai-shell is-onboarding'
        root.innerHTML = `<div class="gp-ai-main">${renderOnboarding(t, en)}</div>`
        bindEvents(t)
        syncSettingsConsent(t)
        return
      }

      // Active Consented Workspace
      const isNew = !state.messages.length
      root.className = 'gp-ai-shell' + (state.sidebarOpen ? ' sidebar-open' : '')

      const stageHtml = isNew
        ? `<div class="gp-ai-stage is-empty">
            <div class="gp-ai-greeting">
              <h1>${esc(t.greetTitle)}</h1>
              <p>${esc(t.greetSub)}</p>
            </div>
            ${renderComposer(t)}
            <div class="gp-ai-quick-prompts">
              ${t.quickPrompts.map(q => `<button type="button" class="gp-ai-quick-btn" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}
            </div>
          </div>`
        : `<div class="gp-ai-stage">
            <div class="gp-ai-scroll" role="log">
              <div class="gp-ai-log">${renderMessages(t)}</div>
            </div>
            ${renderComposer(t)}
          </div>`

      root.innerHTML = `
        ${renderSidebar(t, en)}
        <div class="gp-ai-main">
          <div class="gp-ai-topbar">
            <div class="gp-ai-topbar-left">
              <button type="button" class="gp-ai-circle-btn" data-toggle-sidebar aria-label="${esc(t.toggleSidebar)}" title="${esc(t.toggleSidebar)}">${ICONS.sidebar}</button>
              <button type="button" class="gp-ai-circle-btn" data-new-chat aria-label="${esc(t.newChatBtn)}" title="${esc(t.newChatBtn)}">${ICONS.newChat}</button>
            </div>
            <div class="gp-ai-topbar-right">
              ${state.meter ? `<span class="gp-ai-tool-pill" style="cursor:default;" title="${esc(t.quotaTitle)}">${esc(t.quotaPill(state.meter.remainingPercent ?? '—', state.meter.monthlyPercent ?? '—'))}</span>` : ''}
            </div>
          </div>
          ${stageHtml}
        </div>`

      bindEvents(t)
      syncSettingsConsent(t)
      const ta = root.querySelector('[data-composer-input]')
      if (ta) {
        ta.style.height = 'auto'
        ta.style.height = Math.min(180, ta.scrollHeight) + 'px'
      }
    }

    function bindEvents(t) {
      root.querySelector('[data-toggle-sidebar]')?.addEventListener('click', () => { state.sidebarOpen = !state.sidebarOpen; render() })
      root.querySelector('[data-close-sidebar]')?.addEventListener('click', () => { state.sidebarOpen = false; render() })
      root.querySelector('[data-new-chat]')?.addEventListener('click', () => {
        state.currentSessionId = null
        state.messages = []
        state.attachments = []
        state.openSteps.clear()
        state.openSources.clear()
        if (window.innerWidth <= 960) state.sidebarOpen = false
        render()
      })

      // Fused Academic Overview controls
      root.querySelector('[data-acad-toggle]')?.addEventListener('click', () => { state.acadOpen = !state.acadOpen; render() })
      root.querySelectorAll('[data-acad-track]').forEach(b => b.addEventListener('click', () => {
        state.acadTrack = b.dataset.acadTrack === 'China' ? 'China' : 'US'
        render()
      }))
      root.querySelector('[data-acad-details]')?.addEventListener('click', () => { state.acadDetailsOpen = !state.acadDetailsOpen; render() })
      root.querySelectorAll('[data-declined-detail]').forEach(b => b.addEventListener('click', () => {
        if (b.dataset.declinedDetail === 'US') state.declinedDetailsUS = !state.declinedDetailsUS
        else state.declinedDetailsCN = !state.declinedDetailsCN
        render()
      }))
      root.querySelectorAll('[data-open-courses]').forEach(b => b.addEventListener('click', () => bridge.openCourses?.(b.dataset.openCourses)))
      root.querySelectorAll('[data-open-settings]').forEach(b => b.addEventListener('click', () => bridge.openSettings?.()))
      root.querySelectorAll('[data-analyze-overview]').forEach(b => b.addEventListener('click', () => {
        if (!state.consentValid) return
        const q = t.analyzeOverviewPrompt(b.dataset.analyzeOverview)
        if (window.innerWidth <= 960) state.sidebarOpen = false
        sendMessage(q)
      }))
      root.querySelectorAll('[data-risk-prompt]').forEach(b => b.addEventListener('click', () => {
        const q = b.dataset.riskPrompt
        if (!state.consentValid || !q) return
        if (window.innerWidth <= 960) state.sidebarOpen = false
        sendMessage(q)
      }))

      // Onboarding
      root.querySelector('[data-onboard-next]')?.addEventListener('click', () => { state.onboardStep = Math.min(3, state.onboardStep + 1); render() })
      root.querySelector('[data-onboard-prev]')?.addEventListener('click', () => { state.onboardStep = Math.max(1, state.onboardStep - 1); render() })
      root.querySelector('[data-decline-ai]')?.addEventListener('click', () => { state.declined = true; render() })
      root.querySelector('[data-restart-onboard]')?.addEventListener('click', () => { state.declined = false; state.onboardStep = 1; render() })
      root.querySelector('[data-consent-submit]')?.addEventListener('click', async () => {
        const accepted = root.querySelector('#gp-ai-accept-check')?.checked
        const errEl = root.querySelector('#gp-ai-consent-err')
        if (!accepted) {
          if (errEl) { errEl.textContent = t.acceptErr; errEl.hidden = false }
          return
        }
        const allowVision = root.querySelector('#gp-ai-vision-toggle')?.checked !== false
        try {
          const r = await apiFetch(bridge, 'ai-consent', {
            method: 'POST',
            body: { op: 'grant', version: state.consentVersion, accepted: true, allowVisionRawImage: allowVision }
          })
          const d = await r.json()
          if (!r.ok) throw new Error(d.error || t.consentErrDefault)
          state.consentValid = Boolean(d.consentValid)
          state.requiresReconsent = false
          state.allowVisionRawImage = allowVision
          state.sidebarOpen = window.innerWidth > 1080
          await loadModelsAndSessions()
          render()
        } catch (err) {
          if (errEl) { errEl.textContent = err.message; errEl.hidden = false }
        }
      })

      // History
      root.querySelector('[data-hist-search]')?.addEventListener('input', e => {
        state.historyQuery = e.target.value
        loadSessions()
      })
      root.querySelector('[data-toggle-deleted]')?.addEventListener('click', () => {
        state.showDeleted = !state.showDeleted
        loadSessions()
      })
      root.querySelectorAll('[data-open-session]').forEach(b => b.addEventListener('click', () => openSession(b.dataset.openSession, t)))
      root.querySelectorAll('[data-delete-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'delete', id: b.dataset.deleteSession } })
        if (state.currentSessionId === b.dataset.deleteSession) { state.currentSessionId = null; state.messages = [] }
        loadSessions()
      }))
      root.querySelectorAll('[data-restore-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'restore', id: b.dataset.restoreSession } })
        loadSessions()
      }))
      root.querySelectorAll('[data-rename-session]').forEach(b => b.addEventListener('click', async e => {
        e.stopPropagation()
        const title = prompt(t.renamePrompt)
        if (!title?.trim()) return
        await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'rename', id: b.dataset.renameSession, title: title.trim() } })
        loadSessions()
      }))

      // Steps & Sources toggles
      root.querySelectorAll('[data-toggle-steps]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.toggleSteps)
        if (state.openSteps.has(idx)) state.openSteps.delete(idx)
        else state.openSteps.add(idx)
        render()
      }))
      root.querySelectorAll('[data-toggle-sources]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.toggleSources)
        if (state.openSources.has(idx)) state.openSources.delete(idx)
        else state.openSources.add(idx)
        render()
      }))

      // Quick prompts
      root.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => sendMessage(b.dataset.quick)))

      // Composer
      const ta = root.querySelector('[data-composer-input]')
      if (ta) {
        ta.addEventListener('input', () => {
          state.drafts.set(currentDraftKey(), ta.value)
          ta.style.height = 'auto'
          ta.style.height = Math.min(180, ta.scrollHeight) + 'px'
        })
        ta.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault()
            if (!state.busy) sendMessage(ta.value)
          }
        })
      }
      root.querySelector('[data-send-or-stop]')?.addEventListener('click', () => {
        if (state.busy) { state.abortCtrl?.abort(); return }
        sendMessage(ta?.value || '')
      })
      root.querySelector('[data-web-toggle]')?.addEventListener('click', () => { state.online = !state.online; render() })
      root.querySelector('[data-plus-toggle]')?.addEventListener('click', () => { state.plusOpen = !state.plusOpen; state.modelPopOpen = false; render() })
      root.querySelector('[data-model-toggle]')?.addEventListener('click', () => { state.modelPopOpen = !state.modelPopOpen; state.plusOpen = false; render() })
      root.querySelectorAll('[data-pick-model]').forEach(b => b.addEventListener('click', () => {
        state.selectedModel = b.dataset.pickModel
        const sel = state.models.find(m => m.slug === state.selectedModel)
        const levels = sel?.capabilities?.reasoning_levels || ['off']
        if (!levels.includes(state.effort)) state.effort = levels[0]
        state.modelPopOpen = false
        render()
      }))
      root.querySelector('[data-effort-slider]')?.addEventListener('input', e => {
        const sel = state.models.find(m => m.slug === state.selectedModel)
        const levels = sel?.capabilities?.reasoning_levels || ['off']
        state.effort = levels[Number(e.target.value)] || 'off'
        render()
      })

      // Uploads
      root.querySelector('[data-upload-image]')?.addEventListener('click', () => {
        state.plusOpen = false
        if (!['plus', 'pro'].includes(state.tier)) { bridge.toast(t.imgTierToast); render(); return }
        root.querySelector('#gp-ai-img-input')?.click()
      })
      root.querySelector('[data-upload-file]')?.addEventListener('click', () => {
        state.plusOpen = false
        if (state.tier !== 'pro') { bridge.toast(t.fileTierToast); render(); return }
        root.querySelector('#gp-ai-file-input')?.click()
      })
      root.querySelector('#gp-ai-img-input')?.addEventListener('change', e => handleUpload(e.target.files?.[0], 'image', t))
      root.querySelector('#gp-ai-file-input')?.addEventListener('change', e => handleUpload(e.target.files?.[0], 'file', t))
      root.querySelectorAll('[data-rm-att]').forEach(b => b.addEventListener('click', () => {
        state.attachments.splice(Number(b.dataset.rmAtt), 1)
        render()
      }))

      // Message actions & lightbox
      root.querySelectorAll('[data-lightbox]').forEach(img => img.addEventListener('click', () => {
        const lb = document.createElement('div')
        lb.className = 'gp-ai-lightbox'
        lb.innerHTML = `<img src="${esc(img.dataset.lightbox)}" alt="Preview">`
        lb.onclick = () => lb.remove()
        document.body.appendChild(lb)
      }))
      root.querySelectorAll('[data-copy-msg]').forEach(b => b.addEventListener('click', async () => {
        const msg = state.messages[Number(b.dataset.copyMsg)]
        if (!msg) return
        await navigator.clipboard?.writeText(msg.content || '').catch(() => {})
        bridge.toast(t.copied)
      }))
      root.querySelectorAll('[data-vote-msg]').forEach(b => b.addEventListener('click', async () => {
        const [idxStr, valStr] = b.dataset.voteMsg.split(':')
        const msg = state.messages[Number(idxStr)]
        if (!msg) return
        const nextVal = msg.vote === Number(valStr) ? 0 : Number(valStr)
        msg.vote = nextVal === 0 ? null : nextVal
        render()
        if (msg.id) {
          await apiFetch(bridge, 'ai-sessions', { method: 'POST', body: { op: 'vote', id: state.currentSessionId, messageId: msg.id, value: nextVal } }).catch(() => {})
        }
      }))
      root.querySelectorAll('[data-regen-msg]').forEach(b => b.addEventListener('click', () => {
        const idx = Number(b.dataset.regenMsg)
        const prevUser = state.messages.slice(0, idx).reverse().find(m => m.role === 'user')
        if (prevUser?.content && !state.busy) sendMessage(prevUser.content)
      }))

      // Editable plan draft actions
      root.querySelectorAll('[data-remove-plan-course]').forEach(b => b.addEventListener('click', () => {
        const [mi, ci, ti, pi] = b.dataset.removePlanCourse.split(':').map(Number)
        const term = state.messages[mi]?.cards?.[ci]?.terms?.[ti]
        if (!term) return
        term.courses.splice(pi, 1)
        term.totalCredits = term.courses.reduce((s, c) => s + (Number(c.credits) || 0), 0)
        render()
      }))
      root.querySelectorAll('[data-apply-plan]').forEach(b => b.addEventListener('click', async () => {
        const [mi, ci] = b.dataset.applyPlan.split(':').map(Number)
        const card = state.messages[mi]?.cards?.[ci]
        if (!card) return
        if (!confirm(t.savePlanConfirm)) return
        const r = await apiFetch(bridge, 'ai-plan-apply', {
          method: 'POST',
          body: { op: 'apply', confirmed: true, terms: card.terms, sessionId: state.currentSessionId, messageId: state.messages[mi]?.id }
        })
        const d = await r.json().catch(() => ({}))
        if (!r.ok) { bridge.toast(d.error || t.savePlanFail); return }
        card.confirmed = true
        card.snapshotId = d.snapshotId
        bridge.refreshState?.(d.state)
        bridge.toast(t.savePlanOk)
        render()
      }))
      root.querySelectorAll('[data-undo-plan]').forEach(b => b.addEventListener('click', async () => {
        const [mi, ci] = b.dataset.msgCard.split(':').map(Number)
        const r = await apiFetch(bridge, 'ai-plan-apply', { method: 'POST', body: { op: 'undo', snapshotId: b.dataset.undoPlan } })
        const d = await r.json().catch(() => ({}))
        if (!r.ok) { bridge.toast(d.error || t.undoPlanFail); return }
        const card = state.messages[mi]?.cards?.[ci]
        if (card) { card.confirmed = false; card.snapshotId = null }
        bridge.refreshState?.(d.state)
        bridge.toast(t.undoPlanOk)
        render()
      }))
    }

    async function handleUpload(file, kind, t) {
      if (!file) return
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = String(reader.result || '')
        const temp = { id: null, kind, fileName: file.name, mimeType: file.type, fileSize: file.size, parseStatus: 'uploading', previewUrl: kind === 'image' ? dataUrl : null }
        state.attachments.push(temp)
        render()
        try {
          const r = await apiFetch(bridge, 'ai-attachments', {
            method: 'POST',
            body: { op: 'upload', kind, fileName: file.name, mimeType: file.type || 'application/octet-stream', base64: dataUrl, sessionId: state.currentSessionId }
          })
          const d = await r.json().catch(() => ({}))
          if (!r.ok) throw new Error(d.error || t.uploadErr)
          Object.assign(temp, d.attachment)
        } catch (err) {
          temp.parseStatus = 'failed'
          bridge.toast(err.message || t.uploadErr)
        }
        render()
      }
      reader.readAsDataURL(file)
    }

    async function sendMessage(rawText) {
      const t = tr(isEn())
      const text = String(rawText || '').trim()
      if (!text || state.busy || !state.consentValid) return
      const sentAtts = state.attachments.filter(a => a.id)
      const prevDraft = state.drafts.get(currentDraftKey()) || ''
      state.drafts.set(currentDraftKey(), '')
      state.attachments = []
      state.busy = true
      state.plusOpen = false
      state.modelPopOpen = false
      state.abortCtrl = new AbortController()

      state.messages.push({ role: 'user', content: text, attachments: sentAtts })
      const assistantMsg = { role: 'assistant', content: '', steps: [], cards: [], sources: [], streaming: true }
      state.messages.push(assistantMsg)
      render()

      try {
        const res = await apiFetch(bridge, 'analysis', {
          method: 'POST',
          query: { stream: '1' },
          body: {
            stream: true,
            question: text,
            sessionId: state.currentSessionId,
            model: state.selectedModel,
            effort: state.effort,
            online: state.online,
            lang: document.documentElement.lang,
            attachmentIds: sentAtts.map(a => a.id)
          },
          signal: state.abortCtrl.signal
        })

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          if (res.status === 403 && errData.consentRequired) {
            state.consentValid = false
            state.requiresReconsent = Boolean(errData.requiresReconsent)
            throw new Error(errData.message || t.consentNeed)
          }
          throw new Error(errData.error || t.reqFailed)
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buf = ''
        let evtName = 'message'
        let rafPending = false
        const scheduleRender = () => {
          if (rafPending) return
          rafPending = true
          requestAnimationFrame(() => {
            rafPending = false
            render()
            const scroller = root.querySelector('.gp-ai-scroll')
            if (scroller) scroller.scrollTop = scroller.scrollHeight
          })
        }

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buf += decoder.decode(value, { stream: true })
          const lines = buf.split(/\r?\n/)
          buf = lines.pop() || ''
          for (const line of lines) {
            if (line.startsWith('event:')) { evtName = line.slice(6).trim(); continue }
            if (!line.startsWith('data:')) continue
            let data
            try { data = JSON.parse(line.slice(5).trim()) } catch { continue }
            if (evtName === 'meta' && data.sessionId) state.currentSessionId = data.sessionId
            else if (evtName === 'progress') { assistantMsg.steps = data.steps || []; scheduleRender() }
            else if (evtName === 'delta') { assistantMsg.content += data.text || ''; scheduleRender() }
            else if (evtName === 'card' && data.card) { assistantMsg.cards.push(data.card); scheduleRender() }
            else if (evtName === 'sources' && data.sources) { assistantMsg.sources = data.sources; scheduleRender() }
            else if (evtName === 'fallback') { assistantMsg.fallbackInfo = data; scheduleRender() }
            else if (evtName === 'done') {
              assistantMsg.id = data.messageId
              assistantMsg.provider = data.provider
              assistantMsg.model = data.model
              assistantMsg.modelLabel = data.modelLabel
              assistantMsg.modelVersion = data.modelVersion
              assistantMsg.fallbackInfo = data.fallbackInfo || assistantMsg.fallbackInfo
              assistantMsg.steps = data.steps || assistantMsg.steps
              assistantMsg.cards = data.cards?.length ? data.cards : assistantMsg.cards
              assistantMsg.sources = data.sources?.length ? data.sources : assistantMsg.sources
              if (data.meter) state.meter = data.meter
            } else if (evtName === 'error') {
              throw new Error(data.error || t.reqFailed)
            }
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError') {
          assistantMsg.content = assistantMsg.content || t.stopped
        } else {
          state.drafts.set(currentDraftKey(), prevDraft || text)
          state.attachments = sentAtts
          assistantMsg.content = t.sendFailed(err?.message)
        }
      } finally {
        assistantMsg.streaming = false
        state.busy = false
        state.abortCtrl = null
        loadSessions()
        render()
      }
    }

    async function loadSessions() {
      try {
        const r = await apiFetch(bridge, 'ai-sessions', {
          query: { op: 'list', q: state.historyQuery || '', includeDeleted: state.showDeleted ? '1' : '0' }
        })
        if (!r.ok) return
        const d = await r.json()
        state.sessions = d.sessions || []
        if (d.tier) state.tier = d.tier
        if (state.consentValid && !state.busy) render()
      } catch {}
    }

    async function openSession(id, t) {
      try {
        const r = await apiFetch(bridge, 'ai-sessions', { query: { op: 'get', id } })
        if (!r.ok) { bridge.toast(t.sessionErr); return }
        const d = await r.json()
        state.currentSessionId = id
        state.messages = d.messages || []
        state.attachments = []
        state.openSteps.clear()
        state.openSources.clear()
        if (window.innerWidth <= 960) state.sidebarOpen = false
        render()
      } catch {}
    }

    async function loadModelsAndSessions() {
      const [mRes, aRes] = await Promise.all([
        apiFetch(bridge, 'ai-models').catch(() => null),
        apiFetch(bridge, 'analysis').catch(() => null),
        loadSessions()
      ])
      if (mRes?.ok) {
        const md = await mRes.json()
        state.models = md.models || []
        state.tier = md.tier || state.tier
        if (!state.selectedModel || !state.models.some(m => m.slug === state.selectedModel)) {
          state.selectedModel = md.defaults?.chat || state.models[0]?.slug || ''
        }
      }
      if (aRes?.ok) {
        state.meter = await aRes.json()
      }
    }

    async function bootstrap() {
      try {
        const [cRes, rRes] = await Promise.all([
          apiFetch(bridge, 'ai-consent').catch(() => null),
          apiFetch(bridge, 'ai-risks').catch(() => null)
        ])
        if (cRes?.ok) {
          const cd = await cRes.json()
          state.consentValid = Boolean(cd.consentValid)
          state.requiresReconsent = Boolean(cd.requiresReconsent)
          state.consentVersion = cd.currentVersion || 'ai-v1.0'
        }
        if (rRes?.ok) {
          const rd = await rRes.json()
          state.risks = rd.risks || []
        }
        state.consentLoaded = true
        if (state.consentValid) await loadModelsAndSessions()
      } catch {
        state.consentLoaded = true
      }
      render()
    }

    // Re-render smoothly when UI language changes
    const langObs = new MutationObserver(() => { if (!state.busy) render() })
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })

    // Non-destructive refresh when returning from Courses or updating records
    root.__refresh = () => {
      if (state.busy) return
      render()
      if (state.consentLoaded && state.consentValid) {
        apiFetch(bridge, 'ai-risks').then(r => r?.ok ? r.json() : null).then(rd => {
          if (rd?.risks) { state.risks = rd.risks; if (!state.busy) render() }
        }).catch(() => {})
      }
    }

    bootstrap()
  }

  window.GPAwayAiWorkspace = { mount }
})()
