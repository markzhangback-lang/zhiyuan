const path = require("path")

function main() {
  const [, , moduleArg, keywordArg, limitArg] = process.argv
  if (!moduleArg || !keywordArg) {
    console.error("用法: node scripts/query-generated-data.js <data-module.js> <keyword> [limit]")
    process.exit(1)
  }

  const limit = Number(limitArg || 20)
  const resolved = path.resolve(process.cwd(), moduleArg)
  const imported = require(resolved)
  const colleges = Array.isArray(imported) ? imported : imported.colleges
  const keyword = keywordArg.trim()

  const rows = colleges
    .filter((item) => {
      return [item.name, item.group, item.major, item.schoolCode, item.majorCode].some((value) => {
        return String(value || "").includes(keyword)
      })
    })
    .slice(0, limit)
    .map((item) => ({
      schoolCode: item.schoolCode,
      majorCode: item.majorCode,
      name: item.name,
      major: item.major,
      planCount: item.planCount,
      score: item.scores[0],
      rank: item.ranks[0],
      source: item.sourceName
    }))

  console.log(JSON.stringify(rows, null, 2))
}

main()
