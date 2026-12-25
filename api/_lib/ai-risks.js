'use strict'
const { loadAcademic } = require('./academic-state')

/**
 * Pure deterministic academic risk detector (NO LLM calls, NO consent required for non-AI metrics
 * — caller decides whether to show AI-trigger CTA based on consent status).
 */
// 识别学业风险。
async function detectAcademicRisks(auth) {
  const snap = await loadAcademic(auth, 'GPA 进度 缺口 重修')
  const risks = []
  const us = snap.summaries.find(s => s.system === 'US')
  const cn = snap.summaries.find(s => s.system === 'China')

  if (us && us.gpa !== null && us.minimum !== null && us.gpa < us.minimum) {
    risks.push({
      id: 'gpa_below_min',
      severity: 'high',
      title: `美方 GPA (${us.gpa.toFixed(2)}) 低于专业最低要求 (${us.minimum.toFixed(2)})`,
      actionPrompt: '我应该如何提高 GPA？'
    })
  } else if (us && us.gpa !== null && us.gpa < 3.0) {
    risks.push({
      id: 'gpa_watch',
      severity: 'medium',
      title: `美方当前 GPA 为 ${us.gpa.toFixed(2)}，申研竞争力偏弱`,
      actionPrompt: '我应该如何提高 GPA？'
    })
  }

  const termEntries = Object.entries(snap.academic?.terms || {}).sort(([a], [b]) => a.localeCompare(b))
  if (termEntries.length >= 2) {
    const prev = Number(termEntries[termEntries.length - 2][1])
    const last = Number(termEntries[termEntries.length - 1][1])
    if (Number.isFinite(prev) && Number.isFinite(last) && last < prev - 0.35) {
      risks.push({
        id: 'gpa_drop',
        severity: 'medium',
        title: `近期学期 GPA 从 ${prev.toFixed(2)} 下降至 ${last.toFixed(2)}`,
        actionPrompt: '分析我目前的学业情况。'
      })
    }
  }

  const retakes = (snap.academic?.retake || []).filter(r => r.retry)
  if (retakes.length > 0) {
    risks.push({
      id: 'retake_needed',
      severity: 'high',
      title: `有 ${retakes.length} 门课程需要重修补足要求（${retakes.slice(0, 3).map(r => r.code).join('、')}）`,
      actionPrompt: '检查我距离毕业还有哪些要求。'
    })
  }

  if (us && us.remaining > 0) {
    risks.push({
      id: 'credit_gap',
      severity: 'info',
      title: `按培养计划美方尚缺 ${us.remaining} 学分`,
      actionPrompt: '检查我距离毕业还有哪些要求。'
    })
  }

  return {
    usSummary: us || null,
    cnSummary: cn || null,
    risks: risks.slice(0, 4),
    generatedAt: new Date().toISOString()
  }
}

module.exports = { detectAcademicRisks }