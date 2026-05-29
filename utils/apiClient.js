const config = require("./config")

function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${config.apiBaseUrl}${options.path}`,
      method: options.method || "GET",
      data: options.data || {},
      timeout: options.timeout || config.requestTimeout,
      dataType: options.dataType || "json",
      header: {
        "content-type": "application/json",
        ...(options.header || {})
      },
      success(response) {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data)
          return
        }
        reject(new Error(`HTTP ${response.statusCode}`))
      },
      fail(error) {
        reject(new Error(error.errMsg || "request failed"))
      }
    })
  })
}

function requestWithSession(session, options) {
  return request({
    ...options,
    header: {
      ...(options.header || {}),
      Authorization: `Bearer ${session.sessionToken}`
    }
  })
}

function loginWithWechat(code) {
  return request({
    path: "/api/auth/wechat-login",
    method: "POST",
    data: {
      code
    }
  })
}

function getUserVolunteers(session) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/volunteers`
  })
}

function saveUserVolunteer(session, item) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/volunteers`,
    method: "POST",
    data: {
      item
    }
  })
}

function replaceUserVolunteers(session, items) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/volunteers`,
    method: "PUT",
    data: {
      items
    }
  })
}

function removeUserVolunteer(session, itemId) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/volunteers/${encodeURIComponent(itemId)}`,
    method: "DELETE"
  })
}

function exportUserData(session) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/export`
  })
}

function deleteUserData(session) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}`,
    method: "DELETE"
  })
}

function fetchRecommendations(query) {
  const data = {
    ...query
  }
  if (config.recommendationDatasetId) {
    data.datasetId = config.recommendationDatasetId
  }

  return request({
    path: "/api/recommendations",
    method: "POST",
    data
  })
}

function fetchProvinceReadiness() {
  return request({
    path: "/api/province-readiness"
  })
}

function createReport(payload) {
  const data = {
    ...payload
  }
  if (config.recommendationDatasetId) {
    data.datasetId = config.recommendationDatasetId
  }

  return request({
    path: "/api/reports",
    method: "POST",
    data
  })
}

function createReportWithSession(session, payload) {
  const data = {
    ...payload,
    userId: session.user.userId
  }
  if (config.recommendationDatasetId) {
    data.datasetId = config.recommendationDatasetId
  }

  return requestWithSession(session, {
    path: "/api/reports",
    method: "POST",
    data
  })
}

function askAdvisor(payload) {
  const data = {
    ...payload
  }
  if (config.recommendationDatasetId) {
    data.datasetId = config.recommendationDatasetId
  }

  return request({
    path: "/api/advisor",
    method: "POST",
    data
  })
}

function createOrderDraft(payload) {
  return request({
    path: "/api/orders/draft",
    method: "POST",
    data: payload
  })
}

function createOrderDraftWithSession(session, payload) {
  return requestWithSession(session, {
    path: "/api/orders/draft",
    method: "POST",
    data: {
      ...payload,
      userId: session.user.userId
    }
  })
}

function getUserReports(session) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/reports`
  })
}

function getUserOrders(session) {
  return requestWithSession(session, {
    path: `/api/users/${encodeURIComponent(session.user.userId)}/orders`
  })
}

function getOrder(orderId) {
  return request({
    path: `/api/orders/${encodeURIComponent(orderId)}`
  })
}

function prepareOrderPayment(orderId, session) {
  if (session) {
    return requestWithSession(session, {
      path: `/api/orders/${encodeURIComponent(orderId)}/prepare-payment`,
      method: "POST",
      data: {
        userId: session.user.userId,
        payerOpenid: session.user.openid
      }
    })
  }
  return request({
    path: `/api/orders/${encodeURIComponent(orderId)}/prepare-payment`,
    method: "POST"
  })
}

function mockPayOrder(orderId) {
  return request({
    path: `/api/orders/${encodeURIComponent(orderId)}/mock-paid`,
    method: "POST",
    data: {
      transactionId: `miniapp-dev-${Date.now()}`
    }
  })
}

function requestOrderRefund(orderId, reason = "用户申请退款") {
  return request({
    path: `/api/orders/${encodeURIComponent(orderId)}/refund`,
    method: "POST",
    data: {
      reason
    }
  })
}

function mockRefundOrder(orderId) {
  return request({
    path: `/api/orders/${encodeURIComponent(orderId)}/mock-refunded`,
    method: "POST",
    data: {
      note: "开发态退款已完成"
    }
  })
}

function getReportShareSummary(reportId) {
  return request({
    path: `/api/reports/${encodeURIComponent(reportId)}/share-summary`
  })
}

function getReportExportText(reportId, format = "text") {
  return request({
    path: `/api/reports/${encodeURIComponent(reportId)}/export?format=${encodeURIComponent(format)}`,
    dataType: "text"
  })
}

module.exports = {
  askAdvisor,
  createOrderDraft,
  createOrderDraftWithSession,
  createReport,
  createReportWithSession,
  deleteUserData,
  exportUserData,
  fetchProvinceReadiness,
  fetchRecommendations,
  getUserVolunteers,
  loginWithWechat,
  mockPayOrder,
  mockRefundOrder,
  getOrder,
  getReportExportText,
  getReportShareSummary,
  getUserOrders,
  getUserReports,
  prepareOrderPayment,
  removeUserVolunteer,
  replaceUserVolunteers,
  requestOrderRefund,
  saveUserVolunteer
}
