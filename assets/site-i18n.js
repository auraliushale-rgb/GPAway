(() => {
  'use strict';

  const i18n = window.GPAwayI18n;
  if (!i18n) return;

  // Exact idiomatic English dictionary for GPAway subpages & main app UI
  const EXACT = {
    // Common / Navigation / Actions
    '首页': 'Home',
    '返回': 'Back',
    '返回首页': 'Back to Home',
    '返回登录': 'Back to Sign In',
    '开始使用': 'Get Started',
    '登录': 'Sign In',
    '注册': 'Sign Up',
    '退出登录': 'Sign Out',
    '确认': 'Confirm',
    '确定': 'OK',
    '取消': 'Cancel',
    '保存': 'Save',
    '保存设置': 'Save Settings',
    '关闭': 'Close',
    '删除': 'Delete',
    '移除': 'Remove',
    '编辑': 'Edit',
    '添加': 'Add',
    '重置': 'Reset',
    '恢复默认': 'Restore Defaults',
    '刷新': 'Refresh',
    '重试': 'Retry',
    '加载中…': 'Loading…',
    '正在加载…': 'Loading…',
    '正在加载': 'Loading',
    '（正在加载）': '(loading…)',
    '提交': 'Submit',
    '发送': 'Send',
    '复制': 'Copy',
    '下载': 'Download',
    '导出': 'Export',
    '导入': 'Import',
    '搜索': 'Search',
    '筛选': 'Filter',
    '全部': 'All',
    '暂无数据': 'No data yet',
    '上一页': 'Previous',
    '下一页': 'Next',
    '启用': 'Enable',
    '禁用': 'Disable',
    '已启用': 'Enabled',
    '未启用': 'Disabled',
    '已保存': 'Saved',
    '保存中…': 'Saving…',
    '提交中…': 'Submitting…',
    '请稍候…': 'Please wait…',
    '服务条款': 'Terms of Service',
    '隐私政策': 'Privacy Policy',
    '《服务条款》': 'Terms of Service',
    '《隐私政策》': 'Privacy Policy',
    '《隐私权政策》': 'Privacy Policy',
    '隐私权政策': 'Privacy Policy',
    '《GPAway 用户服务协议》': 'GPAway Terms of Service',
    '《GPAway 隐私权政策》': 'GPAway Privacy Policy',
    '隐私门户': 'Privacy Portal',
    'GPAway 隐私门户': 'GPAway Privacy Portal',
    'GPAway 主应用': 'GPAway App',

    // Main app tabs & tracks
    '美方课程': 'U.S. Courses',
    '中方课程': 'Chinese-Side Courses',
    '美方': 'U.S.',
    '中方': 'CN',
    '温州肯恩大学': 'Wenzhou-Kean University',
    '美国肯恩大学': 'Kean University (USA)',
    '温肯': 'WKU',
    '美肯': 'Kean USA',
    '两校': 'Both Campuses',
    '已注册': 'Registered',
    '已修/已注册': 'Registered',
    '培养方案': 'Degree Plan',
    '计划课程': 'Planned',
    '辅修': 'Minors',
    '辅修方案': 'Minors',
    '课程导览': 'Course Guide',
    '绩点预测': 'GPA Forecast',
    '成绩预测': 'GPA Forecast',
    '设置': 'Settings',
    '个人资料': 'Profile',
    '课程同步': 'Course Sync',
    '学期设置': 'Terms',
    '绩点规则': 'Grading Rules',
    '备份与恢复': 'Backup & Restore',
    '数据备份': 'Backup',
    '云端账号': 'Cloud Account',
    '云端同步': 'Cloud Sync',
    '本地模式': 'Local Mode',
    '导出 JSON 备份': 'Export JSON Backup',
    '导入 JSON 备份': 'Import JSON Backup',
    '导出备份': 'Export Backup',
    '导入备份': 'Import Backup',
    '恢复示例': 'Reset Sample',

    // Course status & grading
    '已完成': 'Completed',
    '已修': 'Completed',
    '在读': 'In Progress',
    '在修': 'In Progress',
    '修读中': 'In Progress',
    '计划': 'Planned',
    '未开始': 'Not Started',
    '已退课': 'Withdrawn',
    '重修': 'Retaken',
    '学分': 'Credits',
    '总学分': 'Total Credits',
    '已修学分': 'Earned Credits',
    '已获学分': 'Earned Credits',
    '在修学分': 'In-Progress Credits',
    '剩余学分': 'Remaining Credits',
    '累计绩点': 'Cumulative GPA',
    '学期绩点': 'Term GPA',
    '累计 GPA': 'Cumulative GPA',
    '本学期 GPA': 'Term GPA',
    '预设成绩': 'What-If Grades',
    '清除预设': 'Clear What-Ifs',
    '当前专业': 'Major',
    '当前年级': 'Class Standing',
    '当前学期': 'Current Term',
    '入学级数': 'Entry Year',
    '入学年份': 'Entry Year',
    '大一': 'Freshman',
    '大二': 'Sophomore',
    '大三': 'Junior',
    '大四': 'Senior',
    '秋季': 'Fall',
    '春季': 'Spring',
    '夏季': 'Summer',
    '冬季': 'Winter',
    '通识选修': 'Gen Ed Elective',
    '自由选修': 'Free Elective',
    '专业选修': 'Major Elective',
    '核心必修': 'Major Core',
    '必修': 'Required',
    '选修': 'Elective',
    '通识课': 'General Education',
    '英语与学术写作': 'English & Composition',
    '国情': 'General Studies',
    '体育': 'Physical Education',
    '艺术': 'Arts',
    '国情课': 'General Studies',
    '课程代码': 'Course Code',
    '课程名称': 'Course Title',
    '成绩': 'Grade',
    '备注': 'Notes',
    '先修条件': 'Prerequisites',
    '同修条件': 'Corequisites',
    '排课学期': 'Recent Terms',
    '添加课程': 'Add Course',
    '选择课程': 'Select Course',
    '选择学期': 'Select Term',
    '选择专业': 'Select Major',
    '选择辅修': 'Select Minor',
    '资源加载失败，请检查网络后刷新页面': 'Failed to load resources. Check your connection and refresh.',

    // GPAway AI UI
    '智能学业分析': 'GPAway AI',
    '无限次': 'Unlimited',
    '今日已用完': 'Daily limit reached',
    '联网搜索': 'Web Search',
    '思考强度': 'Reasoning',
    '深度思考': 'Reasoning',
    '关闭': 'Off',
    '低': 'Low',
    '高': 'High',
    '最高': 'Max',
    '上传成绩截图': 'Upload Transcript Screenshot',
    '清空对话': 'Clear Chat',
    '发送问题': 'Send Message',
    '同意并启用': 'Agree & Enable',

    // Auth & TOTP
    '邮箱': 'Email',
    '邮箱地址': 'Email Address',
    '电子邮箱': 'Email Address',
    '密码': 'Password',
    '验证码': 'Verification Code',
    '发送验证码': 'Send Code',
    '动态口令': 'Authenticator Code',
    '动态验证码': 'Authenticator Code',
    '二步验证': 'Two-Factor Authentication',
    '使用 Google 登录': 'Continue with Google',
    '使用 Microsoft 登录': 'Continue with Microsoft',
    '使用邮箱登录': 'Continue with Email',
    '忘记密码？': 'Forgot password?',
    '创建账号': 'Create Account',
    '已有账号？': 'Already have an account?',
    '还没有账号？': 'No account yet?',
    '绑定新的动态验证器': 'Link New Authenticator',
    '验证并登录': 'Verify & Sign In',

    // Privacy Portal (privacy.html)
    '前往隐私门户': 'Go to Privacy Portal',
    '导出数据': 'Export Data',
    '删除账号': 'Delete Account',
    '历史记录': 'History',
    '账号日志': 'Activity Log',
    '隐私门户说明': 'Portal Guide',
    '完整隐私权政策': 'Full Privacy Policy',
    '本页目录': 'On This Page',
    '欢迎访问 GPAway隐私门户': 'Welcome to the GPAway Privacy Portal',
    '欢迎访问 GPAway 隐私门户': 'Welcome to the GPAway Privacy Portal',
    'GPAway 隐私门户 · 个人数据权利中心': 'GPAway Privacy Portal · Personal Data Center',
    '独立隐私自助中心核心说明：': 'About this portal:',
    '申请数据导出': 'Request Data Export',
    '申请云端数据导出': 'Request Cloud Data Export',
    '导出数据请求': 'Export Requests',
    '导出历史': 'Export History',
    '登录日志': 'Sign-In Activity',
    '待审核': 'Pending Review',
    '已批准': 'Approved',
    '已拒绝': 'Rejected',
    '已过期': 'Expired',
    '已发送': 'Sent',
    '下载数据包': 'Download Archive',
    '账号当前状态': 'Account Status',
    '隐私门户可用功能': 'Available Actions',
    '限制说明与补充路径': 'Notes & Alternatives',
    '正常存续账号': 'Active Account',
    '保护性暂停或待复核账号': 'Suspended / Under Review',
    '无法访问原邮箱或验证器': 'Lost Email or Authenticator Access',

    // Suspended & Appeal pages
    '暂时无法读取账号状态，请重试。': 'Unable to load account status. Please try again.',
    '您的账号已暂停': 'Your Account Is Suspended',
    '提交账号申诉': 'Submit an Account Appeal',
    '提交申诉': 'Submit Appeal',
    '接下来你可以怎么做': 'What You Can Do Next',
    '我们将审核您的账户活动。': 'Our team will review your account activity.',
    '一位GPAway团队成员会一并审核你的申诉请求和活动。': 'A GPAway team member will review your appeal together with your account activity.',
    '一位 GPAway 团队成员会一并审核您的申诉请求和账户活动记录。': 'A GPAway team member will review your appeal together with your account activity.',
    'GPAway 团队人工审核': 'Manual Review by GPAway',
    '申诉结果将会以电子邮件发放。': 'We will email you the review outcome.',
    '邮件通知审核结果': 'Decision Sent by Email',
    '审核大约需要3天。': 'Reviews typically take about 3 days.',
    '审核大约需要 3 天，通过后将立即恢复账号，结果将发送至您的注册邮箱。': 'Reviews typically take about 3 days. Approved accounts are restored immediately and confirmed by email.',
    '填写申诉原因': 'Explain Your Situation',
    '请详细说明频繁更换专业的原因或其他异常操作': 'Please explain why your major was changed multiple times or describe any unusual activity.',
    '请详细说明相关操作背景、原因或需要澄清的情况，以便团队准确核实。': 'Please share context, reasons, or anything that helps our team verify the activity accurately.',
    '申诉原因说明': 'Appeal Details',
    '关联账号': 'Account',
    '暂停原因': 'Suspension Reason',
    '暂停时间': 'Suspended At',
    '导出您的数据': 'Export Your Data',
    '前往 GPAway 隐私门户，将你的学业数据打包导出以供下载。': 'Visit the GPAway Privacy Portal to download a copy of your synced academic data.',
    '删除您的账号': 'Delete Your Account',
    '前往 GPAway 隐私门户永久删除您的账户和数据。此操作无法撤销。': 'Visit the GPAway Privacy Portal to permanently delete your account and data. This cannot be undone.',
    '如果您的账号因触发风控或人工核查而被暂停，请填写下方申诉说明。系统已自动关联您的账号与暂停记录，无需重新输入账号信息。': 'If your account was paused by automated safeguards or manual review, submit an appeal below. Your account and pause record are linked automatically.',

    // Legal reader (terms.html)
    '用户服务协议': 'Terms of Service',
    'GPAway 用户服务协议': 'GPAway Terms of Service',
    'GPAway 隐私权政策': 'GPAway Privacy Policy',
    '条款目录': 'Contents',
    '政策目录': 'Contents',
    '生效日期': 'Effective Date',
    '更新日期': 'Last Updated',
    '一、隐私门户定位、独立运行机制与适用范围': '1. Purpose, Independence & Scope',
    '1.1 独立解耦架构与全天候可用保障': '1.1 Independent Architecture & Availability',
    '1.2 适用对象与服务边界一览': '1.2 Eligible Accounts & Service Scope',
    '二、可自助办理的隐私事务类型与完整流程': '2. Self-Service Privacy Requests & Workflows'
  };

  // Dynamic regex rules for parameterized strings
  const PATTERNS = [
    [/^剩余\s*(\d+)\s*\/\s*(\d+)$/, '$1/$2 left'],
    [/^(\d+(?:\.\d+)?)\s*学分$/, '$1 cr'],
    [/^(\d+)\s*门课程$/, '$1 courses'],
    [/^(\d+)\s*门$/, '$1 courses'],
    [/^(\d+)-秋季$/, (_, y) => `Year ${Number(y) + 1} Fall`],
    [/^(\d+)-春季$/, (_, y) => `Year ${Number(y) + 1} Spring`],
    [/^(\d+)-夏季$/, (_, y) => `Year ${Number(y) + 1} Summer`],
    [/^(\d+)-冬季$/, (_, y) => `Year ${Number(y) + 1} Winter`],
    [/^大一秋季$/, 'Year 1 Fall'],
    [/^大一春季$/, 'Year 1 Spring'],
    [/^大二秋季$/, 'Year 2 Fall'],
    [/^大二春季$/, 'Year 2 Spring'],
    [/^大三秋季$/, 'Year 3 Fall'],
    [/^大三春季$/, 'Year 3 Spring'],
    [/^大四秋季$/, 'Year 4 Fall'],
    [/^大四春季$/, 'Year 4 Spring'],
    [/^最后更新：(\d{4})年(\d{1,2})月(\d{1,2})日$/, 'Last updated: $1-$2-$3'],
    [/^查看我们的$/, 'Review our '],
    [/^和$/, ' and '],
    [/^，了解GPAway的使用范围。$/, ' to learn about GPAway’s scope of service.'],
    [/^我们的自动化系统检测到您在1个月内频繁更换了专业三次，这违反了我们的$/, 'Our automated safeguard detected three major changes within one month, which violates our '],
    [/^，所以我们已于$/, '. Your account was paused on '],
    [/^暂停了你的账号，您的对话和数据都是安全的。$/, ' Your chats and academic data remain safe.'],
    [/^单科≥([A-F][+-]?)$/, 'Min. grade $1 per course'],
    [/^平均GPA≥([\d.]+)$/i, 'Min. GPA $1']
  ];

  // Official English course names lookup if loaded
  const chinaMap = i18n.CHINA_TITLE_EN || {};
  const placeholderMap = i18n.PLACEHOLDER_EN || {};
  const majorNames = i18n.MAJOR_EN || {};
  const collegeNames = i18n.COLLEGE_EN || {};

  function translateText(raw) {
    if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return raw;
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    const core = raw.trim();
    if (!core) return raw;

    if (EXACT[core]) return lead + EXACT[core] + trail;
    if (chinaMap[core]) return lead + chinaMap[core] + trail;
    if (placeholderMap[core]) return lead + placeholderMap[core] + trail;
    if (collegeNames[core]) return lead + collegeNames[core] + trail;

    // Reverse lookup Chinese major titles if needed
    for (const [re, rep] of PATTERNS) {
      if (re.test(core)) {
        const replaced = typeof rep === 'function' ? core.replace(re, rep) : core.replace(re, rep);
        return lead + replaced + trail;
      }
    }
    return raw;
  }

  function shouldSkip(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') return true;
    if (el.closest('[data-i18n-skip], .intro-calligraphy')) return true;
    return false;
  }

  const visited = new WeakMap();

  function processElement(root) {
    if (!root || !i18n.isEn()) return;
    if (root.nodeType === 3) {
      if (shouldSkip(root)) return;
      const val = root.nodeValue;
      if (visited.get(root) === val) return;
      const next = translateText(val);
      if (next !== val) {
        root.nodeValue = next;
        visited.set(root, next);
      } else {
        visited.set(root, val);
      }
      return;
    }
    if (root.nodeType !== 1 || shouldSkip(root)) return;

    for (const attr of ['placeholder', 'aria-label', 'title']) {
      const av = root.getAttribute?.(attr);
      if (av && /[\u4e00-\u9fff]/.test(av)) {
        const next = translateText(av);
        if (next !== av) root.setAttribute(attr, next);
      }
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) {
        if (shouldSkip(node)) continue;
        const val = node.nodeValue;
        if (visited.get(node) === val) continue;
        const next = translateText(val);
        if (next !== val) {
          node.nodeValue = next;
          visited.set(node, next);
        } else {
          visited.set(node, val);
        }
      } else if (node.nodeType === 1 && !shouldSkip(node)) {
        for (const attr of ['placeholder', 'aria-label', 'title']) {
          const av = node.getAttribute?.(attr);
          if (av && /[\u4e00-\u9fff]/.test(av)) {
            const next = translateText(av);
            if (next !== av) node.setAttribute(attr, next);
          }
        }
      }
    }
  }

  function injectLegalBanner() {
    if (!i18n.isEn()) return;
    const p = location.pathname || '';
    const isLegalOrPrivacy = p.startsWith('/legal') || location.hostname === 'privacy.gpaway.cn' || p.includes('privacy') || p.includes('terms');
    if (!isLegalOrPrivacy || document.querySelector('.gp-en-legal-banner')) return;
    const target = document.querySelector('.terms-article, .policy-article, .portal-doc, main article, main section');
    if (!target) return;
    const banner = document.createElement('div');
    banner.className = 'gp-en-legal-banner';
    banner.setAttribute('data-i18n-skip', 'true');
    banner.textContent = 'English interface preview — Full official legal agreements are maintained in Chinese and govern in the event of any discrepancy.';
    target.prepend(banner);
  }

  function mountSwitchButton() {
    if (document.querySelector('.gp-lang-switch')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gp-lang-switch';
    btn.setAttribute('data-i18n-skip', 'true');
    btn.textContent = i18n.isEn() ? '中文' : 'EN';
    btn.setAttribute('aria-label', i18n.isEn() ? '切换为中文' : 'Switch to English');
    btn.addEventListener('click', () => i18n.toggleLang({ reload: true }));

    const topRight = document.querySelector('.subpage-topbar, .terms-header, .portal-topbar, footer');
    if (topRight && topRight.tagName !== 'FOOTER') {
      topRight.appendChild(btn);
    } else {
      btn.classList.add('gp-lang-switch-fixed');
      document.body.appendChild(btn);
    }
  }

  function boot() {
    mountSwitchButton();
    if (!i18n.isEn()) return;
    document.title = document.title
      .replace('GPAway 隐私门户', 'GPAway Privacy Portal')
      .replace('服务条款', 'Terms of Service')
      .replace('隐私政策', 'Privacy Policy')
      .replace('账号已暂停', 'Account Suspended')
      .replace('账号申诉', 'Account Appeal');
    processElement(document.body);
    injectLegalBanner();

    let pending = new Set();
    let raf = 0;
    const flush = () => {
      raf = 0;
      const batch = [...pending];
      pending.clear();
      for (const node of batch) {
        if (node && node.isConnected) processElement(node);
      }
    };
    const obs = new MutationObserver(mutations => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          pending.add(m.target);
        } else if (m.type === 'childList') {
          for (const n of m.addedNodes) pending.add(n);
        }
      }
      if (!raf && pending.size) raf = requestAnimationFrame(flush);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
