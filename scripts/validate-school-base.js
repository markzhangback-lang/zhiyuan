const path = require("path")

const { loadSchoolBase, schoolKey } = require("./school-base-utils")

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function main() {
  const input = process.argv[2]
  if (!input) {
    console.error("用法: node scripts/validate-school-base.js <school-base.csv>")
    process.exit(1)
  }

  const records = loadSchoolBase(path.resolve(process.cwd(), input))
  const seen = new Set()
  const diagnostics = {
    records: records.length,
    missingEducationLevel: 0,
    missingOwnership: 0,
    officialRecords: 0,
    derivedRecords: 0
  }

  records.forEach((record, index) => {
    assert(record.schoolName, `第 ${index + 2} 行缺少 schoolName`)
    assert(record.province, `${record.schoolName} 缺少 province`)
    assert(record.city, `${record.schoolName} 缺少 city`)
    assert(record.sourceName, `${record.schoolName} 缺少 sourceName`)
    assert(record.sourceType, `${record.schoolName} 缺少 sourceType`)
    assert(["official", "derived", "sample"].includes(record.sourceType), `${record.schoolName} sourceType 无效`)

    const key = schoolKey(record)
    assert(!seen.has(key), `重复院校: ${key}`)
    seen.add(key)

    if (!record.educationLevel || record.educationLevel === "待补层次") diagnostics.missingEducationLevel += 1
    if (!record.ownership || record.ownership === "待补性质") diagnostics.missingOwnership += 1
    if (record.sourceType === "official") diagnostics.officialRecords += 1
    if (record.sourceType === "derived") diagnostics.derivedRecords += 1
  })

  console.log(JSON.stringify(diagnostics, null, 2))
}

main()
