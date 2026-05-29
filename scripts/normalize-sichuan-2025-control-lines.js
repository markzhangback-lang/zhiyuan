const fs = require("fs")
const path = require("path")

const DEFAULT_INPUT = "data/raw/sichuan/2025-control-lines.html"
const DEFAULT_OUTPUT = "data/generated/sichuan-2025-control-lines.js"
const SOURCE_URL = "https://www.sceea.cn/Html/202506/Newsdetail_4332.html"
const SOURCE_NAME = "四川省教育考试院"

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&ldquo;|&rdquo;/g, "\"")
    .replace(/&lsquo;|&rsquo;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, "")
}

function findScore(text, pattern, label) {
  const match = text.match(pattern)
  if (!match) {
    throw new Error(`未找到四川控制线字段: ${label}`)
  }
  return Number(match[1])
}

function buildRecords(text) {
  return [
    {
      id: "sichuan-2025-history-undergraduate",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "历史类",
      batch: "本科批次",
      controlScore: findScore(text, /历史类本科批次：(\d+)分/, "历史类本科批次"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    },
    {
      id: "sichuan-2025-history-vocational",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "历史类",
      batch: "高职（专科）批次",
      controlScore: findScore(text, /历史类本科批次：\d+分；高职（专科）批次：(\d+)分/, "历史类高职（专科）批次"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    },
    {
      id: "sichuan-2025-history-special",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "历史类",
      batch: "特殊类型招生录取控制分数线",
      controlScore: findScore(text, /历史类本科批次：\d+分；高职（专科）批次：\d+分；特殊类型招生录取控制分数线：(\d+)分/, "历史类特殊类型"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    },
    {
      id: "sichuan-2025-physics-undergraduate",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "物理类",
      batch: "本科批次",
      controlScore: findScore(text, /物理类本科批次：(\d+)分/, "物理类本科批次"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    },
    {
      id: "sichuan-2025-physics-vocational",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "物理类",
      batch: "高职（专科）批次",
      controlScore: findScore(text, /物理类本科批次：\d+分；高职（专科）批次：(\d+)分/, "物理类高职（专科）批次"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    },
    {
      id: "sichuan-2025-physics-special",
      province: "四川",
      year: 2025,
      category: "普通类",
      subjectGroup: "物理类",
      batch: "特殊类型招生录取控制分数线",
      controlScore: findScore(text, /物理类本科批次：\d+分；高职（专科）批次：\d+分；特殊类型招生录取控制分数线：(\d+)分/, "物理类特殊类型"),
      sourceName: SOURCE_NAME,
      sourceUrl: SOURCE_URL,
      sourceType: "official",
      sourceNote: "四川省2025年普通高校招生录取控制分数线"
    }
  ]
}

function main() {
  const inputPath = path.resolve(process.cwd(), process.argv[2] || DEFAULT_INPUT)
  const outputPath = path.resolve(process.cwd(), process.argv[3] || DEFAULT_OUTPUT)
  const html = fs.readFileSync(inputPath, "utf8")
  const text = stripHtml(html)
  const records = buildRecords(text)

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `module.exports = ${JSON.stringify(records, null, 2)}\n`, "utf8")
  console.log(`sichuan control lines ok: ${records.length} records`)
}

main()
