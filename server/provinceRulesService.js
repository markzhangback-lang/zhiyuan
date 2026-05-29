const fs = require("fs")
const path = require("path")

const { ROOT } = require("./dataService")

const RULES_PATH = path.join(ROOT, "data", "province-rules.json")

function loadProvinceRules() {
  return JSON.parse(fs.readFileSync(RULES_PATH, "utf8"))
}

function listProvinceRules() {
  return loadProvinceRules()
}

function getProvinceRule(province) {
  return loadProvinceRules().provinces.find((item) => item.province === province) || null
}

module.exports = {
  getProvinceRule,
  listProvinceRules
}
