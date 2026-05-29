const fs = require("fs")
const path = require("path")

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

function rowKey(row) {
  return `${row.image_page}:${row.score}`
}

function escapeCsv(value) {
  const text = String(value == null ? "" : value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, "\"\"")}"` : text
}

function main() {
  const sourceId = process.argv[2]
  const subjectGroup = process.argv[3]
  const startScore = Number(process.argv[4])
  const reviewCsvPath = process.argv[5]
  const assetMetaPath = process.argv[6]
  const outputPath = process.argv[7]

  if (!sourceId || !subjectGroup || !Number.isFinite(startScore) || !reviewCsvPath || !assetMetaPath || !outputPath) {
    throw new Error("用法: node scripts/generate-score-segment-review-template.js <sourceId> <subjectGroup> <startScore> <review.csv> <assets.meta.json> <output.csv>")
  }

  const reviewedRows = fs.existsSync(reviewCsvPath)
    ? parseCsv(fs.readFileSync(reviewCsvPath, "utf8"))
    : []
  const reviewedByKey = new Map(reviewedRows.map((row) => [rowKey(row), row]))
  const assets = JSON.parse(fs.readFileSync(assetMetaPath, "utf8"))
  const headers = [
    "source_id",
    "subject_group",
    "image_page",
    "score",
    "count",
    "cumulative",
    "source_image",
    "review_status",
    "review_note"
  ]
  const rows = []

  assets.forEach((asset, assetIndex) => {
    const page = assetIndex + 1
    for (let rowIndex = 0; rowIndex < 28; rowIndex += 1) {
      const score = startScore - (assetIndex * 28) - rowIndex
      if (score < 150) return
      const sourceImage = path.basename(asset.localPath)
      const existing = reviewedByKey.get(`${page}:${score}`)
      rows.push(existing || {
        source_id: sourceId,
        subject_group: subjectGroup,
        image_page: String(page),
        score: String(score),
        count: "",
        cumulative: "",
        source_image: sourceImage,
        review_status: "pending",
        review_note: ""
      })
    }
  })

  fs.mkdirSync(path.dirname(path.resolve(process.cwd(), outputPath)), { recursive: true })
  fs.writeFileSync(
    outputPath,
    `${headers.join(",")}\n${rows.map((row) => headers.map((header) => escapeCsv(row[header])).join(",")).join("\n")}\n`,
    "utf8"
  )
  console.log(`review template ok: ${rows.length} rows`)
}

main()
