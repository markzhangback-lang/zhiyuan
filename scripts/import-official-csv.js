const fs = require("fs")
const path = require("path")

const requiredColumns = [
  "id",
  "province",
  "name",
  "city",
  "level",
  "ownership",
  "group",
  "major",
  "subjectRequirement",
  "batch",
  "tuition",
  "planCount",
  "rank2023",
  "rank2024",
  "rank2025",
  "score2023",
  "score2024",
  "score2025",
  "tags",
  "dataYear",
  "sourceName",
  "sourceUrl",
  "sourceType",
  "sourceNote"
]

function parseCsv(content) {
  const rows = []
  let row = []
  let value = ""
  let quoted = false

  for (let i = 0; i < content.length; i += 1) {
    const char = content[i]
    const next = content[i + 1]

    if (char === '"' && quoted && next === '"') {
      value += '"'
      i += 1
      continue
    }

    if (char === '"') {
      quoted = !quoted
      continue
    }

    if (char === "," && !quoted) {
      row.push(value)
      value = ""
      continue
    }

    if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1
      row.push(value)
      if (row.some((cell) => cell.trim())) rows.push(row)
      row = []
      value = ""
      continue
    }

    value += char
  }

  if (value || row.length) {
    row.push(value)
    if (row.some((cell) => cell.trim())) rows.push(row)
  }

  return rows
}

function toNumber(value, field, id) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    throw new Error(`${id || "unknown"} 字段 ${field} 不是有效数字`)
  }
  return number
}

function normalizeRecord(record) {
  const id = record.id.trim()
  return {
    id,
    province: record.province.trim(),
    name: record.name.trim(),
    city: record.city.trim(),
    level: record.level.trim(),
    ownership: record.ownership.trim(),
    group: record.group.trim(),
    major: record.major.trim(),
    subjectRequirement: record.subjectRequirement.trim(),
    batch: record.batch.trim(),
    tuition: toNumber(record.tuition, "tuition", id),
    planCount: toNumber(record.planCount, "planCount", id),
    ranks: [
      toNumber(record.rank2023, "rank2023", id),
      toNumber(record.rank2024, "rank2024", id),
      toNumber(record.rank2025, "rank2025", id)
    ],
    scores: [
      toNumber(record.score2023, "score2023", id),
      toNumber(record.score2024, "score2024", id),
      toNumber(record.score2025, "score2025", id)
    ],
    tags: record.tags
      .split("|")
      .map((tag) => tag.trim())
      .filter(Boolean),
    dataYear: toNumber(record.dataYear, "dataYear", id),
    sourceName: record.sourceName.trim(),
    sourceUrl: record.sourceUrl.trim(),
    sourceType: record.sourceType.trim(),
    sourceNote: record.sourceNote.trim()
  }
}

function recordsFromCsv(content) {
  const rows = parseCsv(content)
  if (rows.length < 2) return []

  const headers = rows[0].map((header) => header.trim())
  const missing = requiredColumns.filter((column) => !headers.includes(column))
  if (missing.length) {
    throw new Error(`CSV 缺少字段: ${missing.join(", ")}`)
  }

  return rows.slice(1).map((row) => {
    const record = {}
    headers.forEach((header, index) => {
      record[header] = row[index] || ""
    })
    return normalizeRecord(record)
  })
}

function writeJsModule(outputPath, records) {
  const body = `const colleges = ${JSON.stringify(records, null, 2)}\n\nmodule.exports = {\n  colleges\n}\n`
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, body, "utf8")
}

function main() {
  const [, , inputArg, outputArg] = process.argv
  if (!inputArg || !outputArg) {
    console.error("用法: node scripts/import-official-csv.js <input.csv> <output.js>")
    process.exit(1)
  }

  const inputPath = path.resolve(process.cwd(), inputArg)
  const outputPath = path.resolve(process.cwd(), outputArg)
  const content = fs.readFileSync(inputPath, "utf8").replace(/^\uFEFF/, "")
  const records = recordsFromCsv(content)

  writeJsModule(outputPath, records)
  console.log(`import ok: ${records.length} records -> ${outputPath}`)
}

main()
