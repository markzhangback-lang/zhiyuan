const path = require("path")

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function main() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    throw new Error("用法: node scripts/validate-filing-summary.js <generated-js>")
  }

  const records = require(path.resolve(process.cwd(), inputPath))
  assert(Array.isArray(records) && records.length > 0, "filing summary records must be non-empty")

  records.forEach((record) => {
    assert(record.id && typeof record.id === "string", "缺少 id")
    assert(record.province && typeof record.province === "string", `${record.id} 缺少 province`)
    assert(Number.isInteger(record.year), `${record.id} year 必须是整数`)
    assert(record.category && typeof record.category === "string", `${record.id} 缺少 category`)
    assert(record.batch && typeof record.batch === "string", `${record.id} 缺少 batch`)
    assert(Number.isInteger(record.totalSchools) && record.totalSchools > 0, `${record.id} totalSchools 不合法`)
    assert(Number.isInteger(record.totalMajorGroups) && record.totalMajorGroups > 0, `${record.id} totalMajorGroups 不合法`)
    assert(Number.isInteger(record.historyMajorGroups) && record.historyMajorGroups > 0, `${record.id} historyMajorGroups 不合法`)
    assert(Number.isInteger(record.physicsMajorGroups) && record.physicsMajorGroups > 0, `${record.id} physicsMajorGroups 不合法`)
    assert(record.historyMajorGroups + record.physicsMajorGroups === record.totalMajorGroups, `${record.id} 历史/物理专业组数之和不等于总数`)
    assert(record.filedArchives == null || (Number.isInteger(record.filedArchives) && record.filedArchives > 0), `${record.id} filedArchives 不合法`)
    assert(record.planSatisfactionRate == null || (record.planSatisfactionRate > 0 && record.planSatisfactionRate <= 100), `${record.id} planSatisfactionRate 不合法`)
    assert(record.sourceType === "official-summary", `${record.id} sourceType 必须是 official-summary`)
    assert(/^https?:\/\//.test(record.sourceUrl || ""), `${record.id} 缺少 sourceUrl`)
  })

  console.log(`filing summary ok: ${records.length} records`)
}

main()
