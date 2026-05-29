const path = require("path")

const dataset = require("../data/dataset")

const requiredStringFields = [
  "id",
  "province",
  "name",
  "city",
  "level",
  "ownership",
  "group",
  "major",
  "subjectRequirement",
  "batch",
  "sourceName",
  "sourceType",
  "sourceNote"
]

const requiredNumberFields = ["tuition", "planCount", "dataYear"]

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function validateCollege(college, index, seenIds, provinces, subjectOptions) {
  requiredStringFields.forEach((field) => {
    assert(typeof college[field] === "string" && college[field].trim(), `第 ${index + 1} 条缺少字段 ${field}`)
  })

  requiredNumberFields.forEach((field) => {
    assert(Number.isFinite(college[field]), `${college.id} 字段 ${field} 必须是数字`)
  })

  assert(!seenIds.has(college.id), `重复 id: ${college.id}`)
  seenIds.add(college.id)

  assert(provinces.includes(college.province), `${college.id} province 不在 provinces 中`)
  const allowedSubjectRequirements = subjectOptions.concat(["待补选科"])
  const officialSubjectPattern = /^(不限|物理|化学|生物学|技术|历史|思想政治|地理)(\s*([/&+]|或)\s*(物理|化学|生物学|技术|历史|思想政治|地理))*$/
  assert(
    allowedSubjectRequirements.includes(college.subjectRequirement) || officialSubjectPattern.test(college.subjectRequirement),
    `${college.id} subjectRequirement 不在允许范围中`
  )
  assert(Array.isArray(college.ranks) && college.ranks.length >= 1, `${college.id} ranks 至少需要 1 年数据`)
  assert(Array.isArray(college.scores) && college.scores.length >= 1, `${college.id} scores 至少需要 1 年数据`)
  assert(Array.isArray(college.tags) && college.tags.length > 0, `${college.id} tags 不能为空`)

  college.ranks.forEach((rank) => {
    assert(Number.isInteger(rank) && rank > 0, `${college.id} rank 必须是正整数`)
  })

  college.scores.forEach((score) => {
    assert(Number.isInteger(score) && score > 0 && score <= 750, `${college.id} score 必须在 1-750`)
  })

  if (college.sourceType !== "sample") {
    assert(/^https?:\/\//.test(college.sourceUrl), `${college.id} 官方数据必须提供 sourceUrl`)
  }
}

function loadRecordsFromArg() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    return {
      colleges: dataset.colleges,
      provinces: dataset.provinces,
      subjectOptions: dataset.subjectOptions
    }
  }

  const resolved = path.resolve(process.cwd(), inputPath)
  const imported = require(resolved)
  const records = Array.isArray(imported) ? imported : imported.colleges

  return {
    colleges: records,
    provinces: dataset.provinces,
    subjectOptions: dataset.subjectOptions
  }
}

function main() {
  const { colleges, provinces, subjectOptions } = loadRecordsFromArg()
  const seenIds = new Set()
  colleges.forEach((college, index) => validateCollege(college, index, seenIds, provinces, subjectOptions))
  console.log(`data ok: ${colleges.length} college records`)
}

main()
