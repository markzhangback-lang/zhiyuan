const path = require("path")

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function main() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    throw new Error("用法: node scripts/validate-image-assets.js <generated-js>")
  }

  const records = require(path.resolve(process.cwd(), inputPath))
  assert(Array.isArray(records) && records.length > 0, "image assets must be non-empty")

  const seen = new Set()
  records.forEach((record, index) => {
    assert(record.id && typeof record.id === "string", `第 ${index + 1} 条缺少 id`)
    assert(!seen.has(record.id), `重复 id: ${record.id}`)
    seen.add(record.id)
    assert(record.sourceId && typeof record.sourceId === "string", `${record.id} 缺少 sourceId`)
    assert(record.province && typeof record.province === "string", `${record.id} 缺少 province`)
    assert(Number.isInteger(record.year), `${record.id} year 必须是整数`)
    assert(record.sourceName && typeof record.sourceName === "string", `${record.id} 缺少 sourceName`)
    assert(/^https?:\/\//.test(record.sourceUrl || ""), `${record.id} 缺少 sourceUrl`)
    assert(/^https?:\/\//.test(record.imageUrl || ""), `${record.id} 缺少 imageUrl`)
    assert(record.sourceType === "official-image", `${record.id} sourceType 必须是 official-image`)
  })

  console.log(`image assets ok: ${records.length} records`)
}

main()
