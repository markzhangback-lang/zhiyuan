const { getDatasetStats, listDatasets, listFactTables } = require("./dataService")
const { listProvinceRules } = require("./provinceRulesService")

function asList(value) {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}

function sourceForProvince(source, province) {
  return source.province === province || source.province === "全国"
}

function datasetForProvince(dataset, province) {
  return asList(dataset.province).includes(province)
}

function summarizeDataset(dataset) {
  let records = 0
  try {
    records = getDatasetStats(dataset.id).records
  } catch (error) {
    records = 0
  }
  return {
    id: dataset.id,
    type: dataset.type || "unknown",
    year: dataset.year,
    records
  }
}

function readinessForProvince(rule, manifest, factTables) {
  const province = rule.province
  const datasets = (manifest.datasets || [])
    .filter((dataset) => datasetForProvince(dataset, province))
    .map(summarizeDataset)
  const formalDatasets = datasets.filter((dataset) => dataset.type !== "sample" && dataset.records > 0)
  const officialSources = (manifest.officialSources || []).filter((source) => sourceForProvince(source, province))
  const provinceFactTables = factTables.filter((table) => table.province === province)

  const controlLines = provinceFactTables.filter((table) => table.id.includes("control-lines") && table.validRecords > 0)
  const scoreSegments = provinceFactTables.filter((table) => table.id.includes("score-segments"))
  const reviewedScoreSegments = scoreSegments.filter((table) => table.status === "reviewed" || table.status === "reviewed-complete")
  const partialScoreSegments = scoreSegments.filter((table) => table.status === "reviewed-partial" || table.status === "image-assets-extracted")
  const filingDetails = officialSources.filter((source) => {
    return source.province === province
      && /admission-lines|admission-book|merged-history|enriched/.test(source.id)
      && Number(source.validRecords || 0) > 0
  })
  const filingSummaries = provinceFactTables.filter((table) => table.status === "summary-normalized")

  const checks = [
    {
      key: "provinceRule",
      label: "省份规则",
      passed: rule.status === "ready",
      status: rule.status,
      detail: rule.status === "ready" ? "规则可用于 MVP 推荐" : "规则仍处于 partial/planned"
    },
    {
      key: "formalDataset",
      label: "正式候选推荐数据集",
      passed: formalDatasets.length > 0,
      status: formalDatasets.length ? "available" : "missing",
      detail: formalDatasets.map((item) => `${item.id}(${item.records})`).join(" / ") || "缺少非样例推荐数据集"
    },
    {
      key: "controlLines",
      label: "录取控制线",
      passed: controlLines.length > 0,
      status: controlLines.length ? "available" : "missing",
      detail: controlLines.map((item) => `${item.id}(${item.validRecords})`).join(" / ") || "尚未结构化控制线"
    },
    {
      key: "scoreSegments",
      label: "一分一段/成绩分段表",
      passed: reviewedScoreSegments.length > 0,
      status: reviewedScoreSegments.length ? "complete" : partialScoreSegments.length ? "partial" : "missing",
      detail: reviewedScoreSegments.length
        ? reviewedScoreSegments.map((item) => `${item.id}(${item.validRecords})`).join(" / ")
        : partialScoreSegments.length
          ? partialScoreSegments.map((item) => `${item.id}(${item.validRecords})`).join(" / ")
          : "尚未完整结构化"
    },
    {
      key: "filingDetails",
      label: "投档/录取明细",
      passed: filingDetails.length > 0,
      status: filingDetails.length ? "available" : filingSummaries.length ? "summary-only" : "missing",
      detail: filingDetails.length
        ? filingDetails.map((item) => `${item.id}(${item.validRecords})`).join(" / ")
        : filingSummaries.length
          ? `仅有概况：${filingSummaries.map((item) => item.id).join(" / ")}`
          : "缺逐院校/专业/专业组投档明细"
    },
    {
      key: "officialSources",
      label: "官方来源登记",
      passed: officialSources.length > 0,
      status: officialSources.length ? "available" : "missing",
      detail: `${officialSources.length} 个官方来源`
    }
  ]

  const recommendationReady = checks.find((item) => item.key === "provinceRule").passed
    && checks.find((item) => item.key === "formalDataset").passed
    && checks.find((item) => item.key === "filingDetails").passed
  const releaseReady = recommendationReady
    && checks.find((item) => item.key === "scoreSegments").passed
    && checks.find((item) => item.key === "controlLines").passed

  return {
    province,
    year: rule.year,
    ruleStatus: rule.status,
    recommendationReady,
    releaseReady,
    status: releaseReady ? "release-ready" : recommendationReady ? "mvp-ready" : "not-ready",
    datasets,
    checks,
    blockers: checks.filter((item) => !item.passed).map((item) => item.label),
    gaps: rule.gaps || []
  }
}

function listProvinceReadiness() {
  const manifest = listDatasets()
  const rules = listProvinceRules().provinces || []
  const factTables = listFactTables()
  return {
    provinces: rules.map((rule) => readinessForProvince(rule, manifest, factTables.factTables || factTables))
  }
}

module.exports = {
  listProvinceReadiness
}
