const path = require("path")

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function main() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    throw new Error("用法: node scripts/validate-control-lines.js <generated-js>")
  }

  const records = require(path.resolve(process.cwd(), inputPath))
  assert(Array.isArray(records) && records.length > 0, "control line records must be non-empty")

  const seen = new Set()
  records.forEach((record, index) => {
    assert(record.id && typeof record.id === "string", `第 ${index + 1} 条缺少 id`)
    assert(!seen.has(record.id), `重复 id: ${record.id}`)
    seen.add(record.id)
    assert(record.province && typeof record.province === "string", `${record.id} 缺少 province`)
    assert(Number.isInteger(record.year), `${record.id} year 必须是整数`)
    assert(record.category && typeof record.category === "string", `${record.id} 缺少 category`)
    assert(record.subjectGroup && typeof record.subjectGroup === "string", `${record.id} 缺少 subjectGroup`)
    assert(record.batch && typeof record.batch === "string", `${record.id} 缺少 batch`)
    assert(Number.isInteger(record.controlScore) && record.controlScore > 0 && record.controlScore <= 750, `${record.id} controlScore 不合法`)
    assert(record.sourceType === "official", `${record.id} 必须标记为 official 来源`)
    assert(/^https?:\/\//.test(record.sourceUrl || ""), `${record.id} 缺少官方 sourceUrl`)
  })

  console.log(`control lines ok: ${records.length} records`)
}

main()
