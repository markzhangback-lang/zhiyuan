const fs = require("fs")
const path = require("path")
const { spawn } = require("child_process")

const { ROOT } = require("./dataService")

const NODE = process.execPath
const RUNTIME_DIR = path.join(ROOT, ".runtime", "tasks")

const taskDefinitions = [
  {
    id: "validate-sample",
    title: "校验当前小程序样例数据",
    description: "运行 validate-data.js，检查当前 active dataset 字段完整性。",
    command: NODE,
    args: ["scripts/validate-data.js"]
  },
  {
    id: "validate-zhejiang-2025",
    title: "校验浙江 2025 官方投档线",
    description: "校验已标准化的浙江 2025 普通类第一段投档线事实表。",
    command: NODE,
    args: ["scripts/validate-data.js", "data/generated/zhejiang-2025-admission-lines.js"]
  },
  {
    id: "validate-zhejiang-2024",
    title: "校验浙江 2024 官方录取情况",
    description: "校验从 2024 官方 PDF 解析出的浙江院校段数据。",
    command: NODE,
    args: ["scripts/validate-data.js", "data/generated/zhejiang-2024-admission-book.zhejiang.js"]
  },
  {
    id: "validate-zhejiang-merged",
    title: "校验浙江 2024-2025 合并数据",
    description: "校验两年历史合并后的候选推荐库。",
    command: NODE,
    args: ["scripts/validate-data.js", "data/generated/zhejiang-2024-2025-merged.js"]
  },
  {
    id: "normalize-zhejiang-2025",
    title: "重新生成浙江 2025 投档线事实表",
    description: "从 UTF-8 CSV 重新生成浙江 2025 官方事实数据模块。",
    command: NODE,
    args: [
      "scripts/normalize-zhejiang-2025-lines.js",
      "data/raw/zhejiang/2025-admission-lines.extracted.utf8.csv",
      "data/generated/zhejiang-2025-admission-lines.js"
    ]
  },
  {
    id: "normalize-zhejiang-2024",
    title: "重新生成浙江 2024 录取情况事实表",
    description: "从 PDF 抽取文本重新解析浙江院校段。",
    command: NODE,
    args: [
      "scripts/normalize-zhejiang-2024-book-text.js",
      "data/raw/zhejiang/2024-admission-book.zhejiang-pages.txt",
      "data/generated/zhejiang-2024-admission-book.zhejiang.js",
      "data/generated/zhejiang-2024-admission-book.diagnostics.json"
    ]
  },
  {
    id: "merge-zhejiang-history",
    title: "重新合并浙江 2024-2025 历史数据",
    description: "按学校代码和专业名重新生成两年历史候选推荐库。",
    command: NODE,
    args: [
      "scripts/merge-zhejiang-history.js",
      "data/generated/zhejiang-2024-admission-book.zhejiang.js",
      "data/generated/zhejiang-2025-admission-lines.js",
      "data/generated/zhejiang-2024-2025-merged.js",
      "data/generated/zhejiang-2024-2025-merged.diagnostics.json"
    ]
  },
  {
    id: "build-zhejiang-school-base",
    title: "生成浙江院校基础库草稿",
    description: "从浙江 2024-2025 合并数据抽取院校名称和所在地。",
    command: NODE,
    args: [
      "scripts/build-school-base-from-records.js",
      "data/generated/zhejiang-2024-2025-merged.js",
      "data/raw/school-base/zhejiang-school-base.derived.csv"
    ]
  },
  {
    id: "normalize-moe-school-list",
    title: "标准化教育部全国高校名单",
    description: "从教育部 2025 全国普通高等学校名单 CSV 生成官方院校基础库。",
    command: NODE,
    args: [
      "scripts/normalize-moe-school-list.js",
      "data/raw/school-base/moe-2025-ordinary-schools.extracted.utf8.csv",
      "data/raw/school-base/moe-2025-ordinary-schools.normalized.csv"
    ]
  },
  {
    id: "merge-zhejiang-school-base-official",
    title: "合并浙江院校基础库与教育部名单",
    description: "用教育部官方名单补齐浙江院校基础库的层次、主管部门和办学性质。",
    command: NODE,
    args: [
      "scripts/merge-school-base.js",
      "data/raw/school-base/zhejiang-school-base.derived.csv",
      "data/raw/school-base/moe-2025-ordinary-schools.normalized.csv",
      "data/raw/school-base/zhejiang-school-base.official-merged.csv",
      "data/raw/school-base/zhejiang-school-base.official-merged.diagnostics.json"
    ]
  },
  {
    id: "validate-zhejiang-school-base",
    title: "校验浙江院校基础库草稿",
    description: "检查院校基础库字段、重复项和待补覆盖率。",
    command: NODE,
    args: ["scripts/validate-school-base.js", "data/raw/school-base/zhejiang-school-base.official-merged.csv"]
  },
  {
    id: "enrich-zhejiang-history",
    title: "富集浙江两年候选推荐库",
    description: "把院校基础库字段合并到浙江 2024-2025 候选推荐库。",
    command: NODE,
    args: [
      "scripts/enrich-with-school-base.js",
      "data/generated/zhejiang-2024-2025-merged.js",
      "data/raw/school-base/zhejiang-school-base.official-merged.csv",
      "data/generated/zhejiang-2024-2025-enriched.js",
      "data/generated/zhejiang-2024-2025-enriched.diagnostics.json"
    ]
  },
  {
    id: "fetch-sichuan-2025-control-lines",
    title: "下载四川 2025 控制线官方网页",
    description: "从四川省教育考试院下载 2025 普通高校招生录取控制分数线网页并保存原始文件。",
    command: NODE,
    args: ["scripts/fetch-official-source.js", "sichuan-2025-control-lines"]
  },
  {
    id: "normalize-sichuan-2025-control-lines",
    title: "生成四川 2025 控制线事实表",
    description: "从四川省教育考试院官方网页解析普通类历史类、物理类控制线。",
    command: NODE,
    args: [
      "scripts/normalize-sichuan-2025-control-lines.js",
      "data/raw/sichuan/2025-control-lines.html",
      "data/generated/sichuan-2025-control-lines.js"
    ]
  },
  {
    id: "validate-sichuan-2025-control-lines",
    title: "校验四川 2025 控制线事实表",
    description: "校验四川控制线记录字段、分数范围和官方来源链接。",
    command: NODE,
    args: [
      "scripts/validate-control-lines.js",
      "data/generated/sichuan-2025-control-lines.js"
    ]
  },
  {
    id: "fetch-sichuan-2025-history-score-segments",
    title: "下载四川 2025 历史类分段表官方网页",
    description: "从四川省教育考试院下载 2025 普通高考历史类成绩分段统计表网页。",
    command: NODE,
    args: ["scripts/fetch-official-source.js", "sichuan-2025-history-score-segments"]
  },
  {
    id: "extract-sichuan-2025-history-score-segment-assets",
    title: "提取四川 2025 历史类分段表图片源",
    description: "从官方网页提取历史类成绩分段统计表图片 URL，作为 OCR/人工复核输入。",
    command: NODE,
    args: ["scripts/extract-official-image-assets.js", "sichuan-2025-history-score-segments"]
  },
  {
    id: "validate-sichuan-2025-history-score-segment-assets",
    title: "校验四川 2025 历史类分段表图片源",
    description: "校验历史类分段表图片源字段和官方链接。",
    command: NODE,
    args: ["scripts/validate-image-assets.js", "data/generated/sichuan-2025-history-score-segment-assets.js"]
  },
  {
    id: "download-sichuan-2025-history-score-segment-images",
    title: "下载四川 2025 历史类分段表图片",
    description: "把四川省教育考试院历史类成绩分段统计表图片保存为本地原始资产并记录哈希。",
    command: NODE,
    args: ["scripts/download-image-assets.js", "sichuan-2025-history-score-segments"]
  },
  {
    id: "validate-sichuan-2025-history-score-segment-images",
    title: "校验四川 2025 历史类分段表本地图片",
    description: "校验历史类分段表本地图片文件、大小和哈希元数据。",
    command: NODE,
    args: ["scripts/validate-downloaded-image-assets.js", "data/raw/sichuan/score-segments/history/assets.meta.json"]
  },
  {
    id: "import-sichuan-2025-history-score-segments-reviewed-partial",
    title: "生成四川 2025 历史类分段表复核样例",
    description: "从人工复核 CSV 生成历史类第 1 张图片的结构化分段事实表。",
    command: NODE,
    args: [
      "scripts/import-reviewed-score-segments.js",
      "data/raw/sichuan/score-segments/history.review.csv",
      "data/generated/sichuan-2025-history-score-segments.reviewed-partial.js"
    ]
  },
  {
    id: "validate-sichuan-2025-history-score-segments-reviewed-partial",
    title: "校验四川 2025 历史类分段表复核样例",
    description: "校验历史类复核样例的分数连续性、人数和累计人数关系。",
    command: NODE,
    args: ["scripts/validate-score-segments.js", "data/generated/sichuan-2025-history-score-segments.reviewed-partial.js"]
  },
  {
    id: "generate-sichuan-2025-history-score-segment-review-template",
    title: "生成四川 2025 历史类分段表复核模板",
    description: "生成历史类完整待复核 CSV，保留已复核行，其余按页序标记 pending。",
    command: NODE,
    args: [
      "scripts/generate-score-segment-review-template.js",
      "sichuan-2025-history-score-segments",
      "历史类",
      "663",
      "data/raw/sichuan/score-segments/history.review.csv",
      "data/raw/sichuan/score-segments/history/assets.meta.json",
      "data/raw/sichuan/score-segments/history.review.template.csv"
    ]
  },
  {
    id: "validate-sichuan-2025-history-score-segment-review-template",
    title: "校验四川 2025 历史类分段表复核模板",
    description: "校验历史类复核模板分数连续性和 reviewed/pending 状态。",
    command: NODE,
    args: [
      "scripts/validate-score-segment-review-template.js",
      "data/raw/sichuan/score-segments/history.review.template.csv"
    ]
  },
  {
    id: "fetch-sichuan-2025-physics-score-segments",
    title: "下载四川 2025 物理类分段表官方网页",
    description: "从四川省教育考试院下载 2025 普通高考物理类成绩分段统计表网页。",
    command: NODE,
    args: ["scripts/fetch-official-source.js", "sichuan-2025-physics-score-segments"]
  },
  {
    id: "extract-sichuan-2025-physics-score-segment-assets",
    title: "提取四川 2025 物理类分段表图片源",
    description: "从官方网页提取物理类成绩分段统计表图片 URL，作为 OCR/人工复核输入。",
    command: NODE,
    args: ["scripts/extract-official-image-assets.js", "sichuan-2025-physics-score-segments"]
  },
  {
    id: "validate-sichuan-2025-physics-score-segment-assets",
    title: "校验四川 2025 物理类分段表图片源",
    description: "校验物理类分段表图片源字段和官方链接。",
    command: NODE,
    args: ["scripts/validate-image-assets.js", "data/generated/sichuan-2025-physics-score-segment-assets.js"]
  },
  {
    id: "download-sichuan-2025-physics-score-segment-images",
    title: "下载四川 2025 物理类分段表图片",
    description: "把四川省教育考试院物理类成绩分段统计表图片保存为本地原始资产并记录哈希。",
    command: NODE,
    args: ["scripts/download-image-assets.js", "sichuan-2025-physics-score-segments"]
  },
  {
    id: "validate-sichuan-2025-physics-score-segment-images",
    title: "校验四川 2025 物理类分段表本地图片",
    description: "校验物理类分段表本地图片文件、大小和哈希元数据。",
    command: NODE,
    args: ["scripts/validate-downloaded-image-assets.js", "data/raw/sichuan/score-segments/physics/assets.meta.json"]
  },
  {
    id: "import-sichuan-2025-physics-score-segments-reviewed-partial",
    title: "生成四川 2025 物理类分段表复核样例",
    description: "从人工复核 CSV 生成物理类第 1 张图片的结构化分段事实表。",
    command: NODE,
    args: [
      "scripts/import-reviewed-score-segments.js",
      "data/raw/sichuan/score-segments/physics.review.csv",
      "data/generated/sichuan-2025-physics-score-segments.reviewed-partial.js"
    ]
  },
  {
    id: "validate-sichuan-2025-physics-score-segments-reviewed-partial",
    title: "校验四川 2025 物理类分段表复核样例",
    description: "校验物理类复核样例的分数连续性、人数和累计人数关系。",
    command: NODE,
    args: ["scripts/validate-score-segments.js", "data/generated/sichuan-2025-physics-score-segments.reviewed-partial.js"]
  },
  {
    id: "generate-sichuan-2025-physics-score-segment-review-template",
    title: "生成四川 2025 物理类分段表复核模板",
    description: "生成物理类完整待复核 CSV，保留已复核行，其余按页序标记 pending。",
    command: NODE,
    args: [
      "scripts/generate-score-segment-review-template.js",
      "sichuan-2025-physics-score-segments",
      "物理类",
      "691",
      "data/raw/sichuan/score-segments/physics.review.csv",
      "data/raw/sichuan/score-segments/physics/assets.meta.json",
      "data/raw/sichuan/score-segments/physics.review.template.csv"
    ]
  },
  {
    id: "validate-sichuan-2025-physics-score-segment-review-template",
    title: "校验四川 2025 物理类分段表复核模板",
    description: "校验物理类复核模板分数连续性和 reviewed/pending 状态。",
    command: NODE,
    args: [
      "scripts/validate-score-segment-review-template.js",
      "data/raw/sichuan/score-segments/physics.review.template.csv"
    ]
  },
  {
    id: "fetch-sichuan-2025-undergraduate-b-filing-summary",
    title: "下载四川 2025 本科批 B 段投档概况",
    description: "从四川省教育考试院下载普通类本科批次 B 段投档概况原文。",
    command: NODE,
    args: ["scripts/fetch-official-source.js", "sichuan-2025-undergraduate-b-filing-summary"]
  },
  {
    id: "normalize-sichuan-2025-undergraduate-b-filing-summary",
    title: "生成四川 2025 本科批 B 段投档汇总事实表",
    description: "解析本科批 B 段官方投档概况中的院校数、专业组数、投档人数和计划满足率。",
    command: NODE,
    args: [
      "scripts/normalize-sichuan-filing-summary.js",
      "sichuan-2025-undergraduate-b-filing-summary",
      "data/generated/sichuan-2025-undergraduate-b-filing-summary.js"
    ]
  },
  {
    id: "validate-sichuan-2025-undergraduate-b-filing-summary",
    title: "校验四川 2025 本科批 B 段投档汇总事实表",
    description: "校验本科批 B 段投档汇总字段和官方来源。",
    command: NODE,
    args: ["scripts/validate-filing-summary.js", "data/generated/sichuan-2025-undergraduate-b-filing-summary.js"]
  },
  {
    id: "fetch-sichuan-2025-vocational-filing-summary",
    title: "下载四川 2025 高职专科批投档概况",
    description: "从四川省教育考试院下载普通类高职（专科）批次投档概况原文。",
    command: NODE,
    args: ["scripts/fetch-official-source.js", "sichuan-2025-vocational-filing-summary"]
  },
  {
    id: "normalize-sichuan-2025-vocational-filing-summary",
    title: "生成四川 2025 高职专科批投档汇总事实表",
    description: "解析高职（专科）批官方投档概况中的院校数和专业组数。",
    command: NODE,
    args: [
      "scripts/normalize-sichuan-filing-summary.js",
      "sichuan-2025-vocational-filing-summary",
      "data/generated/sichuan-2025-vocational-filing-summary.js"
    ]
  },
  {
    id: "validate-sichuan-2025-vocational-filing-summary",
    title: "校验四川 2025 高职专科批投档汇总事实表",
    description: "校验高职（专科）批投档汇总字段和官方来源。",
    command: NODE,
    args: ["scripts/validate-filing-summary.js", "data/generated/sichuan-2025-vocational-filing-summary.js"]
  }
]

const runs = new Map()

function publicTask(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    command: [path.basename(task.command)].concat(task.args).join(" "),
    lastRun: runs.get(task.id) || null
  }
}

function listTasks() {
  return taskDefinitions.map(publicTask)
}

function getTask(taskId) {
  const task = taskDefinitions.find((item) => item.id === taskId)
  if (!task) {
    throw new Error(`Unknown task: ${taskId}`)
  }
  return task
}

function runTask(taskId) {
  const task = getTask(taskId)
  fs.mkdirSync(RUNTIME_DIR, { recursive: true })

  const startedAt = new Date()
  const safeStartedAt = startedAt.toISOString().replace(/[:.]/g, "-")
  const logPath = path.join(RUNTIME_DIR, `${task.id}-${safeStartedAt}.log`)
  const run = {
    taskId: task.id,
    status: "running",
    startedAt: startedAt.toISOString(),
    finishedAt: null,
    exitCode: null,
    logPath: path.relative(ROOT, logPath).replace(/\\/g, "/"),
    stdout: "",
    stderr: ""
  }
  runs.set(task.id, run)

  return new Promise((resolve) => {
    const child = spawn(task.command, task.args, {
      cwd: ROOT,
      windowsHide: true
    })

    child.stdout.on("data", (chunk) => {
      run.stdout += chunk.toString("utf8")
    })

    child.stderr.on("data", (chunk) => {
      run.stderr += chunk.toString("utf8")
    })

    child.on("error", (error) => {
      run.status = "failed"
      run.finishedAt = new Date().toISOString()
      run.stderr += error.message
      fs.writeFileSync(logPath, serializeRun(run), "utf8")
      resolve(run)
    })

    child.on("close", (code) => {
      run.exitCode = code
      run.status = code === 0 ? "succeeded" : "failed"
      run.finishedAt = new Date().toISOString()
      fs.writeFileSync(logPath, serializeRun(run), "utf8")
      resolve(run)
    })
  })
}

function serializeRun(run) {
  return [
    `task=${run.taskId}`,
    `status=${run.status}`,
    `startedAt=${run.startedAt}`,
    `finishedAt=${run.finishedAt}`,
    `exitCode=${run.exitCode}`,
    "",
    "STDOUT",
    run.stdout.trim(),
    "",
    "STDERR",
    run.stderr.trim(),
    ""
  ].join("\n")
}

module.exports = {
  listTasks,
  runTask
}
