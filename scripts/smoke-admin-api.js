const http = require("http")

function request(method, path, body, sessionToken, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : ""
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: Number(process.env.PORT || 8787),
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          ...extraHeaders
        }
      },
      (res) => {
        const chunks = []
        res.on("data", (chunk) => chunks.push(chunk))
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8")
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`${method} ${path} -> ${res.statusCode}: ${text}`))
            return
          }
          const contentType = res.headers["content-type"] || ""
          resolve(contentType.includes("application/json") ? JSON.parse(text) : text)
        })
      }
    )
    req.on("error", reject)
    req.end(payload)
  })
}

async function main() {
  const health = await request("GET", "/api/health")
  const manifest = await request("GET", "/api/import-manifest")
  const active = await request("GET", "/api/active-dataset")
  const provinceRules = await request("GET", "/api/province-rules")
  const zhejiangRule = await request("GET", "/api/province-rules/%E6%B5%99%E6%B1%9F")
  const provinceReadiness = await request("GET", "/api/province-readiness")
  const factTables = await request("GET", "/api/fact-tables")
  const sichuanControlLines = await request("GET", "/api/fact-tables/sichuan-2025-control-lines")
  const sichuanHistorySegmentAssets = await request("GET", "/api/fact-tables/sichuan-2025-history-score-segments")
  const sichuanPhysicsSegmentAssets = await request("GET", "/api/fact-tables/sichuan-2025-physics-score-segments")
  const sichuanHistoryReviewedSegments = await request("GET", "/api/fact-tables/sichuan-2025-history-score-segments-reviewed-partial")
  const sichuanPhysicsReviewedSegments = await request("GET", "/api/fact-tables/sichuan-2025-physics-score-segments-reviewed-partial")
  const sichuanUndergraduateBFilingSummary = await request("GET", "/api/fact-tables/sichuan-2025-undergraduate-b-filing-summary")
  const sichuanVocationalFilingSummary = await request("GET", "/api/fact-tables/sichuan-2025-vocational-filing-summary")
  const scoreSegmentReviewStatus = await request("GET", "/api/score-segment-review-status")
  const stats = await request("GET", "/api/datasets/zhejiang-2024-2025-enriched/stats")
  const publish = await request("POST", "/api/datasets/zhejiang-2024-2025-enriched/publish", {})
  const query = await request("GET", "/api/datasets/zhejiang-2024-2025-enriched/query?keyword=%E6%B5%99%E6%B1%9F%E5%A4%A7%E5%AD%A6&limit=3")
  const tasks = await request("GET", "/api/tasks")
  const products = await request("GET", "/api/products")
  const taskRun = await request("POST", "/api/tasks/validate-zhejiang-school-base/run", {})
  const login = await request("POST", "/api/auth/wechat-login", {
    code: "smoke-user"
  })
  const recommendations = await request("POST", "/api/recommendations", {
    datasetId: "sample-2025",
    province: "浙江",
    subject: "物理+化学",
    score: 612,
    rank: 22000,
    interest: "工科",
    limit: 5
  })
  const sichuanRecommendations = await request("POST", "/api/recommendations", {
    datasetId: "sample-2025",
    province: "四川",
    subject: "物理+化学",
    score: 664,
    rank: 1383,
    interest: "工科",
    limit: 5
  })
  const report = await request("POST", "/api/reports", {
    province: "浙江",
    subject: "物理+化学",
    score: 612,
    rank: 22000,
    interest: "工科",
    limit: 10
  })
  const userReport = await request("POST", "/api/reports", {
    userId: login.user.userId,
    province: "浙江",
    subject: "物理+化学",
    score: 612,
    rank: 22000,
    interest: "工科",
    limit: 10
  }, login.sessionToken)
  const advisor = await request("POST", "/api/advisor", {
    query: {
      province: "浙江",
      subject: "物理+化学",
      score: 612,
      rank: 22000,
      interest: "工科"
    },
    recommendations: recommendations.recommendations,
    question: "我应该保留几条保底志愿？"
  })
  const order = await request("POST", "/api/orders/draft", {
    productId: "volunteer-report-basic",
    reportId: report.reportId
  })
  const preparedPayment = await request("POST", `/api/orders/${encodeURIComponent(order.orderId)}/prepare-payment`, {})
  const paidOrder = await request("POST", `/api/orders/${encodeURIComponent(order.orderId)}/mock-paid`, {
    transactionId: "smoke-transaction"
  })
  const refundingOrder = await request("POST", `/api/orders/${encodeURIComponent(order.orderId)}/refund`, {
    reason: "smoke refund"
  })
  const refundedOrder = await request("POST", `/api/orders/${encodeURIComponent(order.orderId)}/mock-refunded`, {
    note: "smoke refunded"
  })
  const callbackOrder = await request("POST", "/api/orders/draft", {
    productId: "volunteer-report-basic",
    reportId: report.reportId
  })
  const userOrder = await request("POST", "/api/orders/draft", {
    userId: login.user.userId,
    productId: "volunteer-report-basic",
    reportId: userReport.reportId
  }, login.sessionToken)
  const userReports = await request(
    "GET",
    `/api/users/${encodeURIComponent(login.user.userId)}/reports`,
    null,
    login.sessionToken
  )
  const userOrders = await request(
    "GET",
    `/api/users/${encodeURIComponent(login.user.userId)}/orders`,
    null,
    login.sessionToken
  )
  await request("POST", `/api/orders/${encodeURIComponent(callbackOrder.orderId)}/prepare-payment`, {})
  const wechatNotify = await request("POST", "/api/payments/wechat/notify", {
    id: "smoke-callback",
    event_type: "TRANSACTION.SUCCESS",
    out_trade_no: callbackOrder.orderId,
    transaction_id: "smoke-wechat-transaction",
    trade_state: "SUCCESS"
  }, null, {
    "Wechatpay-Timestamp": String(Math.floor(Date.now() / 1000)),
    "Wechatpay-Nonce": "smoke-nonce",
    "Wechatpay-Serial": "smoke-serial",
    "Wechatpay-Signature": "smoke-signature"
  })
  const callbackPaidOrder = await request("GET", `/api/orders/${encodeURIComponent(callbackOrder.orderId)}`)
  const volunteerSave = await request(
    "POST",
    `/api/users/${encodeURIComponent(login.user.userId)}/volunteers`,
    {
      item: recommendations.recommendations[0]
    },
    login.sessionToken
  )
  const volunteerList = await request(
    "GET",
    `/api/users/${encodeURIComponent(login.user.userId)}/volunteers`,
    null,
    login.sessionToken
  )
  const userExport = await request(
    "GET",
    `/api/users/${encodeURIComponent(login.user.userId)}/export`,
    null,
    login.sessionToken
  )
  const volunteerDelete = await request(
    "DELETE",
    `/api/users/${encodeURIComponent(login.user.userId)}/volunteers/${encodeURIComponent(recommendations.recommendations[0].id)}`,
    null,
    login.sessionToken
  )
  const userDelete = await request(
    "DELETE",
    `/api/users/${encodeURIComponent(login.user.userId)}`,
    null,
    login.sessionToken
  )
  const deletedSessionRejected = await requestExpectFailure(
    "GET",
    `/api/users/${encodeURIComponent(login.user.userId)}/volunteers`,
    null,
    login.sessionToken
  )
  const storedReport = await request("GET", `/api/reports/${encodeURIComponent(report.reportId)}`)
  const reportExport = await request("GET", `/api/reports/${encodeURIComponent(report.reportId)}/export?format=markdown`)
  const reportShare = await request("GET", `/api/reports/${encodeURIComponent(report.reportId)}/share-summary`)
  const storedOrder = await request("GET", `/api/orders/${encodeURIComponent(order.orderId)}`)

  console.log(JSON.stringify({
    health: health.ok,
    storageDriver: health.storage.driver,
    wechatAuthMode: health.wechatAuth.mode,
    wechatPayCallbackMode: health.wechatPay.callbackMode,
    wechatPayMode: health.wechatPay.paymentMode,
    sources: manifest.officialSources.length,
    activeDataset: active.activeDataset,
    provinceRules: provinceRules.provinces.length,
    zhejiangVolunteerMax: zhejiangRule.ordinaryBatch.parallelVolunteerMax,
    provinceReadiness: provinceReadiness.provinces.length,
    zhejiangRecommendationReady: provinceReadiness.provinces.find((item) => item.province === "浙江").recommendationReady,
    sichuanRecommendationReady: provinceReadiness.provinces.find((item) => item.province === "四川").recommendationReady,
    factTables: factTables.factTables.length,
    sichuanControlLines: sichuanControlLines.count,
    sichuanHistorySegmentAssets: sichuanHistorySegmentAssets.count,
    sichuanPhysicsSegmentAssets: sichuanPhysicsSegmentAssets.count,
    sichuanHistoryReviewedSegments: sichuanHistoryReviewedSegments.count,
    sichuanPhysicsReviewedSegments: sichuanPhysicsReviewedSegments.count,
    sichuanUndergraduateBFilingSummary: sichuanUndergraduateBFilingSummary.count,
    sichuanVocationalFilingSummary: sichuanVocationalFilingSummary.count,
    scoreSegmentReviewItems: scoreSegmentReviewStatus.items.length,
    historyReviewRemainingImages: scoreSegmentReviewStatus.items.find((item) => item.id === "sichuan-2025-history-score-segments-reviewed-partial").remainingImages,
    physicsReviewRemainingImages: scoreSegmentReviewStatus.items.find((item) => item.id === "sichuan-2025-physics-score-segments-reviewed-partial").remainingImages,
    publish: publish.activeDataset,
    mergedRecords: stats.records,
    queryResults: query.results.length,
    tasks: tasks.tasks.length,
    taskRun: taskRun.status,
    userSession: Boolean(login.sessionToken),
    recommendations: recommendations.count,
    recommendationDataQuality: recommendations.dataQuality.status,
    recommendationWarnings: recommendations.dataQuality.warnings.length,
    recommendationProvinceReadiness: recommendations.dataQuality.provinceReadiness && recommendations.dataQuality.provinceReadiness.status,
    recommendationProvinceReady: recommendations.dataQuality.provinceReadiness && recommendations.dataQuality.provinceReadiness.recommendationReady,
    sichuanControlLineRefs: sichuanRecommendations.dataQuality.controlLines.length,
    sichuanScoreSegmentRefs: sichuanRecommendations.dataQuality.scoreSegments.length,
    sichuanProvinceReadiness: sichuanRecommendations.dataQuality.provinceReadiness && sichuanRecommendations.dataQuality.provinceReadiness.status,
    sichuanProvinceReady: sichuanRecommendations.dataQuality.provinceReadiness && sichuanRecommendations.dataQuality.provinceReadiness.recommendationReady,
    volunteerSaved: volunteerSave.items.length,
    volunteerList: volunteerList.items.length,
    volunteerDeleted: volunteerDelete.items.length,
    userExportVolunteers: userExport.volunteerList.items.length,
    userExportReports: userExport.reports.length,
    userExportOrders: userExport.orders.length,
    userDeleted: userDelete.deleted.user,
    deletedSessionRejected,
    advisorIntent: advisor.intent,
    advisorEvidence: advisor.evidence.length,
    reportTotal: report.summary.total,
    userReportBound: userReport.userId === login.user.userId,
    userReports: userReports.reports.length,
    userOrderBound: userOrder.userId === login.user.userId,
    userOrders: userOrders.orders.length,
    storedReport: storedReport.reportId === report.reportId,
    reportExport: reportExport.includes("志愿方案基础报告"),
    reportShare: reportShare.shareText.includes("冲刺"),
    reportStatus: report.payment.status,
    products: products.products.length,
    orderStatus: order.status,
    preparedPayment: preparedPayment.order.status,
    preparedPaymentMode: preparedPayment.paymentParams.mode,
    preparedPaymentPackage: Boolean(preparedPayment.paymentParams.requestPayment.package),
    paidOrder: paidOrder.status,
    refundingOrder: refundingOrder.status,
    refundedOrder: refundedOrder.status,
    refundStatus: refundedOrder.refundStatus,
    wechatNotify: wechatNotify.code,
    callbackPaidOrder: callbackPaidOrder.status,
    storedOrder: storedOrder.orderId === order.orderId
  }, null, 2))
}

function requestExpectFailure(method, path, body, sessionToken) {
  return request(method, path, body, sessionToken)
    .then(() => false)
    .catch(() => true)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
