const fs = require("fs")
const http = require("http")
const https = require("https")
const path = require("path")
const crypto = require("crypto")

const manifest = require("../data/import-manifest.json")

function getSource(sourceId) {
  const source = manifest.officialSources.find((item) => item.id === sourceId)
  if (!source) {
    throw new Error(`未找到官方来源: ${sourceId}`)
  }
  if (!source.downloadUrl) {
    throw new Error(`${sourceId} 未配置 downloadUrl`)
  }
  if (!source.targetOriginalPath) {
    throw new Error(`${sourceId} 未配置 targetOriginalPath`)
  }
  return source
}

function request(url, redirectCount = 0) {
  if (redirectCount > 5) {
    return Promise.reject(new Error("下载重定向次数过多"))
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
          const redirected = new URL(location, url).toString()
          resolve(request(redirected, redirectCount + 1))
          return
        }

        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume()
          reject(new Error(`下载失败: HTTP ${res.statusCode}`))
          return
        }

        const chunks = []
        res.on("data", (chunk) => chunks.push(chunk))
        res.on("end", () => resolve(Buffer.concat(chunks)))
      }
    )

    req.on("error", reject)
    req.setTimeout(30000, () => {
      req.destroy(new Error("下载超时"))
    })
  })
}

function writeMetadata(source, filePath, buffer) {
  const metadataPath = `${filePath}.meta.json`
  const metadata = {
    sourceId: source.id,
    province: source.province,
    year: source.year,
    sourceName: source.sourceName,
    sourceUrl: source.sourceUrl,
    downloadUrl: source.downloadUrl,
    fetchedAt: new Date().toISOString(),
    targetOriginalPath: source.targetOriginalPath,
    byteLength: buffer.length,
    sha256: crypto.createHash("sha256").update(buffer).digest("hex")
  }
  fs.writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`, "utf8")
}

async function main() {
  const sourceId = process.argv[2]
  if (!sourceId) {
    console.error("用法: node scripts/fetch-official-source.js <sourceId>")
    process.exit(1)
  }

  const source = getSource(sourceId)
  const outputPath = path.resolve(process.cwd(), source.targetOriginalPath)
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })

  const buffer = await request(source.downloadUrl)
  fs.writeFileSync(outputPath, buffer)
  writeMetadata(source, outputPath, buffer)

  console.log(`fetch ok: ${source.id}`)
  console.log(`file: ${outputPath}`)
  console.log(`bytes: ${buffer.length}`)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
