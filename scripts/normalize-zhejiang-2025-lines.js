const fs = require("fs")
const path = require("path")

const SOURCE = {
  dataYear: 2025,
  sourceName: "浙江省教育考试院",
  sourceUrl: "https://www.zjzs.net/art/2025/7/21/art_155_11451.html",
  sourceType: "official",
  sourceNote: "浙江省2025年普通高校招生普通类第一段平行投档分数线表。原表不含选考科目、城市、院校层次和学费，正式推荐前需合并招生计划与院校基础库。"
}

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

function slug(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function toInteger(value, field, rowIndex) {
  const normalized = String(value).replace(/[,，\s]/g, "")
  const number = Number(normalized)
  if (!Number.isInteger(number)) {
    throw new Error(`第 ${rowIndex + 1} 行 ${field} 不是整数: ${value}`)
  }
  return number
}

function normalizeRow(row, headers, rowIndex) {
  const record = {}
  headers.forEach((header, index) => {
    record[header] = (row[index] || "").trim()
  })

  const schoolCode = record["学校代号"]
  const schoolName = record["学校名称"]
  const majorCode = record["专业代号"]
  const majorName = record["专业名称"]

  if (!schoolCode || !schoolName || !majorCode || !majorName) {
    throw new Error(`第 ${rowIndex + 1} 行缺少学校或专业字段`)
  }

  const planCount = toInteger(record["计划数"], "计划数", rowIndex)
  const score = toInteger(record["分数线"], "分数线", rowIndex)
  const rank = toInteger(record["位次"], "位次", rowIndex)

  if (score <= 0 || rank <= 0 || planCount <= 0) {
    return null
  }

  return {
    id: `zj-2025-${schoolCode}-${majorCode}-${slug(majorName).slice(0, 32)}`,
    province: "浙江",
    name: schoolName,
    city: "待补城市",
    level: "待补层次",
    ownership: "待补性质",
    group: majorName,
    major: majorName,
    subjectRequirement: "待补选科",
    batch: "普通类第一段",
    tuition: 0,
    planCount,
    ranks: [rank],
    scores: [score],
    tags: ["官方投档线", "待补选科", "待补院校信息"],
    schoolCode,
    majorCode,
    ...SOURCE
  }
}

function normalize(content) {
  const rows = parseCsv(content)
  if (rows.length < 2) return []

  const headers = rows[0].map((cell) => cell.trim())
  const required = ["学校代号", "学校名称", "专业代号", "专业名称", "计划数", "分数线", "位次"]
  const missing = required.filter((field) => !headers.includes(field))
  if (missing.length) {
    throw new Error(`浙江投档线 CSV 缺少字段: ${missing.join(", ")}`)
  }

  const normalized = []
  let skipped = 0

  rows.slice(1).forEach((row, index) => {
    const record = normalizeRow(row, headers, index + 1)
    if (record) {
      normalized.push(record)
    } else {
      skipped += 1
    }
  })

  return { colleges: normalized, skipped }
}

function writeModule(outputPath, colleges) {
  const body = `const colleges = ${JSON.stringify(colleges, null, 2)}\n\nmodule.exports = {\n  colleges\n}\n`
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, body, "utf8")
}

function main() {
  const [, , inputArg, outputArg] = process.argv
  if (!inputArg || !outputArg) {
    console.error("用法: node scripts/normalize-zhejiang-2025-lines.js <extracted.utf8.csv> <output.js>")
    process.exit(1)
  }

  const inputPath = path.resolve(process.cwd(), inputArg)
  const outputPath = path.resolve(process.cwd(), outputArg)
  const content = fs.readFileSync(inputPath, "utf8").replace(/^\uFEFF/, "")
  const { colleges, skipped } = normalize(content)
  writeModule(outputPath, colleges)
  console.log(`normalize ok: ${colleges.length} records -> ${outputPath}`)
  console.log(`skipped invalid rows: ${skipped}`)
}

main()
