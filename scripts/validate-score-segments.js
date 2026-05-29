const path = require("path")

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function main() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    throw new Error("用法: node scripts/validate-score-segments.js <generated-js>")
  }

  const records = require(path.resolve(process.cwd(), inputPath))
  assert(Array.isArray(records) && records.length > 0, "score segment records must be non-empty")

  const seen = new Set()
  let previous = null
  records.forEach((record, index) => {
    assert(record.id && typeof record.id === "string", `第 ${index + 1} 条缺少 id`)
    assert(!seen.has(record.id), `重复 id: ${record.id}`)
    seen.add(record.id)
    assert(record.province && typeof record.province === "string", `${record.id} 缺少 province`)
    assert(Number.isInteger(record.year), `${record.id} year 必须是整数`)
    assert(record.subjectGroup && typeof record.subjectGroup === "string", `${record.id} 缺少 subjectGroup`)
    assert(Number.isInteger(record.score) && record.score >= 0 && record.score <= 750, `${record.id} score 不合法`)
    assert(Number.isInteger(record.count) && record.count >= 0, `${record.id} count 不合法`)
    assert(Number.isInteger(record.cumulative) && record.cumulative >= record.count, `${record.id} cumulative 不合法`)
    assert(record.sourceId && typeof record.sourceId === "string", `${record.id} 缺少 sourceId`)
    assert(/^https?:\/\//.test(record.sourceUrl || ""), `${record.id} 缺少 sourceUrl`)
    assert(record.sourceImageSha256 && /^[a-f0-9]{64}$/.test(record.sourceImageSha256), `${record.id} 缺少图片哈希`)

    if (previous && previous.subjectGroup === record.subjectGroup) {
      assert(record.score === previous.score - 1, `${record.id} 分数必须连续递减`)
      assert(record.cumulative >= previous.cumulative, `${record.id} 累计人数必须递增`)
      assert(record.cumulative - previous.cumulative === record.count, `${record.id} 人数与累计差不一致`)
    }
    previous = record
  })

  console.log(`score segments ok: ${records.length} records`)
}

main()
