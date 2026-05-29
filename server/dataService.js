const fs = require("fs")
const path = require("path")

const ROOT = path.resolve(__dirname, "..")
const MANIFEST_PATH = path.join(ROOT, "data", "import-manifest.json")

const generatedModules = {
  "sample-2025": path.join(ROOT, "data", "sampleData.js"),
  "zhejiang-2025-admission-lines": path.join(ROOT, "data", "generated", "zhejiang-2025-admission-lines.js"),
  "zhejiang-2024-admission-book": path.join(ROOT, "data", "generated", "zhejiang-2024-admission-book.zhejiang.js"),
  "zhejiang-2024-2025-merged-history": path.join(ROOT, "data", "generated", "zhejiang-2024-2025-merged.js"),
  "zhejiang-2024-2025-enriched": path.join(ROOT, "data", "generated", "zhejiang-2024-2025-enriched.js")
}

const generatedFactTables = {
  "sichuan-2025-control-lines": path.join(ROOT, "data", "generated", "sichuan-2025-control-lines.js"),
  "sichuan-2025-history-score-segments": path.join(ROOT, "data", "generated", "sichuan-2025-history-score-segment-assets.js"),
  "sichuan-2025-physics-score-segments": path.join(ROOT, "data", "generated", "sichuan-2025-physics-score-segment-assets.js"),
  "sichuan-2025-history-score-segments-reviewed-partial": path.join(ROOT, "data", "generated", "sichuan-2025-history-score-segments.reviewed-partial.js"),
  "sichuan-2025-physics-score-segments-reviewed-partial": path.join(ROOT, "data", "generated", "sichuan-2025-physics-score-segments.reviewed-partial.js"),
  "sichuan-2025-undergraduate-b-filing-summary": path.join(ROOT, "data", "generated", "sichuan-2025-undergraduate-b-filing-summary.js"),
  "sichuan-2025-vocational-filing-summary": path.join(ROOT, "data", "generated", "sichuan-2025-vocational-filing-summary.js")
}

function loadManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"))
}

function saveManifest(manifest) {
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
}

function getActiveDatasetId() {
  return loadManifest().activeDataset || "sample-2025"
}

function getDatasetMeta(datasetId) {
  const manifest = loadManifest()
  const datasets = manifest.datasets || []
  const officialSources = manifest.officialSources || []
  return datasets.find((dataset) => dataset.id === datasetId)
    || officialSources.find((source) => source.id === datasetId)
    || null
}

function loadDataModule(datasetId) {
  const resolvedDatasetId = datasetId || getActiveDatasetId()
  const modulePath = generatedModules[resolvedDatasetId]
  if (!modulePath) {
    throw new Error(`Unknown dataset: ${resolvedDatasetId}`)
  }
  if (!fs.existsSync(modulePath)) {
    throw new Error(`Dataset file does not exist: ${modulePath}`)
  }
  delete require.cache[require.resolve(modulePath)]
  const imported = require(modulePath)
  return Array.isArray(imported) ? imported : imported.colleges
}

function loadFactTable(sourceId) {
  const modulePath = generatedFactTables[sourceId]
  if (!modulePath) {
    throw new Error(`Unknown fact table: ${sourceId}`)
  }
  if (!fs.existsSync(modulePath)) {
    throw new Error(`Fact table file does not exist: ${modulePath}`)
  }
  delete require.cache[require.resolve(modulePath)]
  return require(modulePath)
}

function listFactTables() {
  const manifest = loadManifest()
  return (manifest.officialSources || [])
    .filter((source) => source.targetGeneratedPath && generatedFactTables[source.id])
    .map((source) => {
      const modulePath = generatedFactTables[source.id]
      const hasGeneratedData = fs.existsSync(modulePath)
      return {
        id: source.id,
        province: source.province,
        year: source.year,
        sourceName: source.sourceName,
        sourceUrl: source.sourceUrl,
        status: source.status,
        scope: source.scope || "",
        validRecords: source.validRecords || 0,
        hasGeneratedData,
        blockingGaps: source.blockingGaps || []
      }
    })
}

function safeLoadFactTable(sourceId) {
  try {
    return loadFactTable(sourceId)
  } catch (error) {
    return []
  }
}

function readAssetMetadata(source) {
  if (!source || !source.targetAssetDir) return []
  const metadataPath = path.join(ROOT, source.targetAssetDir, "assets.meta.json")
  if (!fs.existsSync(metadataPath)) return []
  return JSON.parse(fs.readFileSync(metadataPath, "utf8"))
}

function scoreRange(records) {
  if (!records.length) {
    return {
      min: null,
      max: null
    }
  }
  const scores = records.map((item) => item.score).filter(Number.isFinite)
  return {
    min: Math.min(...scores),
    max: Math.max(...scores)
  }
}

function buildScoreSegmentReviewStatus(assetSourceId, reviewedSourceId, label) {
  const manifest = loadManifest()
  const assetSource = (manifest.officialSources || []).find((source) => source.id === assetSourceId)
  const reviewedSource = (manifest.officialSources || []).find((source) => source.id === reviewedSourceId)
  const assets = readAssetMetadata(assetSource)
  const reviewedRecords = safeLoadFactTable(reviewedSourceId)
  const reviewedImages = new Set(reviewedRecords.map((record) => record.sourceImage).filter(Boolean))
  const nextAsset = assets.find((asset) => !reviewedImages.has(path.basename(asset.localPath || "")))
  const range = scoreRange(reviewedRecords)

  return {
    id: reviewedSourceId,
    assetSourceId,
    label,
    province: assetSource && assetSource.province,
    year: assetSource && assetSource.year,
    status: reviewedSource ? reviewedSource.status : "missing",
    totalImages: assets.length,
    reviewedImages: reviewedImages.size,
    remainingImages: Math.max(0, assets.length - reviewedImages.size),
    reviewedRecords: reviewedRecords.length,
    scoreRange: range,
    coveragePercent: assets.length ? Math.round((reviewedImages.size / assets.length) * 100) : 0,
    nextImage: nextAsset ? {
      localPath: nextAsset.localPath,
      imageUrl: nextAsset.imageUrl,
      sha256: nextAsset.sha256
    } : null,
    templatePath: assetSource && assetSource.targetAssetDir
      ? path.posix.join(path.posix.dirname(assetSource.targetAssetDir.replace(/\\/g, "/")), `${assetSourceId.includes("history") ? "history" : "physics"}.review.template.csv`)
      : "",
    sourceUrl: assetSource && assetSource.sourceUrl,
    blockingGaps: reviewedSource ? reviewedSource.blockingGaps || [] : []
  }
}

function listScoreSegmentReviewStatus() {
  return {
    items: [
      buildScoreSegmentReviewStatus(
        "sichuan-2025-history-score-segments",
        "sichuan-2025-history-score-segments-reviewed-partial",
        "四川 2025 历史类"
      ),
      buildScoreSegmentReviewStatus(
        "sichuan-2025-physics-score-segments",
        "sichuan-2025-physics-score-segments-reviewed-partial",
        "四川 2025 物理类"
      )
    ]
  }
}

function summarizeRecords(records) {
  const provinces = new Set()
  const schools = new Set()
  const sourceNames = new Set()
  const years = new Set()
  let minRank = Number.POSITIVE_INFINITY
  let maxRank = 0

  records.forEach((record) => {
    if (record.province) provinces.add(record.province)
    if (record.name) schools.add(record.name)
    if (record.sourceName) sourceNames.add(record.sourceName)
    if (record.dataYear) years.add(record.dataYear)
    ;(record.ranks || []).forEach((rank) => {
      if (Number.isFinite(rank) && rank > 0) {
        minRank = Math.min(minRank, rank)
        maxRank = Math.max(maxRank, rank)
      }
    })
  })

  return {
    records: records.length,
    provinces: Array.from(provinces).sort(),
    schools: schools.size,
    sourceNames: Array.from(sourceNames).sort(),
    years: Array.from(years).sort(),
    rankRange: {
      min: Number.isFinite(minRank) ? minRank : null,
      max: maxRank || null
    }
  }
}

function listDatasets() {
  const manifest = loadManifest()
  const official = manifest.officialSources.map((source) => ({
    id: source.id,
    province: source.province,
    year: source.year,
    sourceName: source.sourceName,
    status: source.status,
    validRecords: source.validRecords || 0,
    scope: source.scope || "",
    sourceUrl: source.sourceUrl,
    blockingGaps: source.blockingGaps || [],
    nextActions: inferNextActions(source),
    hasGeneratedData: Boolean(source.targetGeneratedPath && fs.existsSync(path.join(ROOT, source.targetGeneratedPath)))
  }))

  return {
    activeDataset: manifest.activeDataset,
    datasets: manifest.datasets,
    officialSources: official
  }
}

function publishDataset(datasetId) {
  if (!generatedModules[datasetId]) {
    throw new Error(`Unknown dataset: ${datasetId}`)
  }
  const records = loadDataModule(datasetId)
  if (!records.length) {
    throw new Error(`Dataset is empty: ${datasetId}`)
  }
  const manifest = loadManifest()
  const knownDataset = (manifest.datasets || []).some((dataset) => dataset.id === datasetId)
  const knownSource = (manifest.officialSources || []).some((source) => source.id === datasetId && source.targetGeneratedPath)

  if (!knownDataset && !knownSource) {
    throw new Error(`Dataset is not registered for publishing: ${datasetId}`)
  }

  manifest.activeDataset = datasetId
  saveManifest(manifest)

  return {
    activeDataset: datasetId,
    records: records.length,
    publishedAt: new Date().toISOString()
  }
}

function inferNextActions(source) {
  if (source.status === "identified") {
    return ["下载官方原始文件", "抽取为可审阅文本或 CSV", "标准化字段并校验"]
  }
  if (source.status === "normalized") {
    return ["补齐缺失字段", "合并历史年份", "进入候选推荐库"]
  }
  if (source.status === "partially-normalized") {
    return ["扩大解析范围", "复核跳过行", "与其他年份合并"]
  }
  if (source.status === "generated") {
    return ["补院校基础库", "接入 2023 同口径数据", "通过业务验收后发布"]
  }
  return ["复核数据状态"]
}

function getDatasetStats(datasetId) {
  const records = loadDataModule(datasetId)
  return {
    id: datasetId,
    ...summarizeRecords(records)
  }
}

function queryDataset(datasetId, keyword, limit = 20) {
  const records = loadDataModule(datasetId)
  const normalized = String(keyword || "").trim()
  if (!normalized) return []

  return records
    .filter((record) => {
      return [record.name, record.major, record.group, record.schoolCode, record.majorCode].some((value) => {
        return String(value || "").includes(normalized)
      })
    })
    .slice(0, limit)
    .map((record) => ({
      id: record.id,
      name: record.name,
      city: record.city,
      major: record.major,
      subjectRequirement: record.subjectRequirement,
      planCount: record.planCount,
      ranks: record.ranks,
      scores: record.scores,
      sourceName: record.sourceName,
      sourceUrl: record.sourceUrl
    }))
}

module.exports = {
  ROOT,
  getActiveDatasetId,
  getDatasetMeta,
  getDatasetStats,
  listFactTables,
  listDatasets,
  listScoreSegmentReviewStatus,
  loadFactTable,
  loadDataModule,
  publishDataset,
  queryDataset
}
