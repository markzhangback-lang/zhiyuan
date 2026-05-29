const fs = require("fs")
const https = require("https")
const http = require("http")
const path = require("path")
const crypto = require("crypto")

const manifest = require("../data/import-manifest.json")

function getSource(sourceId) {
  const source = manifest.officialSources.find((item) => item.id === sourceId)
  if (!source) {
    throw new Error(`未找到官方来源: ${sourceId}`)
  }
  if (!source.targetGeneratedPath) {
    throw new Error(`${sourceId} 未配置 targetGeneratedPath`)
  }
  if (!source.targetAssetDir) {
    throw new Error(`${sourceId} 未配置 targetAssetDir`)
  }
  return source
}

function request(url, redirectCount = 0) {
  if (redirectCount > 5) {
    return Promise.reject(new Error(`下载重定向次数过多: ${url}`))
  }

  return new Promise((resolve, reject) => {
    const client = url.startsWith("https:") ? https : http
    const req = client.get(
      url,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 gaokao-volunteer-planner/0.1"
        }
      },
      (res) => {
        const location = res.headers.location
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && location) {
          res.resume()
          resolve(request(new URL(location, url).toString(), redirectCount + 1))
          return
        }

        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume()
          reject(new Error(`下载失败 ${res.statusCode}: ${url}`))
          return
        }

        const chunks = []
        res.on("data", (chunk) => chunks.push(chunk))
        res.on("end", () => resolve(Buffer.concat(chunks)))
      }
    )
    req.on("error", reject)
    req.setTimeout(30000, () => req.destroy(new Error(`下载超时: ${url}`)))
  })
}

function extensionFromUrl(url) {
  const pathname = new URL(url).pathname
  const ext = path.extname(pathname).toLowerCase()
  return ext || ".jpg"
}

async function main() {
  const sourceId = process.argv[2]
  if (!sourceId) {
    throw new Error("用法: node scripts/download-image-assets.js <sourceId>")
  }

  const source = getSource(sourceId)
  const records = require(path.resolve(process.cwd(), source.targetGeneratedPath))
  const outputDir = path.resolve(process.cwd(), source.targetAssetDir)
  fs.mkdirSync(outputDir, { recursive: true })

  const downloaded = []
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]
    const buffer = await request(record.imageUrl)
    const ext = extensionFromUrl(record.imageUrl)
    const fileName = `${String(index + 1).padStart(2, "0")}${ext}`
    const filePath = path.join(outputDir, fileName)
    fs.writeFileSync(filePath, buffer)
    downloaded.push({
      ...record,
      localPath: path.relative(process.cwd(), filePath).replace(/\\/g, "/"),
      byteLength: buffer.length,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex")
    })
  }

  const metadataPath = path.join(outputDir, "assets.meta.json")
  fs.writeFileSync(metadataPath, `${JSON.stringify(downloaded, null, 2)}\n`, "utf8")
  console.log(`download image assets ok: ${sourceId} ${downloaded.length} files`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
