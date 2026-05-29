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

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function main() {
  const templatePath = process.argv[2]
  if (!templatePath) {
    throw new Error("用法: node scripts/validate-score-segment-review-template.js <template.csv>")
  }

  const rows = parseCsv(fs.readFileSync(path.resolve(process.cwd(), templatePath), "utf8"))
  assert(rows.length > 0, "template rows must be non-empty")

  let previousScore = null
  let pendingRows = 0
  let reviewedRows = 0
  rows.forEach((row, index) => {
    const score = Number(row.score)
    assert(Number.isInteger(score) && score >= 150 && score <= 750, `第 ${index + 1} 行 score 不合法`)
    assert(row.source_id, `第 ${index + 1} 行缺少 source_id`)
    assert(row.subject_group, `第 ${index + 1} 行缺少 subject_group`)
    assert(row.source_image, `第 ${index + 1} 行缺少 source_image`)
    assert(["pending", "reviewed"].includes(row.review_status), `第 ${index + 1} 行 review_status 不合法`)
    if (previousScore !== null) {
      assert(score === previousScore - 1, `第 ${index + 1} 行分数不连续`)
    }
    if (row.review_status === "pending") pendingRows += 1
    if (row.review_status === "reviewed") reviewedRows += 1
    previousScore = score
  })

  console.log(`review template ok: ${rows.length} rows, reviewed=${reviewedRows}, pending=${pendingRows}`)
}

main()
