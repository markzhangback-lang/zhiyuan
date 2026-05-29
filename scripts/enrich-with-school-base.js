const fs = require("fs")
const path = require("path")

const { createSchoolBaseIndex, loadSchoolBase } = require("./school-base-utils")

function loadColleges(moduleArg) {
  const resolved = path.resolve(process.cwd(), moduleArg)
  const imported = require(resolved)
  return Array.isArray(imported) ? imported : imported.colleges
}

function findSchool(record, index) {
  if (record.schoolCode && index.byCode.has(record.schoolCode)) {
    return index.byCode.get(record.schoolCode)
  }
  return index.byName.get(record.name)
}

function enrich(records, schoolBase) {
  const index = createSchoolBaseIndex(schoolBase)
  const diagnostics = {
    inputRecords: records.length,
    schoolBaseRecords: schoolBase.length,
    enrichedRecords: 0,
    missingSchoolBase: 0,
    missingEducationLevel: 0,
    missingOwnership: 0
  }

  const enriched = records.map((record) => {
    const school = findSchool(record, index)
    if (!school) {
      diagnostics.missingSchoolBase += 1
      return record
    }

    const next = {
      ...record,
      city: school.city || record.city,
      level: school.educationLevel || record.level,
      ownership: school.ownership || record.ownership,
      authority: school.authority || record.authority || "",
      tags: Array.from(new Set([...(record.tags || []), ...(school.tags || [])])),
      schoolBase: {
        sourceName: school.sourceName,
        sourceUrl: school.sourceUrl,
        sourceType: school.sourceType,
        sourceNote: school.sourceNote
      }
    }

    diagnostics.enrichedRecords += 1
    if (!next.level || next.level === "待补层次") diagnostics.missingEducationLevel += 1
    if (!next.ownership || next.ownership === "待补性质") diagnostics.missingOwnership += 1
    return next
  })

  return {
    enriched,
    diagnostics
  }
}

function writeModule(outputPath, colleges) {
  const body = `const colleges = ${JSON.stringify(colleges, null, 2)}\n\nmodule.exports = {\n  colleges\n}\n`
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, body, "utf8")
}

function main() {
  const [, , recordsArg, schoolBaseArg, outputArg, diagnosticsArg] = process.argv
  if (!recordsArg || !schoolBaseArg || !outputArg) {
    console.error("用法: node scripts/enrich-with-school-base.js <records.js> <school-base.csv> <output.js> [diagnostics.json]")
    process.exit(1)
  }

  const records = loadColleges(recordsArg)
  const schoolBase = loadSchoolBase(path.resolve(process.cwd(), schoolBaseArg))
  const { enriched, diagnostics } = enrich(records, schoolBase)
  const outputPath = path.resolve(process.cwd(), outputArg)
  writeModule(outputPath, enriched)

  if (diagnosticsArg) {
    const diagnosticsPath = path.resolve(process.cwd(), diagnosticsArg)
    fs.mkdirSync(path.dirname(diagnosticsPath), { recursive: true })
    fs.writeFileSync(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, "utf8")
  }

  console.log(`enrich ok: ${diagnostics.enrichedRecords}/${diagnostics.inputRecords} records -> ${outputPath}`)
  console.log(JSON.stringify(diagnostics))
}

main()
