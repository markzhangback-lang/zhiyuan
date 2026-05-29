function average(values) {
  if (!values.length) return 0
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

function volatility(values) {
  const avg = average(values)
  const maxGap = values.reduce((max, value) => Math.max(max, Math.abs(value - avg)), 0)
  return Math.max(800, maxGap)
}

function matchesSubject(required, selected) {
  if (!required || required === "待补选科") return false
  if (required === "不限") return true
  if (selected === required) return true
  return selected.includes(required) || required.includes(selected)
}

function matchesInterest(record, interest) {
  if (!interest || interest === "不限") return true
  const text = [record.group, record.major].concat(record.tags || []).join(" ")
  return text.includes(interest)
}

function classifyRisk(studentRank, targetRank, band) {
  const diff = studentRank - targetRank

  if (diff > band * 1.2) {
    return {
      type: "reach",
      label: "冲",
      score: Math.max(35, 62 - Math.round(diff / 600)),
      reason: "你的位次低于历史录取中枢，适合放在冲刺梯队。"
    }
  }

  if (diff >= -band * 0.8) {
    return {
      type: "match",
      label: "稳",
      score: 72,
      reason: "你的位次接近或略优于历史录取区间，匹配度较高。"
    }
  }

  return {
    type: "safe",
    label: "保",
    score: Math.min(96, 82 + Math.round(Math.abs(diff) / 1400)),
    reason: "你的位次明显优于历史录取中枢，可作为稳妥志愿。"
  }
}

function recommendFromRecords(records, query) {
  const rank = Number(query.rank)
  const minRank = Math.max(1, rank - 90000)
  const maxRank = rank + 90000

  return records
    .filter((record) => record.province === query.province)
    .filter((record) => matchesSubject(record.subjectRequirement, query.subject))
    .filter((record) => matchesInterest(record, query.interest))
    .map((record) => {
      const targetRank = average(record.ranks || [])
      const band = volatility(record.ranks || [])
      const risk = classifyRisk(rank, targetRank, band)
      return {
        ...record,
        targetRank,
        averageScore: average(record.scores || []),
        rankBand: `${Math.min(...record.ranks)}-${Math.max(...record.ranks)}`,
        rankGap: rank - targetRank,
        risk
      }
    })
    .filter((record) => record.targetRank >= minRank && record.targetRank <= maxRank)
    .sort((a, b) => {
      const order = { reach: 0, match: 1, safe: 2 }
      if (order[a.risk.type] !== order[b.risk.type]) {
        return order[a.risk.type] - order[b.risk.type]
      }
      return Math.abs(a.rankGap) - Math.abs(b.rankGap)
    })
}

module.exports = {
  recommendFromRecords
}
