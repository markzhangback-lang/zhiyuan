const fs = require("fs")
const path = require("path")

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

function csvEscape(value) {
  const text = String(value == null ? "" : value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function normalizeProvince(value) {
  return String(value || "").replace(/[省市自治区壮族回族维吾尔特别行政区]/g, "").trim()
}

function inferOwnership(remark) {
  if (remark.includes("民办")) return "民办"
  if (remark.includes("中外合作办学")) return "中外合作办学"
  if (remark.includes("内地与港澳台地区合作办学")) return "内地与港澳台地区合作办学"
  return "公办"
}

function normalizeRows(content) {
  const rows = parseCsv(content).map((row) => row.map((cell) => cell.trim()))
  const headerIndex = rows.findIndex((row) => row.includes("学校名称") && row.includes("学校标识码"))
  if (headerIndex < 0) throw new Error("未找到教育部高校名单表头")

  const headers = rows[headerIndex]
  const index = Object.fromEntries(headers.map((header, i) => [header, i]))
  const records = []
  let currentProvince = ""

  rows.slice(headerIndex + 1).forEach((row) => {
    const first = row[0] || ""
    const provinceMatch = first.match(/^(.+?)[（(]\d+所[）)]$/)
    if (provinceMatch) {
      currentProvince = normalizeProvince(provinceMatch[1])
      return
    }

    const schoolName = row[index["学校名称"]] || ""
    const schoolId = row[index["学校标识码"]] || ""
    if (!schoolName || !schoolId) return

    const authority = row[index["主管部门"]] || ""
    const city = row[index["所在地"]] || ""
    const educationLevel = row[index["办学层次"]] || ""
    const remark = row[index["备注"]] || ""
    const tags = ["教育部名单"]
    if (remark) tags.push(remark)

    records.push({
      schoolCode: schoolId,
      schoolName,
      province: currentProvince,
      city,
      educationLevel,
      ownership: inferOwnership(remark),
      authority,
      tags: tags.join("|"),
      sourceName: "中华人民共和国教育部",
      sourceUrl: "https://hudong.moe.gov.cn/jyb_xxgk/s5743/s5744/202506/t20250627_1195683.html",
      sourceType: "official",
      sourceNote: "教育部 2025 年全国普通高等学校名单，截至 2025 年 6 月 20 日。"
    })
  })

  return records
}

function writeCsv(outputPath, rows) {
  const headers = [
    "schoolCode",
    "schoolName",
    "province",
    "city",
    "educationLevel",
    "ownership",
    "authority",
    "tags",
    "sourceName",
    "sourceUrl",
    "sourceType",
    "sourceNote"
  ]
  const lines = [headers.join(",")]
  rows.forEach((row) => {
    lines.push(headers.map((header) => csvEscape(row[header])).join(","))
  })
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `${lines.join("\n")}\n`, "utf8")
}

function main() {
  const [, , inputArg, outputArg] = process.argv
  if (!inputArg || !outputArg) {
    console.error("用法: node scripts/normalize-moe-school-list.js <moe.csv> <output.csv>")
    process.exit(1)
  }
  const inputPath = path.resolve(process.cwd(), inputArg)
  const outputPath = path.resolve(process.cwd(), outputArg)
  const content = fs.readFileSync(inputPath, "utf8").replace(/^\uFEFF/, "")
  const records = normalizeRows(content)
  writeCsv(outputPath, records)
  console.log(`moe school list ok: ${records.length} schools -> ${outputPath}`)
}

main()
