const fs = require("fs")
const path = require("path")

const manifest = require("../data/import-manifest.json")

function getSource(sourceId) {
  const source = manifest.officialSources.find((item) => item.id === sourceId)
  if (!source) throw new Error(`未找到官方来源: ${sourceId}`)
  if (!source.targetOriginalPath) throw new Error(`${sourceId} 未配置 targetOriginalPath`)
  return source
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, "")
}

function numberAt(text, pattern, label) {
  const match = text.match(pattern)
  if (!match) throw new Error(`未找到字段: ${label}`)
  return Number(match[1])
}

function optionalNumberAt(text, pattern) {
  const match = text.match(pattern)
  return match ? Number(match[1]) : null
}

function summaryConfig(sourceId) {
  if (sourceId === "sichuan-2025-undergraduate-b-filing-summary") {
    return {
      batch: "本科批次B段",
      totalSchools: /高校共(\d+)所/,
      totalGroups: /(\d+)个院校专业组/,
      historySchools: /历史类招生高校(\d+)所/,
      historyGroups: /历史类招生高校\d+所、(\d+)个专业组/,
      physicsSchools: /物理类招生高校(\d+)所/,
      physicsGroups: /物理类招生高校\d+所、(\d+)个专业组/,
      filedArchivesText: /共向高校投出考生档案([^，。]+)份/,
      planSatisfactionRate: /计划满足率为([0-9.]+)%/
    }
  }

  if (sourceId === "sichuan-2025-vocational-filing-summary") {
    return {
      batch: "高职（专科）批次",
      totalSchools: /共有(\d+)所高职（专科）院校/,
      totalGroups: /(\d+)个院校专业组/,
      historySchools: /历史类招生高校(\d+)所/,
      historyGroups: /历史类招生高校\d+所、(\d+)个专业组/,
      physicsSchools: /物理类招生高校(\d+)所/,
      physicsGroups: /物理类招生高校\d+所、(\d+)个专业组/,
      filedArchivesText: /共向在川招生院校投出考生电子档案([^，。]+)份/,
      planSatisfactionRate: /本批次总计划满足率为([0-9.]+)%/
    }
  }

  throw new Error(`未配置四川投档汇总解析规则: ${sourceId}`)
}

function parseArchiveText(text, pattern) {
  const match = text.match(pattern)
  if (!match) return null
  const raw = match[1]
  if (raw.includes("万")) return Math.round(Number(raw.replace("万", "")) * 10000)
  return Number(raw)
}

function buildRecord(source, text) {
  const config = summaryConfig(source.id)
  return {
    id: source.id,
    province: source.province,
    year: source.year,
    category: "普通类",
    batch: config.batch,
    totalSchools: numberAt(text, config.totalSchools, "totalSchools"),
    totalMajorGroups: numberAt(text, config.totalGroups, "totalMajorGroups"),
    historySchools: numberAt(text, config.historySchools, "historySchools"),
    historyMajorGroups: numberAt(text, config.historyGroups, "historyMajorGroups"),
    physicsSchools: numberAt(text, config.physicsSchools, "physicsSchools"),
    physicsMajorGroups: numberAt(text, config.physicsGroups, "physicsMajorGroups"),
    filedArchives: parseArchiveText(text, config.filedArchivesText),
    planSatisfactionRate: optionalNumberAt(text, config.planSatisfactionRate),
    sourceName: source.sourceName,
    sourceUrl: source.sourceUrl,
    sourceType: "official-summary",
    sourceNote: source.scope || ""
  }
}

function main() {
  const sourceId = process.argv[2]
  const outputPath = process.argv[3]
  if (!sourceId || !outputPath) {
    throw new Error("用法: node scripts/normalize-sichuan-filing-summary.js <sourceId> <output.js>")
  }

  const source = getSource(sourceId)
  const html = fs.readFileSync(path.resolve(process.cwd(), source.targetOriginalPath), "utf8")
  const text = stripHtml(html)
  const record = buildRecord(source, text)
  fs.mkdirSync(path.dirname(path.resolve(process.cwd(), outputPath)), { recursive: true })
  fs.writeFileSync(path.resolve(process.cwd(), outputPath), `module.exports = ${JSON.stringify([record], null, 2)}\n`, "utf8")
  console.log(`sichuan filing summary ok: ${sourceId}`)
}

main()
