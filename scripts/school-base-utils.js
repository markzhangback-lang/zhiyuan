const fs = require("fs")

const schoolBaseHeaders = [
  "schoolCode",
  "schoolName",
  "province",
  "city",
  "educationLevel",
  "ownership",
  "authority",
  "tags",
  "sourceName",
  "sourceUrl",
  "sourceType",
  "sourceNote"
]

function parseCsv(content) {
  const rows = []
  let row = []
  let value = ""
  let quoted = false

  for (let i = 0; i < content.length; i += 1) {
    const char = content[i]
    const next = content[i + 1]

    if (char === '"' && quoted && next === '"') {
      value += '"'
      i += 1
      continue
    }

    if (char === '"') {
      quoted = !quoted
      continue
    }

    if (char === "," && !quoted) {
      row.push(value)
      value = ""
      continue
    }

    if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1
      row.push(value)
      if (row.some((cell) => cell.trim())) rows.push(row)
      row = []
      value = ""
      continue
    }

    value += char
  }

  if (value || row.length) {
    row.push(value)
    if (row.some((cell) => cell.trim())) rows.push(row)
  }

  return rows
}

function loadSchoolBase(filePath) {
  const content = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "")
  const rows = parseCsv(content)
  if (rows.length < 2) return []

  const headers = rows[0].map((header) => header.trim())
  const missing = schoolBaseHeaders.filter((header) => !headers.includes(header))
  if (missing.length) {
    throw new Error(`院校基础库缺少字段: ${missing.join(", ")}`)
  }

  return rows.slice(1).map((row) => {
    const record = {}
    headers.forEach((header, index) => {
      record[header] = (row[index] || "").trim()
    })
    record.tags = record.tags ? record.tags.split("|").map((tag) => tag.trim()).filter(Boolean) : []
    return record
  })
}

function schoolKey(record) {
  return `${record.schoolCode || ""}::${record.schoolName || ""}`
}

function createSchoolBaseIndex(records) {
  const byCode = new Map()
  const byName = new Map()

  records.forEach((record) => {
    if (record.schoolCode) byCode.set(record.schoolCode, record)
    if (record.schoolName) byName.set(record.schoolName, record)
  })

  return {
    byCode,
    byName
  }
}

module.exports = {
  createSchoolBaseIndex,
  loadSchoolBase,
  schoolBaseHeaders,
  schoolKey
}
