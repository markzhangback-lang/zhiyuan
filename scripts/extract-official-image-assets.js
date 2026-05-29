const fs = require("fs")
const path = require("path")

const manifest = require("../data/import-manifest.json")

function getSource(sourceId) {
  const source = manifest.officialSources.find((item) => item.id === sourceId)
  if (!source) {
    throw new Error(`未找到官方来源: ${sourceId}`)
  }
  if (!source.targetOriginalPath) {
    throw new Error(`${sourceId} 未配置 targetOriginalPath`)
  }
  if (!source.targetGeneratedPath) {
    throw new Error(`${sourceId} 未配置 targetGeneratedPath`)
  }
  return source
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
}

function normalizeUrl(src, baseUrl) {
  const clean = decodeEntities(src).trim()
  if (!clean) return ""
  return new URL(clean, baseUrl).toString()
}

function extractImages(html, source) {
  const newsMatch = html.match(/<div class="news">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/i)
  const content = newsMatch ? newsMatch[1] : html
  const images = []
  const imagePattern = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi
  let match

  while ((match = imagePattern.exec(content))) {
    const url = normalizeUrl(match[1], source.sourceUrl)
    if (!url || images.some((item) => item.imageUrl === url)) continue
    images.push({
      id: `${source.id}-image-${images.length + 1}`,
      sourceId: source.id,
      province: source.province,
      year: source.year,
      sourceName: source.sourceName,
      sourceUrl: source.sourceUrl,
      imageUrl: url,
      sourceType: "official-image",
      sourceNote: source.scope || ""
    })
  }

  return images
}

function main() {
  const sourceId = process.argv[2]
  if (!sourceId) {
    throw new Error("用法: node scripts/extract-official-image-assets.js <sourceId>")
  }

  const source = getSource(sourceId)
  const inputPath = path.resolve(process.cwd(), source.targetOriginalPath)
  const outputPath = path.resolve(process.cwd(), source.targetGeneratedPath)
  const html = fs.readFileSync(inputPath, "utf8")
  const images = extractImages(html, source)

  if (!images.length) {
    throw new Error(`${sourceId} 未提取到正文图片`)
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, `module.exports = ${JSON.stringify(images, null, 2)}\n`, "utf8")
  console.log(`image assets ok: ${sourceId} ${images.length} images`)
}

main()
