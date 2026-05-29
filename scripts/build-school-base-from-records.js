const fs = require("fs")
const path = require("path")

function csvEscape(value) {
  const text = String(value == null ? "" : value)
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function loadRecords(moduleArg) {
  const resolved = path.resolve(process.cwd(), moduleArg)
  const imported = require(resolved)
  return Array.isArray(imported) ? imported : imported.colleges
}

function buildBase(records) {
  const byName = new Map()

  records.forEach((record) => {
    const key = record.name
    if (!key || byName.has(key)) return
    byName.set(key, {
      schoolCode: record.schoolCode || "",
      schoolName: record.name,
      province: record.province || "",
      city: record.city || "",
      educationLevel: "待补层次",
      ownership: "待补性质",
      authority: "",
      tags: "待补院校基础库",
      sourceName: record.sourceName || "",
      sourceUrl: record.sourceUrl || "",
      sourceType: "derived",
      sourceNote: "由官方招生录取文件解析得到院校名称和所在地；办学层次、办学性质、主管部门需继续接入教育部全国普通高等学校名单或高校官方资料。"
    })
  })

  return Array.from(byName.values()).sort((a, b) => a.schoolName.localeCompare(b.schoolName, "zh-Hans-CN"))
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
    console.error("用法: node scripts/build-school-base-from-records.js <records.js> <output.csv>")
    process.exit(1)
  }

  const records = loadRecords(inputArg)
  const schools = buildBase(records)
  const outputPath = path.resolve(process.cwd(), outputArg)
  writeCsv(outputPath, schools)
  console.log(`school base ok: ${schools.length} schools -> ${outputPath}`)
}

main()
