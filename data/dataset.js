const sampleData = require("./sampleData")

function getActiveDataset() {
  return {
    colleges: sampleData.colleges,
    provinces: sampleData.provinces,
    subjectOptions: sampleData.subjectOptions,
    interestOptions: sampleData.interestOptions,
    source: sampleData.sampleSource
  }
}

module.exports = {
  ...getActiveDataset(),
  getActiveDataset
}
