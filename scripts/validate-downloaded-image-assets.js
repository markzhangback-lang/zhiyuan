const fs = require("fs")
const path = require("path")

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

function main() {
  const metadataPath = process.argv[2]
  if (!metadataPath) {
    throw new Error("用法: node scripts/validate-downloaded-image-assets.js <assets.meta.json>")
  }

  const resolved = path.resolve(process.cwd(), metadataPath)
  const records = JSON.parse(fs.readFileSync(resolved, "utf8"))
  assert(Array.isArray(records) && records.length > 0, "downloaded image metadata must be non-empty")

  const seenHashes = new Set()
  records.forEach((record, index) => {
    assert(record.id && typeof record.id === "string", `第 ${index + 1} 条缺少 id`)
    assert(/^https?:\/\//.test(record.imageUrl || ""), `${record.id} 缺少 imageUrl`)
    assert(record.localPath && typeof record.localPath === "string", `${record.id} 缺少 localPath`)
    const imagePath = path.resolve(process.cwd(), record.localPath)
    assert(fs.existsSync(imagePath), `${record.id} localPath 不存在: ${record.localPath}`)
    const stat = fs.statSync(imagePath)
    assert(stat.size === record.byteLength, `${record.id} 文件大小与元数据不一致`)
    assert(record.byteLength > 1024, `${record.id} 文件过小，疑似下载失败`)
    assert(/^[a-f0-9]{64}$/.test(record.sha256 || ""), `${record.id} sha256 不合法`)
    assert(!seenHashes.has(record.sha256), `${record.id} 图片哈希重复`)
    seenHashes.add(record.sha256)
  })

  console.log(`downloaded image assets ok: ${records.length} files`)
}

main()
