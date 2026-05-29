const { recommendFromRecords } = require("./recommendationService")

function compactCollege(item) {
  return {
    id: item.id,
    name: item.name,
    major: item.major,
    city: item.city,
    level: item.level,
    ownership: item.ownership,
    risk: item.risk,
    targetRank: item.targetRank,
    rankBand: item.rankBand,
    averageScore: item.averageScore,
    planCount: item.planCount,
    subjectRequirement: item.subjectRequirement,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl
  }
}

function pickByRisk(recommendations, riskType, limit = 5) {
  return recommendations.filter((item) => item.risk && item.risk.type === riskType).slice(0, limit)
}

function detectIntent(question) {
  if (/保底|兜底|稳一点|安全/.test(question)) return "safe"
  if (/冲|捡漏|搏/.test(question)) return "reach"
  if (/稳|匹配|适合/.test(question)) return "match"
  if (/选科|科目|物理|化学|历史|不限/.test(question)) return "subject"
  if (/来源|官方|数据|依据/.test(question)) return "source"
  if (/学费|费用|收费/.test(question)) return "tuition"
  return "general"
}

function buildAnswer({ intent, query, recommendations, evidence }) {
  if (!evidence.length) {
    return "当前结构化数据不足，无法给出可靠回答。请先生成推荐结果，或补充更明确的院校、专业、风险层级问题。"
  }

  const firstNames = evidence.slice(0, 3).map((item) => `${item.name} ${item.major}`).join("、")
  const prefix = `基于${query.province || "当前省份"}、${query.subject || "当前选科"}、${query.rank || "当前"}位的结构化推荐结果，`

  if (intent === "safe") {
    return `${prefix}更稳的选择应优先看保底层。当前可重点核对：${firstNames}。这些条目的历史位次中枢相对更靠后，但仍需按当年招生计划和投档规则复核。`
  }
  if (intent === "reach") {
    return `${prefix}冲刺层可以作为少量前置志愿参考。当前可关注：${firstNames}。冲刺项录取不确定性更高，不建议挤占稳妥和保底数量。`
  }
  if (intent === "match") {
    return `${prefix}稳妥层通常是方案主体。当前可优先比较：${firstNames}，再结合城市、专业方向和选科限制做取舍。`
  }
  if (intent === "subject") {
    return `${prefix}需要逐条核对选科要求。证据项中已展示各专业的选科要求，若出现“待补选科”或与自身选科不匹配，不能直接纳入正式志愿。`
  }
  if (intent === "source") {
    const sources = Array.from(new Set(evidence.map((item) => item.sourceName).filter(Boolean))).join("、")
    return `${prefix}本次回答只使用已结构化数据。当前证据来源包括：${sources || "推荐记录中未标明来源"}。正式填报前仍要回到省教育考试院和高校招生章程复核。`
  }
  if (intent === "tuition") {
    return `${prefix}当前数据主要覆盖录取位次、专业和来源信息，学费字段尚未形成可靠官方结构化结论。涉及费用的问题暂不做确定判断。`
  }
  return `${prefix}建议先用稳妥层作为主体，少量配置冲刺层，并保留足够保底层。当前可先比较：${firstNames}。`
}

function answerAdvisorQuestion({ datasetId, query, records, recommendations, question }) {
  const normalizedQuestion = String(question || "").trim()
  if (!normalizedQuestion) {
    throw new Error("Question is required")
  }

  const baseRecommendations = Array.isArray(recommendations) && recommendations.length
    ? recommendations
    : recommendFromRecords(records, query).slice(0, 50)
  const intent = detectIntent(normalizedQuestion)
  let evidence = []

  if (intent === "safe") evidence = pickByRisk(baseRecommendations, "safe", 6)
  if (intent === "reach") evidence = pickByRisk(baseRecommendations, "reach", 6)
  if (intent === "match") evidence = pickByRisk(baseRecommendations, "match", 6)
  if (intent === "source" || intent === "subject" || intent === "tuition" || intent === "general") {
    evidence = baseRecommendations.slice(0, 8)
  }

  return {
    datasetId,
    intent,
    question: normalizedQuestion,
    answer: buildAnswer({
      intent,
      query,
      recommendations: baseRecommendations,
      evidence
    }),
    evidence: evidence.map(compactCollege),
    limitations: [
      "回答只基于当前结构化数据和推荐结果，不使用未验证的外部常识。",
      "最终填报必须以当年省教育考试院招生计划、投档规则和高校招生章程为准。",
      "若证据项缺少学费、选科或招生计划字段，顾问不会给出确定结论。"
    ],
    followUps: [
      "这些稳妥项里哪些专业更适合我？",
      "我应该保留几条保底志愿？",
      "这份方案的数据来源是什么？"
    ]
  }
}

module.exports = {
  answerAdvisorQuestion
}
