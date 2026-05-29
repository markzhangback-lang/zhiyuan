const fs = require("fs")
const http = require("http")
const path = require("path")

const { ROOT, getActiveDatasetId, getDatasetMeta, getDatasetStats, listDatasets, listFactTables, listScoreSegmentReviewStatus, loadDataModule, loadFactTable, publishDataset, queryDataset } = require("./dataService")
const { answerAdvisorQuestion } = require("./advisorService")
const { recommendFromRecords } = require("./recommendationService")
const { getProvinceRule, listProvinceRules } = require("./provinceRulesService")
const { listProvinceReadiness } = require("./provinceReadinessService")
const { buildShareSummary, formatReportText, generateReport } = require("./reportService")
const { cancelOrder, createOrderDraft, getOrder, listOrdersByUser, listProducts, markOrderPaid, markRefunded, preparePayment, requestRefund } = require("./orderService")
const { getEntity, getStorageInfo, readCollection, saveEntity } = require("./storageService")
const { listTasks, runTask } = require("./taskService")
const { assertSession, deleteUserData, exportUserData, getVolunteerList, loginWithWechatCode, removeVolunteerItem, replaceVolunteerList, saveVolunteerItem } = require("./userService")
const { getWechatAuthInfo } = require("./wechatAuthService")
const { getWechatPayInfo, handleWechatPayCallback } = require("./wechatPayService")
const { getWechatPayClientInfo } = require("./wechatPayClient")

const PORT = Number(process.env.PORT || 8787)
const ADMIN_ROOT = path.join(ROOT, "admin")

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2)
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*"
  })
  res.end(body)
}

function sendText(res, status, text, contentType = "text/plain; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*"
  })
  res.end(text)
}

function sendNotFound(res, message) {
  sendJson(res, 404, {
    error: message
  })
}

function normalizeProvinceList(value) {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}

function inferSubjectGroup(subject) {
  const text = String(subject || "")
  if (text.includes("历史")) return "历史类"
  if (text.includes("物理")) return "物理类"
  return ""
}

function getControlLineReferences(query) {
  if (query.province !== "四川") return []

  try {
    const subjectGroup = inferSubjectGroup(query.subject)
    return loadFactTable("sichuan-2025-control-lines")
      .filter((item) => !subjectGroup || item.subjectGroup === subjectGroup)
      .map((item) => ({
        province: item.province,
        year: item.year,
        category: item.category,
        subjectGroup: item.subjectGroup,
        batch: item.batch,
        controlScore: item.controlScore,
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl
      }))
  } catch (error) {
    return []
  }
}

function getReviewedScoreSegmentReferences(query) {
  if (query.province !== "四川") return []

  const score = Number(query.score)
  if (!Number.isFinite(score)) return []

  const subjectGroup = inferSubjectGroup(query.subject)
  const tableId = subjectGroup === "历史类"
    ? "sichuan-2025-history-score-segments-reviewed-partial"
    : subjectGroup === "物理类"
      ? "sichuan-2025-physics-score-segments-reviewed-partial"
      : ""

  if (!tableId) return []

  try {
    const records = loadFactTable(tableId)
    const scores = records.map((item) => item.score)
    const minScore = Math.min(...scores)
    const maxScore = Math.max(...scores)
    return records
      .filter((item) => item.score === score)
      .map((item) => ({
        province: item.province,
        year: item.year,
        category: item.category,
        subjectGroup: item.subjectGroup,
        score: item.score,
        count: item.count,
        cumulative: item.cumulative,
        reviewedRange: `${minScore}-${maxScore}`,
        coverageStatus: "reviewed-partial",
        sourceName: item.sourceName,
        sourceUrl: item.sourceUrl,
        sourceImage: item.sourceImage,
        sourceImageUrl: item.sourceImageUrl
      }))
  } catch (error) {
    return []
  }
}

function getProvinceReadinessReference(province) {
  if (!province) return null
  return listProvinceReadiness().provinces.find((item) => item.province === province) || null
}

function buildRecommendationDataQuality(query, datasetId) {
  const dataset = getDatasetMeta(datasetId)
  const rule = query.province ? getProvinceRule(query.province) : null
  const datasetProvinces = normalizeProvinceList(dataset && dataset.province)
  const controlLines = getControlLineReferences(query)
  const scoreSegments = getReviewedScoreSegmentReferences(query)
  const provinceReadiness = getProvinceReadinessReference(query.province)
  const warnings = []

  if (!rule) {
    warnings.push("该省份尚未建立正式志愿规则档案，结果只能用于功能验证。")
  } else if (rule.status !== "ready") {
    warnings.push(`${rule.province} 当前规则状态为 ${rule.status}，尚未达到正式推荐可用状态。`)
  }

  if (!dataset) {
    warnings.push(`数据集 ${datasetId} 未登记元信息，无法确认数据来源完整性。`)
  } else {
    if (dataset.type === "sample") {
      warnings.push("当前使用样例数据集，不可作为正式填报依据。")
    }
    if (query.province && datasetProvinces.length && !datasetProvinces.includes(query.province) && !datasetProvinces.includes("全国")) {
      warnings.push(`当前数据集覆盖 ${datasetProvinces.join("、")}，不覆盖 ${query.province}。`)
    }
    if (rule && Array.isArray(rule.implementedDatasets) && !rule.implementedDatasets.includes(datasetId)) {
      warnings.push(`数据集 ${datasetId} 尚未列入 ${rule.province} 已接入正式数据集。`)
    }
  }

  if (query.province === "四川") {
    warnings.push("四川一分一段表当前仅完成首张图片的 reviewed-partial 复核，分数不在已复核范围时不会返回位次参考。")
  }

  if (provinceReadiness && !provinceReadiness.recommendationReady) {
    warnings.push(`${provinceReadiness.province} \u5c1a\u672a\u8fbe\u5230\u6b63\u5f0f\u63a8\u8350\u6570\u636e\u95e8\u69db\uff0c\u5f53\u524d\u7ed3\u679c\u53ea\u80fd\u7528\u4e8e\u6d41\u7a0b\u9a8c\u8bc1\u3002`)
  }

  return {
    status: warnings.length ? "limited" : "ready",
    warnings,
    controlLines,
    scoreSegments,
    provinceReadiness,
    dataset: dataset ? {
      id: dataset.id,
      type: dataset.type || dataset.status || "unknown",
      province: dataset.province || [],
      year: dataset.year,
      note: dataset.note || dataset.scope || ""
    } : {
      id: datasetId,
      type: "unknown",
      province: [],
      year: null,
      note: ""
    },
    provinceRule: rule ? {
      province: rule.province,
      year: rule.year,
      status: rule.status,
      examModel: rule.examModel,
      volunteerUnit: rule.ordinaryBatch && rule.ordinaryBatch.volunteerUnit,
      parallelVolunteerMax: rule.ordinaryBatch && rule.ordinaryBatch.parallelVolunteerMax,
      gaps: rule.gaps || []
    } : null
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on("data", (chunk) => chunks.push(chunk))
    req.on("end", () => {
      if (!chunks.length) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")))
      } catch (error) {
        reject(new Error("Invalid JSON body"))
      }
    })
    req.on("error", reject)
  })
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on("data", (chunk) => chunks.push(chunk))
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

function getSessionToken(req) {
  const auth = req.headers.authorization || ""
  if (auth.startsWith("Bearer ")) {
    return auth.slice("Bearer ".length).trim()
  }
  return req.headers["x-session-token"] || ""
}

function getOptionalSession(req, explicitUserId) {
  if (!explicitUserId) {
    return null
  }
  const token = getSessionToken(req)
  return assertSession(explicitUserId, token)
}

function serveAdmin(req, res, pathname) {
  const filePath = pathname === "/" || pathname === "/admin" ? path.join(ADMIN_ROOT, "index.html") : path.join(ROOT, pathname)
  if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendText(res, 404, "Not found")
    return
  }

  const ext = path.extname(filePath)
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8"
  }
  sendText(res, 200, fs.readFileSync(filePath), contentTypes[ext] || "application/octet-stream")
}

async function handleApi(req, res, url) {
  if (req.method === "OPTIONS") {
    sendText(res, 204, "")
    return
  }

  if (url.pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      service: "gaokao-volunteer-admin",
      storage: getStorageInfo(),
      wechatAuth: getWechatAuthInfo(),
      wechatPay: {
        ...getWechatPayInfo(),
        ...getWechatPayClientInfo()
      },
      time: new Date().toISOString()
    })
    return
  }

  if (url.pathname === "/api/import-manifest") {
    sendJson(res, 200, listDatasets())
    return
  }

  if (url.pathname === "/api/province-rules") {
    sendJson(res, 200, listProvinceRules())
    return
  }

  if (url.pathname === "/api/province-readiness") {
    sendJson(res, 200, listProvinceReadiness())
    return
  }

  if (url.pathname === "/api/fact-tables") {
    sendJson(res, 200, {
      factTables: listFactTables()
    })
    return
  }

  if (url.pathname === "/api/score-segment-review-status") {
    sendJson(res, 200, listScoreSegmentReviewStatus())
    return
  }

  const factTableMatch = url.pathname.match(/^\/api\/fact-tables\/([^/]+)$/)
  if (factTableMatch) {
    const sourceId = decodeURIComponent(factTableMatch[1])
    const records = loadFactTable(sourceId)
    sendJson(res, 200, {
      id: sourceId,
      count: records.length,
      records
    })
    return
  }

  const provinceRuleMatch = url.pathname.match(/^\/api\/province-rules\/([^/]+)$/)
  if (provinceRuleMatch) {
    const rule = getProvinceRule(decodeURIComponent(provinceRuleMatch[1]))
    if (!rule) {
      sendNotFound(res, "Province rule not found")
      return
    }
    sendJson(res, 200, rule)
    return
  }

  if (url.pathname === "/api/active-dataset") {
    sendJson(res, 200, {
      activeDataset: getActiveDatasetId()
    })
    return
  }

  const publishMatch = url.pathname.match(/^\/api\/datasets\/([^/]+)\/publish$/)
  if (publishMatch && req.method === "POST") {
    sendJson(res, 200, publishDataset(decodeURIComponent(publishMatch[1])))
    return
  }

  if (url.pathname === "/api/tasks") {
    sendJson(res, 200, {
      tasks: listTasks()
    })
    return
  }

  if (url.pathname === "/api/products") {
    sendJson(res, 200, {
      products: listProducts()
    })
    return
  }

  if (url.pathname === "/api/auth/wechat-login" && req.method === "POST") {
    const body = await readBody(req)
    sendJson(res, 200, await loginWithWechatCode(body))
    return
  }

  const volunteersMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/volunteers$/)
  if (volunteersMatch) {
    const userId = decodeURIComponent(volunteersMatch[1])
    assertSession(userId, getSessionToken(req))

    if (req.method === "GET") {
      sendJson(res, 200, getVolunteerList(userId))
      return
    }

    const body = await readBody(req)
    if (req.method === "POST") {
      sendJson(res, 200, saveVolunteerItem(userId, body.item || body))
      return
    }
    if (req.method === "PUT") {
      sendJson(res, 200, replaceVolunteerList(userId, body.items))
      return
    }
  }

  const userExportMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/export$/)
  if (userExportMatch && req.method === "GET") {
    const userId = decodeURIComponent(userExportMatch[1])
    assertSession(userId, getSessionToken(req))
    sendJson(res, 200, exportUserData(userId))
    return
  }

  const userDeleteMatch = url.pathname.match(/^\/api\/users\/([^/]+)$/)
  if (userDeleteMatch && req.method === "DELETE") {
    const userId = decodeURIComponent(userDeleteMatch[1])
    assertSession(userId, getSessionToken(req))
    sendJson(res, 200, deleteUserData(userId))
    return
  }

  const userReportsMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/reports$/)
  if (userReportsMatch && req.method === "GET") {
    const userId = decodeURIComponent(userReportsMatch[1])
    assertSession(userId, getSessionToken(req))
    const reports = Object.values(readCollection("reports.json"))
      .filter((report) => report.userId === userId)
      .map((report) => ({
        reportId: report.reportId,
        generatedAt: report.generatedAt,
        datasetId: report.datasetId,
        query: report.query,
        summary: report.summary,
        payment: report.payment
      }))
    sendJson(res, 200, {
      userId,
      reports
    })
    return
  }

  const userOrdersMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/orders$/)
  if (userOrdersMatch && req.method === "GET") {
    const userId = decodeURIComponent(userOrdersMatch[1])
    assertSession(userId, getSessionToken(req))
    sendJson(res, 200, {
      userId,
      orders: listOrdersByUser(userId)
    })
    return
  }

  const volunteerItemMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/volunteers\/([^/]+)$/)
  if (volunteerItemMatch && req.method === "DELETE") {
    const userId = decodeURIComponent(volunteerItemMatch[1])
    const itemId = decodeURIComponent(volunteerItemMatch[2])
    assertSession(userId, getSessionToken(req))
    sendJson(res, 200, removeVolunteerItem(userId, itemId))
    return
  }

  const taskRunMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)\/run$/)
  if (taskRunMatch && req.method === "POST") {
    const result = await runTask(decodeURIComponent(taskRunMatch[1]))
    sendJson(res, result.status === "succeeded" ? 200 : 500, result)
    return
  }

  const statsMatch = url.pathname.match(/^\/api\/datasets\/([^/]+)\/stats$/)
  if (statsMatch) {
    sendJson(res, 200, getDatasetStats(decodeURIComponent(statsMatch[1])))
    return
  }

  const queryMatch = url.pathname.match(/^\/api\/datasets\/([^/]+)\/query$/)
  if (queryMatch) {
    const datasetId = decodeURIComponent(queryMatch[1])
    const keyword = url.searchParams.get("keyword") || ""
    const limit = Number(url.searchParams.get("limit") || 20)
    sendJson(res, 200, {
      datasetId,
      keyword,
      results: queryDataset(datasetId, keyword, limit)
    })
    return
  }

  if (url.pathname === "/api/recommendations" && req.method === "POST") {
    const body = await readBody(req)
    const datasetId = body.datasetId || getActiveDatasetId()
    const records = loadDataModule(datasetId)
    const recommendations = recommendFromRecords(records, body).slice(0, Number(body.limit || 50))
    const dataQuality = buildRecommendationDataQuality(body, datasetId)
    sendJson(res, 200, {
      datasetId,
      dataQuality,
      query: body,
      count: recommendations.length,
      recommendations
    })
    return
  }

  if (url.pathname === "/api/advisor" && req.method === "POST") {
    const body = await readBody(req)
    const datasetId = body.datasetId || getActiveDatasetId()
    const records = loadDataModule(datasetId)
    sendJson(res, 200, answerAdvisorQuestion({
      datasetId,
      query: body.query || body,
      records,
      recommendations: body.recommendations,
      question: body.question
    }))
    return
  }

  if (url.pathname === "/api/reports" && req.method === "POST") {
    const body = await readBody(req)
    getOptionalSession(req, body.userId)
    const datasetId = body.datasetId || getActiveDatasetId()
    const records = loadDataModule(datasetId)
    const recommendations = Array.isArray(body.recommendations) && body.recommendations.length
      ? body.recommendations
      : recommendFromRecords(records, body).slice(0, Number(body.limit || 60))
    const dataQuality = body.dataQuality || buildRecommendationDataQuality(body, datasetId)
    const report = generateReport({
      datasetId,
      query: body,
      recommendations,
      dataQuality,
      userId: body.userId
    })
    saveEntity("reports.json", report.reportId, report)
    sendJson(res, 200, report)
    return
  }

  const reportMatch = url.pathname.match(/^\/api\/reports\/([^/]+)$/)
  if (reportMatch && req.method === "GET") {
    const report = getEntity("reports.json", decodeURIComponent(reportMatch[1]))
    if (!report) {
      sendNotFound(res, "Report not found")
      return
    }
    sendJson(res, 200, report)
    return
  }

  const reportExportMatch = url.pathname.match(/^\/api\/reports\/([^/]+)\/export$/)
  if (reportExportMatch && req.method === "GET") {
    const report = getEntity("reports.json", decodeURIComponent(reportExportMatch[1]))
    if (!report) {
      sendNotFound(res, "Report not found")
      return
    }
    const format = url.searchParams.get("format") === "markdown" ? "markdown" : "text"
    sendText(
      res,
      200,
      formatReportText(report, format),
      format === "markdown" ? "text/markdown; charset=utf-8" : "text/plain; charset=utf-8"
    )
    return
  }

  const reportShareMatch = url.pathname.match(/^\/api\/reports\/([^/]+)\/share-summary$/)
  if (reportShareMatch && req.method === "GET") {
    const report = getEntity("reports.json", decodeURIComponent(reportShareMatch[1]))
    if (!report) {
      sendNotFound(res, "Report not found")
      return
    }
    sendJson(res, 200, {
      reportId: report.reportId,
      shareText: buildShareSummary(report)
    })
    return
  }

  if (url.pathname === "/api/orders/draft" && req.method === "POST") {
    const body = await readBody(req)
    getOptionalSession(req, body.userId)
    sendJson(res, 200, createOrderDraft(body))
    return
  }

  const orderMatch = url.pathname.match(/^\/api\/orders\/([^/]+)$/)
  if (orderMatch && req.method === "GET") {
    sendJson(res, 200, getOrder(decodeURIComponent(orderMatch[1])))
    return
  }

  const orderPrepareMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/prepare-payment$/)
  if (orderPrepareMatch && req.method === "POST") {
    const body = await readBody(req)
    if (body.userId) {
      assertSession(body.userId, getSessionToken(req))
    }
    sendJson(res, 200, await preparePayment(decodeURIComponent(orderPrepareMatch[1]), {
      payerOpenid: body.payerOpenid
    }))
    return
  }

  const orderPaidMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/mock-paid$/)
  if (orderPaidMatch && req.method === "POST") {
    const body = await readBody(req)
    sendJson(res, 200, markOrderPaid(decodeURIComponent(orderPaidMatch[1]), body))
    return
  }

  const orderCancelMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/)
  if (orderCancelMatch && req.method === "POST") {
    const body = await readBody(req)
    sendJson(res, 200, cancelOrder(decodeURIComponent(orderCancelMatch[1]), body))
    return
  }

  const orderRefundMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/refund$/)
  if (orderRefundMatch && req.method === "POST") {
    const body = await readBody(req)
    sendJson(res, 200, await requestRefund(decodeURIComponent(orderRefundMatch[1]), body))
    return
  }

  const orderRefundedMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/mock-refunded$/)
  if (orderRefundedMatch && req.method === "POST") {
    const body = await readBody(req)
    sendJson(res, 200, markRefunded(decodeURIComponent(orderRefundedMatch[1]), body))
    return
  }

  if (url.pathname === "/api/payments/wechat/notify" && req.method === "POST") {
    const rawBody = await readRawBody(req)
    try {
      handleWechatPayCallback({
        headers: req.headers,
        rawBody
      })
      sendJson(res, 200, {
        code: "SUCCESS",
        message: "成功"
      })
    } catch (error) {
      sendJson(res, 401, {
        code: "FAIL",
        message: error.message
      })
    }
    return
  }

  sendJson(res, 404, {
    error: "API not found"
  })
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`)

  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url).catch((error) => {
      sendJson(res, 500, {
        error: error.message
      })
    })
  } else {
    try {
      serveAdmin(req, res, url.pathname)
    } catch (error) {
      sendText(res, 500, error.message)
    }
  }
})

server.listen(PORT, "127.0.0.1", () => {
  console.log(`admin server listening: http://127.0.0.1:${PORT}`)
})
