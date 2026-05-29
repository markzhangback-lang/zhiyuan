const fs = require("fs")
const path = require("path")

const SOURCE = {
  dataYear: 2024,
  sourceName: "浙江省教育考试院",
  sourceUrl: "https://www.zjzs.net/attach/0/a9189771c9514010accbac9b2699af95.pdf",
  sourceType: "official",
  sourceNote: "浙江省普通高校招生投档及专业录取情况（2024年）。本脚本解析普通类平行投档浙江院校段文本，保留选考科目、录取人数、平均分、最低分和位次。"
}

const SUBJECT_TOKENS = new Set(["不限", "物理", "化学", "生物学", "技术", "历史", "思想政治", "地理", "&", "/", "或"])

function slug(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function toInteger(value) {
  const normalized = String(value).replace(/^0+(?=\d)/, "")
  const number = Number(normalized)
  return Number.isInteger(number) ? number : null
}

function cleanText(value) {
  return value
    .replace(/\u3000/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\( /g, "(")
    .replace(/ \)/g, ")")
    .trim()
}

function normalizeSubject(tokens) {
  const text = tokens.join(" ").replace(/\s*&\s*/g, "+").replace(/\s*\/\s*/g, "/").replace(/\s*或\s*/g, "或")
  return text || "待补选科"
}

function parseSchoolLine(line) {
  const match = cleanText(line).match(/^(.+?)\(\s*浙江·(.+?)\)$/)
  if (!match) return null
  return {
    name: match[1].trim(),
    city: match[2].trim()
  }
}

function parseMajorLine(line, context, rowIndex) {
  const cleaned = cleanText(line)
  if (!cleaned) return null

  const tokens = cleaned.split(" ").filter(Boolean)
  if (tokens.length < 7) return null

  const rank = toInteger(tokens[tokens.length - 1])
  const minScore = toInteger(tokens[tokens.length - 2])
  const averageScore = toInteger(tokens[tokens.length - 3])
  const duration = tokens[tokens.length - 4]
  const planCount = toInteger(tokens[tokens.length - 5])

  if (!rank || !minScore || !averageScore || !planCount) return null

  const prefix = tokens.slice(0, -5)
  let subjectStart = prefix.length
  while (subjectStart > 0 && SUBJECT_TOKENS.has(prefix[subjectStart - 1])) {
    subjectStart -= 1
  }

  const major = prefix.slice(0, subjectStart).join(" ").trim()
  const subjectTokens = prefix.slice(subjectStart)

  if (!major || !subjectTokens.length) return null

  return {
    id: `zj-2024-${context.schoolCode}-${rowIndex}-${slug(major).slice(0, 48)}`,
    province: "浙江",
    name: context.schoolName,
    city: context.city,
    level: "待补层次",
    ownership: "待补性质",
    group: major,
    major,
    subjectRequirement: normalizeSubject(subjectTokens),
    batch: "普通类平行投档",
    tuition: 0,
    planCount,
    ranks: [rank],
    scores: [minScore],
    averageScore,
    duration,
    tags: ["官方录取情况", "浙江2024", "待补院校信息"],
    schoolCode: context.schoolCode,
    rowIndex,
    ...SOURCE
  }
}

function parseText(content) {
  const lines = content.split(/\r?\n/)
  const colleges = []
  const diagnostics = {
    schoolCount: 0,
    parsedMajorRows: 0,
    skippedMajorRows: 0
  }

  let inZhejiang = false
  let pendingSchoolCode = null
  let context = null

  lines.forEach((rawLine, index) => {
    const line = cleanText(rawLine)
    if (!line) return

    if (line === "[ 浙江]") {
      inZhejiang = true
      return
    }

    if (inZhejiang && line === "[ 北京]") {
      inZhejiang = false
      return
    }

    if (!inZhejiang) return

    if (/^\d{4}$/.test(line)) {
      pendingSchoolCode = line
      return
    }

    if (pendingSchoolCode) {
      const school = parseSchoolLine(line)
      if (school) {
        context = {
          schoolCode: pendingSchoolCode,
          schoolName: school.name,
          city: school.city
        }
        diagnostics.schoolCount += 1
        pendingSchoolCode = null
        return
      }
    }

    if (!context) return

    const parsed = parseMajorLine(line, context, index + 1)
    if (parsed) {
      colleges.push(parsed)
      diagnostics.parsedMajorRows += 1
    } else if (/^\S+/.test(line) && /\d/.test(line)) {
      diagnostics.skippedMajorRows += 1
    }
  })

  return { colleges, diagnostics }
}

function writeModule(outputPath, colleges) {
  const body = `const colleges = ${JSON.stringify(colleges, null, 2)}\n\nmodule.exports = {\n  colleges\n}\n`
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, body, "utf8")
}

function main() {
  const [, , inputArg, outputArg, diagnosticsArg] = process.argv
  if (!inputArg || !outputArg) {
    console.error("用法: node scripts/normalize-zhejiang-2024-book-text.js <book-text.txt> <output.js> [diagnostics.json]")
    process.exit(1)
  }

  const inputPath = path.resolve(process.cwd(), inputArg)
  const outputPath = path.resolve(process.cwd(), outputArg)
  const content = fs.readFileSync(inputPath, "utf8")
  const { colleges, diagnostics } = parseText(content)
  writeModule(outputPath, colleges)

  if (diagnosticsArg) {
    const diagnosticsPath = path.resolve(process.cwd(), diagnosticsArg)
    fs.mkdirSync(path.dirname(diagnosticsPath), { recursive: true })
    fs.writeFileSync(diagnosticsPath, `${JSON.stringify(diagnostics, null, 2)}\n`, "utf8")
  }

  console.log(`normalize ok: ${colleges.length} records -> ${outputPath}`)
  console.log(JSON.stringify(diagnostics))
}

main()
