function countBy(items, getter) {
  return items.reduce((acc, item) => {
    const key = getter(item) || "未知"
    acc[key] = (acc[key] || 0) + 1
    return acc
  }, {})
}

function topItems(items, limit) {
  return items.slice(0, limit).map((item) => ({
    id: item.id,
    name: item.name,
    city: item.city,
    level: item.level,
    ownership: item.ownership,
    major: item.major,
    subjectRequirement: item.subjectRequirement,
    risk: item.risk,
    targetRank: item.targetRank,
    rankBand: item.rankBand,
    averageScore: item.averageScore,
    planCount: item.planCount,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    explanation: buildExplanation(item)
  }))
}

function buildExplanation(item) {
  const parts = [
    `${item.name} ${item.major} 当前归为“${item.risk.label}”。`,
    item.risk.reason,
    `参考位次区间 ${item.rankBand}，推荐计算中枢位次 ${item.targetRank}。`
  ]

  if (item.schoolBase && item.schoolBase.sourceType === "official") {
    parts.push(`院校基础信息来自${item.schoolBase.sourceName}。`)
  }

  if (item.tuition === 0) {
    parts.push("学费字段尚未接入官方招生计划或招生章程。")
  }

  return parts.join("")
}

function buildWarnings(recommendations, dataQuality) {
  const warnings = [
    "推荐结果仅供志愿填报参考，不构成录取承诺。",
    "最终志愿填报必须以当年省教育考试院招生计划、投档规则和高校招生章程为准。"
  ]

  if (dataQuality && Array.isArray(dataQuality.warnings)) {
    dataQuality.warnings.forEach((warning) => {
      if (!warnings.includes(warning)) warnings.push(warning)
    })
  }

  if (recommendations.some((item) => item.tuition === 0)) {
    warnings.push("部分专业学费尚未接入，报告暂不提供学费筛选结论。")
  }

  if (recommendations.some((item) => item.level === "待补层次" || item.ownership === "待补性质")) {
    warnings.push("少量校区、医学院或教学点仍需继续核验院校基础信息。")
  }

  return warnings
}

function generateReport({ datasetId, query, recommendations, userId, dataQuality }) {
  const groups = {
    reach: recommendations.filter((item) => item.risk.type === "reach"),
    match: recommendations.filter((item) => item.risk.type === "match"),
    safe: recommendations.filter((item) => item.risk.type === "safe")
  }

  const sources = Array.from(new Set(recommendations.map((item) => item.sourceName).filter(Boolean)))
  const cities = countBy(recommendations, (item) => item.city)
  const levels = countBy(recommendations, (item) => item.level)
  const ownership = countBy(recommendations, (item) => item.ownership)

  return {
    reportId: `report-${Date.now()}`,
    userId: userId || null,
    generatedAt: new Date().toISOString(),
    datasetId,
    dataQuality: dataQuality || null,
    query,
    summary: {
      total: recommendations.length,
      reach: groups.reach.length,
      match: groups.match.length,
      safe: groups.safe.length,
      sources,
      cities,
      levels,
      ownership
    },
    sections: [
      {
        key: "overview",
        title: "总体结论",
        content: `本次基于 ${query.province}、${query.subject}、${query.rank} 位生成 ${recommendations.length} 条候选志愿，包含冲刺 ${groups.reach.length} 条、稳妥 ${groups.match.length} 条、保底 ${groups.safe.length} 条。`
      },
      {
        key: "risk",
        title: "风险分布",
        content: "冲稳保分层按用户位次与历史录取位次中枢的差距计算，优先使用位次而不是单纯分数。"
      },
      {
        key: "data",
        title: "数据来源",
        content: sources.length ? `本报告使用的数据来源包括：${sources.join("、")}。` : "当前报告未识别到数据来源。"
      }
    ],
    recommendations: {
      reach: topItems(groups.reach, 8),
      match: topItems(groups.match, 8),
      safe: topItems(groups.safe, 8)
    },
    warnings: buildWarnings(recommendations, dataQuality),
    payment: {
      productId: "volunteer-report-basic",
      productName: "志愿方案基础报告",
      status: "preview",
      priceCents: 0,
      note: "当前为预览版报告，后续可接微信支付后解锁完整导出与深度解释。"
    }
  }
}

function flattenRecommendations(report) {
  const groups = report.recommendations || {}
  return [
    ...(groups.reach || []).map((item) => ({ ...item, riskLabel: "冲刺" })),
    ...(groups.match || []).map((item) => ({ ...item, riskLabel: "稳妥" })),
    ...(groups.safe || []).map((item) => ({ ...item, riskLabel: "保底" }))
  ]
}

function formatMoney(priceCents) {
  return `${(Number(priceCents || 0) / 100).toFixed(2)} 元`
}

function formatReportText(report, format = "text") {
  const markdown = format === "markdown"
  const title = "志愿方案基础报告"
  const lines = []

  lines.push(markdown ? `# ${title}` : title)
  lines.push("")
  lines.push(`报告编号：${report.reportId}`)
  lines.push(`生成时间：${report.generatedAt}`)
  lines.push(`数据集：${report.datasetId}`)
  if (report.dataQuality) {
    lines.push(`数据状态：${report.dataQuality.status}`)
    if (report.dataQuality.provinceReadiness) {
      const readiness = report.dataQuality.provinceReadiness
      lines.push(`省份就绪度：${readiness.province} ${readiness.status}，推荐${readiness.recommendationReady ? "可用" : "不可用"}，发布${readiness.releaseReady ? "可用" : "未达标"}`)
      if (Array.isArray(readiness.blockers) && readiness.blockers.length) {
        lines.push(`省份缺口：${readiness.blockers.join("；")}`)
      }
    }
    if (report.dataQuality.provinceRule) {
      lines.push(`省份规则：${report.dataQuality.provinceRule.province} ${report.dataQuality.provinceRule.year} ${report.dataQuality.provinceRule.status}`)
    }
    if (Array.isArray(report.dataQuality.controlLines) && report.dataQuality.controlLines.length) {
      lines.push(`控制线参考：${report.dataQuality.controlLines.map((item) => `${item.subjectGroup}${item.batch}${item.controlScore}分`).join("；")}`)
    }
    if (Array.isArray(report.dataQuality.scoreSegments) && report.dataQuality.scoreSegments.length) {
      lines.push(`分段表参考：${report.dataQuality.scoreSegments.map((item) => `${item.subjectGroup}${item.score}分，本分${item.count}人，累计${item.cumulative}人，已复核范围${item.reviewedRange}`).join("；")}`)
    }
  }
  lines.push(`查询条件：${report.query.province} / ${report.query.subject} / ${report.query.rank} 位 / ${report.query.score} 分`)
  lines.push("")

  lines.push(markdown ? "## 摘要" : "摘要")
  lines.push(`候选志愿：${report.summary.total}`)
  lines.push(`冲刺：${report.summary.reach}，稳妥：${report.summary.match}，保底：${report.summary.safe}`)
  if (report.summary.sources && report.summary.sources.length) {
    lines.push(`数据来源：${report.summary.sources.join("、")}`)
  }
  lines.push("")

  lines.push(markdown ? "## 报告结论" : "报告结论")
  report.sections.forEach((section) => {
    lines.push(markdown ? `### ${section.title}` : section.title)
    lines.push(section.content)
    lines.push("")
  })

  lines.push(markdown ? "## 重点推荐" : "重点推荐")
  flattenRecommendations(report).slice(0, 24).forEach((item, index) => {
    lines.push(`${index + 1}. [${item.riskLabel}] ${item.name} - ${item.major}`)
    lines.push(`   ${item.city} / ${item.level} / ${item.ownership}`)
    lines.push(`   ${item.explanation || item.risk.reason}`)
  })
  lines.push("")

  lines.push(markdown ? "## 风险提示" : "风险提示")
  report.warnings.forEach((warning) => {
    lines.push(`- ${warning}`)
  })
  lines.push("")

  lines.push(markdown ? "## 产品状态" : "产品状态")
  lines.push(`${report.payment.productName}：${report.payment.status}，价格 ${formatMoney(report.payment.priceCents)}`)
  lines.push(report.payment.note)

  return lines.join("\n")
}

function buildShareSummary(report) {
  return [
    "志愿方案基础报告",
    `${report.query.province} ${report.query.subject} ${report.query.rank}位`,
    `冲刺${report.summary.reach}条，稳妥${report.summary.match}条，保底${report.summary.safe}条`,
    "推荐结果仅供参考，最终以官方招生计划和投档规则为准。"
  ].join("\n")
}

module.exports = {
  buildShareSummary,
  formatReportText,
  generateReport
}
