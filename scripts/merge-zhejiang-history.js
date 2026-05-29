const fs = require("fs")
const path = require("path")

function normalizeMajor(value) {
  return String(value || "")
    .replace(/[（）]/g, (char) => (char === "（" ? "(" : ")"))
    .replace(/[，、,]/g, "")
    .replace(/\s+/g, "")
    .replace(/含/g, "")
    .trim()
}

function loadColleges(moduleArg) {
  const resolved = path.resolve(process.cwd(), moduleArg)
  const imported = require(resolved)
  return Array.isArray(imported) ? imported : imported.colleges
}

function keyOf(item) {
  return `${item.schoolCode || item.name}::${normalizeMajor(item.major)}`
}

function mergeRecords(records2024, records2025) {
  const byKey2024 = new Map()
  records2024.forEach((item) => {
    const key = keyOf(item)
    if (!byKey2024.has(key)) byKey2024.set(key, [])
    byKey2024.get(key).push(item)
  })

  const merged = []
  const unmatched2025 = []
  const ambiguous2025 = []

  records2025.forEach((item2025) => {
    const matches = byKey2024.get(keyOf(item2025)) || []

    if (matches.length === 1) {
      const item2024 = matches[0]
      merged.push({
        ...item2025,
        id: `zj-history-2024-2025-${item2025.schoolCode}-${item2025.majorCode || normalizeMajor(item2025.major).slice(0, 24)}`,
        city: item2024.city || item2025.city,
        subjectRequirement: item2024.subjectRequirement || item2025.subjectRequirement,
        batch: "普通类平行投档",
        ranks: [item2024.ranks[0], item2025.ranks[0]],
        scores: [item2024.scores[0], item2025.scores[0]],
        history: [
          {
            year: 2024,
            planCount: item2024.planCount,
            score: item2024.scores[0],
            rank: item2024.ranks[0],
            averageScore: item2024.averageScore,
            sourceName: item2024.sourceName,
            sourceUrl: item2024.sourceUrl
          },
          {
            year: 2025,
            planCount: item2025.planCount,
            score: item2025.scores[0],
            rank: item2025.ranks[0],
            sourceName: item2025.sourceName,
            sourceUrl: item2025.sourceUrl
          }
        ],
        tags: Array.from(new Set([...(item2025.tags || []), "两年历史", "待补院校基础库"])),
        sourceNote: "由浙江省教育考试院 2024 专业录取情况与 2025 普通类第一段平行投档线按学校代码和专业名称合并。正式推荐前仍需补齐院校基础信息和更多年份数据。"
      })
      return
    }

    if (matches.length > 1) {
      ambiguous2025.push(item2025)
    } else {
      unmatched2025.push(item2025)
    }
  })

  return {
    merged,
    diagnostics: {
      records2024: records2024.length,
      records2025: records2025.length,
      merged: merged.length,
      unmatched2025: unmatched2025.length,
      ambiguous2025: ambiguous2025.length
    }
  }
}

function writeModule(outputPath, colleges) {
  const body = `const colleges = ${JSON.stringify(colleges, null, 2)}\n\nmodule.exports = {\n  colleges\n}\n`
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, body, "utf8")
}

function main() {
  const [, , input2024Arg, input2025Arg, outputArg, diagnosticsArg] = process.argv
  if (!input2024Arg || !input2025Arg || !outputArg) {
    console.error("用法: node scripts/merge-zhejiang-history.js <2024.js> <2025.js> <output.js> [diagnostics.json]")
    process.exit(1)
  }

  const records2024 = loadColleges(input2024Arg)
  const records2025 = loadColleges(input2025Arg)
  const { merged, diagnostics } = mergeRecords(records2024, records2025)
  const outputPath = path.resolve(process.cwd(), outputArg)
  writeModule(outputPath, merged)

  if (diagnosticsArg) {
    const diagnosticsPath = path.resolve(process.cwd(), diagnosticsArg)
    fs.mkdirSync(path.dirname(diagnosticsPath), { recursive: true })
    fs.writeFileSync(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, "utf8")
  }

  console.log(`merge ok: ${merged.length} records -> ${outputPath}`)
  console.log(JSON.stringify(diagnostics))
}

main()
