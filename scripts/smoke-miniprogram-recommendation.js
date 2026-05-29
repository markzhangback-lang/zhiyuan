const { recommend } = require("../utils/recommendation")
const { askAdvisor, fetchProvinceReadiness, fetchRecommendations, getReportExportText, getReportShareSummary } = require("../utils/apiClient")

const query = {
  province: "浙江",
  subject: "物理+化学",
  score: 612,
  rank: 22000,
  interest: "工科"
}

function installWxMock(mode) {
  global.wx = {
    request(options) {
      if (mode === "fail") {
        options.fail({ errMsg: "mock network fail" })
        return
      }

      options.success({
        statusCode: 200,
        data: mockResponse(options)
      })
    }
  }
}

function mockResponse(options) {
  const url = options.url || ""
  if (url.includes("/api/province-readiness")) {
    return {
      provinces: [
        {
          province: query.province,
          status: "mvp-ready",
          recommendationReady: true,
          releaseReady: false,
          blockers: ["mock release blocker"]
        },
        {
          province: "四川",
          status: "not-ready",
          recommendationReady: false,
          releaseReady: false,
          blockers: ["mock data blocker"]
        }
      ]
    }
  }

  if (url.includes("/api/advisor")) {
    return {
      datasetId: "sample-2025",
      intent: "safe",
      answer: "基于结构化数据回答。",
      evidence: [],
      limitations: []
    }
  }

  if (url.includes("/api/auth/wechat-login")) {
    return {
      user: {
        userId: "user-mock",
        openid: "mock-openid"
      },
      sessionToken: "session-mock"
    }
  }

  if (url.includes("/api/users/user-mock/volunteers")) {
    if (!options.header || options.header.Authorization !== "Bearer session-mock") {
      throw new Error("volunteer request should include session token")
    }
    return {
      userId: "user-mock",
      items: options.method === "DELETE" ? [] : [query],
      updatedAt: new Date().toISOString()
    }
  }

  if (url.includes("/api/users/user-mock/export")) {
    if (!options.header || options.header.Authorization !== "Bearer session-mock") {
      throw new Error("user export should include session token")
    }
    return {
      user: {
        userId: "user-mock"
      },
      volunteerList: {
        items: [query]
      },
      reports: [{ reportId: "report-mock" }],
      orders: [{ orderId: "order-mock" }],
      sessions: [{ sessionTokenTail: "ion-mock" }],
      note: "mock export"
    }
  }

  if (url.includes("/api/users/user-mock/reports")) {
    return {
      userId: "user-mock",
      reports: [{ reportId: "report-mock" }]
    }
  }

  if (url.includes("/api/users/user-mock/orders")) {
    return {
      userId: "user-mock",
      orders: [{ orderId: "order-mock" }]
    }
  }

  if (url.includes("/api/users/user-mock") && options.method === "DELETE") {
    if (!options.header || options.header.Authorization !== "Bearer session-mock") {
      throw new Error("user delete should include session token")
    }
    return {
      userId: "user-mock",
      deleted: {
        user: true,
        volunteerList: true,
        sessions: 1
      }
    }
  }

  if (url.includes("/api/orders/order-mock/prepare-payment")) {
    return {
      order: {
        orderId: "order-mock",
        status: "pending_payment",
        paymentStatus: "pending_payment"
      },
      paymentParams: {
        mode: "development-mock",
        requestPayment: {
          package: "prepay_id=mock-prepay-order-mock"
        }
      }
    }
  }

  if (url.includes("/api/orders/order-mock/mock-paid")) {
    return {
      orderId: "order-mock",
      status: "paid",
      paymentStatus: "paid"
    }
  }

  if (url.includes("/api/orders/order-mock/refund")) {
    return {
      orderId: "order-mock",
      status: "refund_processing",
      refundStatus: "PROCESSING"
    }
  }

  if (url.includes("/api/orders/order-mock/mock-refunded")) {
    return {
      orderId: "order-mock",
      status: "refunded",
      refundStatus: "SUCCESS"
    }
  }

  if (url.includes("/export")) {
    if (options.dataType !== "text") {
      throw new Error("report export should request text dataType")
    }
    return "# 志愿方案基础报告"
  }

  if (url.includes("/share-summary")) {
    return {
      reportId: "report-mock",
      shareText: "志愿方案基础报告\n冲刺1条，稳妥1条，保底1条"
    }
  }

  return {
    datasetId: "sample-2025",
    query,
    count: 1,
    recommendations: [
      {
        id: "mock-remote",
        name: "远程推荐示例",
        risk: { type: "match", label: "稳" }
      }
    ]
  }
}

async function smokeRemote() {
  installWxMock("success")
  const response = await fetchRecommendations(query)
  if (!response.recommendations || response.recommendations[0].id !== "mock-remote") {
    throw new Error("remote recommendation mock failed")
  }
}

async function smokeProvinceReadiness() {
  installWxMock("success")
  const response = await fetchProvinceReadiness()
  if (!response.provinces || response.provinces.length !== 2) {
    throw new Error("province readiness mock failed")
  }
  if (!response.provinces[0].recommendationReady) {
    throw new Error("province readiness should mark mock province ready")
  }
}

async function smokeFallback() {
  installWxMock("fail")
  try {
    await fetchRecommendations(query)
    throw new Error("remote failure did not reject")
  } catch (error) {
    const local = recommend(query)
    if (!local.length) {
      throw new Error("local fallback returned no recommendations")
    }
  }
}

async function smokeReportHelpers() {
  installWxMock("success")
  const exportText = await getReportExportText("report-mock", "markdown")
  if (!exportText.includes("志愿方案基础报告")) {
    throw new Error("report export mock failed")
  }

  const share = await getReportShareSummary("report-mock")
  if (!share.shareText.includes("稳妥")) {
    throw new Error("report share mock failed")
  }
}

async function smokeAdvisor() {
  installWxMock("success")
  const answer = await askAdvisor({
    query,
    recommendations: [],
    question: "我应该保留几条保底志愿？"
  })
  if (answer.intent !== "safe") {
    throw new Error("advisor mock failed")
  }
}

async function smokeUserVolunteers() {
  const { deleteUserData, exportUserData, getUserOrders, getUserReports, loginWithWechat, getUserVolunteers, saveUserVolunteer, removeUserVolunteer } = require("../utils/apiClient")
  installWxMock("success")
  const session = await loginWithWechat("mock-code")
  const saved = await saveUserVolunteer(session, query)
  if (!saved.items.length) {
    throw new Error("volunteer save mock failed")
  }
  const list = await getUserVolunteers(session)
  if (!list.items.length) {
    throw new Error("volunteer list mock failed")
  }
  const removed = await removeUserVolunteer(session, query.id || "mock-id")
  if (removed.items.length !== 0) {
    throw new Error("volunteer delete mock failed")
  }
  const exported = await exportUserData(session)
  if (exported.volunteerList.items.length !== 1) {
    throw new Error("user export mock failed")
  }
  const reports = await getUserReports(session)
  if (reports.reports.length !== 1) {
    throw new Error("user reports mock failed")
  }
  const orders = await getUserOrders(session)
  if (orders.orders.length !== 1) {
    throw new Error("user orders mock failed")
  }
  const deleted = await deleteUserData(session)
  if (!deleted.deleted.user) {
    throw new Error("user delete mock failed")
  }
}

async function smokeOrderPaymentHelpers() {
  const { prepareOrderPayment, mockPayOrder, mockRefundOrder, requestOrderRefund } = require("../utils/apiClient")
  installWxMock("success")
  const prepared = await prepareOrderPayment("order-mock")
  if (prepared.order.status !== "pending_payment") {
    throw new Error("prepare payment mock failed")
  }
  if (!prepared.paymentParams.requestPayment.package) {
    throw new Error("prepare payment params missing package")
  }
  const paid = await mockPayOrder("order-mock")
  if (paid.status !== "paid") {
    throw new Error("mock pay order failed")
  }
  const refunding = await requestOrderRefund("order-mock")
  if (refunding.status !== "refund_processing") {
    throw new Error("request refund mock failed")
  }
  const refunded = await mockRefundOrder("order-mock")
  if (refunded.status !== "refunded") {
    throw new Error("mock refund order failed")
  }
}

async function main() {
  await smokeProvinceReadiness()
  await smokeRemote()
  await smokeFallback()
  await smokeReportHelpers()
  await smokeAdvisor()
  await smokeUserVolunteers()
  await smokeOrderPaymentHelpers()
  console.log("miniprogram recommendation ok")
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
