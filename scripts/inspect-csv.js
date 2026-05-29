const fs = require("fs")
const path = require("path")

function parseCsvLine(line) {
  const cells = []
  let value = ""
  let quoted = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    const next = line[i + 1]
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
      cells.push(value)
      value = ""
      continue
    }
    value += char
  }

  cells.push(value)
  return cells
}

function main() {
  const input = process.argv[2]
  const limit = Number(process.argv[3] || 12)
  if (!input) {
    console.error("用法: node scripts/inspect-csv.js <input.csv> [rows]")
    process.exit(1)
  }

  const filePath = path.resolve(process.cwd(), input)
  const content = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "")
  const lines = content.split(/\r?\n/).filter((line) => line.trim())

  lines.slice(0, limit).forEach((line, index) => {
    const cells = parseCsvLine(line).map((cell) => cell.trim())
    console.log(`${index + 1}: ${JSON.stringify(cells)}`)
  })
}

main()
