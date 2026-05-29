const fs = require("fs")
const path = require("path")

const { ROOT } = require("./dataService")

const STORAGE_DRIVER = process.env.STORAGE_DRIVER || "file"
const RUNTIME_DIR = process.env.RUNTIME_DIR || path.join(ROOT, ".runtime")

function assertSupportedDriver() {
  if (!["file", "jsonl"].includes(STORAGE_DRIVER)) {
    throw new Error(`Unsupported STORAGE_DRIVER: ${STORAGE_DRIVER}`)
  }
}

function ensureRuntimeDir() {
  assertSupportedDriver()
  if (!fs.existsSync(RUNTIME_DIR)) {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true })
  }
}

function getFileCollectionPath(collectionName) {
  ensureRuntimeDir()
  return path.join(RUNTIME_DIR, collectionName)
}

function getJsonlCollectionPath(collectionName) {
  ensureRuntimeDir()
  return path.join(RUNTIME_DIR, `${collectionName}.jsonl`)
}

function readFileCollection(collectionName) {
  const filePath = getFileCollectionPath(collectionName)
  if (!fs.existsSync(filePath)) {
    return {}
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8"))
}

function writeFileCollection(collectionName, value) {
  const filePath = getFileCollectionPath(collectionName)
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf8")
}

function readJsonlCollection(collectionName) {
  const filePath = getJsonlCollectionPath(collectionName)
  if (!fs.existsSync(filePath)) {
    return {}
  }
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .reduce((collection, line) => {
      const event = JSON.parse(line)
      if (event.op === "delete") {
        delete collection[event.key]
      }
      if (event.op === "set") {
        collection[event.key] = event.value
      }
      return collection
    }, {})
}

function appendJsonlEvent(collectionName, event) {
  const filePath = getJsonlCollectionPath(collectionName)
  fs.appendFileSync(filePath, `${JSON.stringify({
    ...event,
    at: new Date().toISOString()
  })}\n`, "utf8")
}

function readCollection(collectionName) {
  if (STORAGE_DRIVER === "jsonl") {
    return readJsonlCollection(collectionName)
  }
  return readFileCollection(collectionName)
}

function writeCollection(collectionName, value) {
  if (STORAGE_DRIVER === "jsonl") {
    const filePath = getJsonlCollectionPath(collectionName)
    const body = Object.entries(value).map(([key, entity]) => JSON.stringify({
      op: "set",
      key,
      value: entity,
      at: new Date().toISOString()
    })).join("\n")
    fs.writeFileSync(filePath, body ? `${body}\n` : "", "utf8")
    return
  }
  writeFileCollection(collectionName, value)
}

function getEntity(collectionName, key) {
  return readCollection(collectionName)[key] || null
}

function saveEntity(collectionName, key, value) {
  if (STORAGE_DRIVER === "jsonl") {
    appendJsonlEvent(collectionName, {
      op: "set",
      key,
      value
    })
    return value
  }
  const collection = readCollection(collectionName)
  collection[key] = value
  writeCollection(collectionName, collection)
  return value
}

function deleteEntity(collectionName, key) {
  if (STORAGE_DRIVER === "jsonl") {
    appendJsonlEvent(collectionName, {
      op: "delete",
      key
    })
    return true
  }
  const collection = readCollection(collectionName)
  delete collection[key]
  writeCollection(collectionName, collection)
  return true
}

function getStorageInfo() {
  return {
    driver: STORAGE_DRIVER,
    runtimeDir: RUNTIME_DIR
  }
}

module.exports = {
  deleteEntity,
  getEntity,
  getStorageInfo,
  readCollection,
  saveEntity
}
