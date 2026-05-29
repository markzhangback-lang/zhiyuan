const fs = require("fs")
const path = require("path")

const { loadSchoolBase } = require("./school-base-utils")

function csvEscape(value) {
  const text = String(value == null ? "" : value)
  if (Array.isArray(value)) return csvEscape(value.join("|"))
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function normalizeName(value) {
  return String(value || "")
    .replace(/[（）]/g, (char) => (char === "（" ? "(" : ")"))
    .replace(/\s+/g, "")
    .trim()
}

function mergeBases(derived, official) {
  const officialByName = new Map()
  official.forEach((record) => {
    officialByName.set(normalizeName(record.schoolName), record)
  })

  const diagnostics = {
    derivedRecords: derived.length,
    officialRecords: official.length,
    matched: 0,
    unmatched: 0
  }

  const merged = derived.map((record) => {
    const officialRecord = officialByName.get(normalizeName(record.schoolName))
    if (!officialRecord) {
      diagnostics.unmatched += 1
      return record
    }

    diagnostics.matched += 1
    return {
      ...record,
      // Keep the local招生代码 because it is what admission records use.
      province: officialRecord.province || record.province,
      city: officialRecord.city || record.city,
      educationLevel: officialRecord.educationLevel || record.educationLevel,
      ownership: officialRecord.ownership || record.ownership,
      authority: officialRecord.authority || record.authority,
      tags: Array.from(new Set([...(record.tags || []), ...(officialRecord.tags || [])])),
      sourceName: officialRecord.sourceName,
      sourceUrl: officialRecord.sourceUrl,
      sourceType: officialRecord.sourceType,
      sourceNote: `${officialRecord.sourceNote} 招生代码沿用浙江省教育考试院录取数据中的院校代码。`
    }
  })

  return { merged, diagnostics }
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
  const [, , derivedArg, officialArg, outputArg, diagnosticsArg] = process.argv
  if (!derivedArg || !officialArg || !outputArg) {
    console.error("用法: node scripts/merge-school-base.js <derived.csv> <official.csv> <output.csv> [diagnostics.json]")
    process.exit(1)
  }

  const derived = loadSchoolBase(path.resolve(process.cwd(), derivedArg))
  const official = loadSchoolBase(path.resolve(process.cwd(), officialArg))
  const { merged, diagnostics } = mergeBases(derived, official)
  const outputPath = path.resolve(process.cwd(), outputArg)
  writeCsv(outputPath, merged)

  if (diagnosticsArg) {
    const diagnosticsPath = path.resolve(process.cwd(), diagnosticsArg)
    fs.mkdirSync(path.dirname(diagnosticsPath), { recursive: true })
    fs.writeFileSync(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, "utf8")
  }

  console.log(`merge school base ok: ${diagnostics.matched}/${diagnostics.derivedRecords} matched -> ${outputPath}`)
  console.log(JSON.stringify(diagnostics))
}

main()
