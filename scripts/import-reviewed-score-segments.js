const fs = require("fs")
const path = require("path")

const manifest = require("../data/import-manifest.json")

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  const headers = lines.shift().split(",")
  return lines.filter(Boolean).map((line) => {
    const values = line.split(",")
    return headers.reduce((record, header, index) => {
      record[header] = values[index] || ""
      return record
    }, {})
  })
}

function sourceMeta(sourceId) {
  const source = manifest.officialSources.find((item) => item.id === sourceId)
  if (!source) {
    throw new Error(`未找到官方来源: ${sourceId}`)
  }
  return source
}

function loadImageMeta(source) {
  if (!source.targetAssetDir) return []
  const metadataPath = path.resolve(process.cwd(), source.targetAssetDir, "assets.meta.json")
  if (!fs.existsSync(metadataPath)) return []
  return JSON.parse(fs.readFileSync(metadataPath, "utf8"))
}

function main() {
  const inputPath = process.argv[2]
  const outputPath = process.argv[3]
  if (!inputPath || !outputPath) {
    throw new Error("用法: node scripts/import-reviewed-score-segments.js <review.csv> <output.js>")
  }

  const rows = parseCsv(fs.readFileSync(path.resolve(process.cwd(), inputPath), "utf8"))
  const groupedSources = new Map()

  const records = rows.map((row) => {
    const source = sourceMeta(row.source_id)
    if (!groupedSources.has(source.id)) {
      groupedSources.set(source.id, loadImageMeta(source))
    }
    const imageMeta = groupedSources.get(source.id).find((item) => path.basename(item.localPath) === row.source_image) || {}
    const score = Number(row.score)
    return {
      id: `${row.source_id}-${row.subject_group}-${score}`,
      province: source.province,
      year: source.year,
      category: "普通类",
      subjectGroup: row.subject_group,
      score,
      count: Number(row.count),
      cumulative: Number(row.cumulative),
      sourceId: row.source_id,
      sourceName: source.sourceName,
      sourceUrl: source.sourceUrl,
      sourceImage: row.source_image,
      sourceImageUrl: imageMeta.imageUrl || "",
      sourceImageSha256: imageMeta.sha256 || "",
      reviewStatus: row.review_status || "draft",
      reviewNote: row.review_note || ""
    }
  })

  fs.mkdirSync(path.dirname(path.resolve(process.cwd(), outputPath)), { recursive: true })
  fs.writeFileSync(path.resolve(process.cwd(), outputPath), `module.exports = ${JSON.stringify(records, null, 2)}\n`, "utf8")
  console.log(`reviewed score segments imported: ${records.length} records`)
}

main()
