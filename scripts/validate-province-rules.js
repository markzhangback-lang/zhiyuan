const fs = require("fs")

const filePath = process.argv[2] || "data/province-rules.json"
const data = JSON.parse(fs.readFileSync(filePath, "utf8"))

if (!Array.isArray(data.provinces) || !data.provinces.length) {
  throw new Error("province rules must contain provinces")
}

data.provinces.forEach((rule) => {
  if (!rule.province || !rule.year || !rule.status) {
    throw new Error(`invalid province rule identity: ${JSON.stringify(rule)}`)
  }
  if (!Array.isArray(rule.requiredData) || !rule.requiredData.length) {
    throw new Error(`${rule.province} requiredData is empty`)
  }
  if (rule.status === "ready") {
    if (!rule.ordinaryBatch || !rule.ordinaryBatch.parallelVolunteerMax || !rule.ordinaryBatch.filingRule) {
      throw new Error(`${rule.province} ready rule is missing ordinaryBatch detail`)
    }
    if (!Array.isArray(rule.officialSources) || !rule.officialSources.length) {
      throw new Error(`${rule.province} ready rule is missing official sources`)
    }
  }
  if (rule.status === "partial") {
    if (!rule.ordinaryBatch || !rule.ordinaryBatch.filingRule) {
      throw new Error(`${rule.province} partial rule is missing ordinaryBatch filing rule`)
    }
    if (!Array.isArray(rule.officialSources) || !rule.officialSources.length) {
      throw new Error(`${rule.province} partial rule is missing official sources`)
    }
    if (!Array.isArray(rule.gaps) || !rule.gaps.length) {
      throw new Error(`${rule.province} partial rule must declare gaps`)
    }
  }
})

console.log(`province rules ok: ${data.provinces.length} provinces`)
