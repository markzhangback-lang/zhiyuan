const { createOrderDraft, createOrderDraftWithSession, createReport, createReportWithSession, getOrder, getReportExportText, getReportShareSummary, mockPayOrder, mockRefundOrder, prepareOrderPayment, requestOrderRefund } = require("../../utils/apiClient")
const { ensureSession } = require("../../utils/session")

const app = getApp()

function fallbackReport(query, recommendations, dataQuality) {
  const groups = {
    reach: recommendations.filter((item) => item.risk.type === "reach"),
    match: recommendations.filter((item) => item.risk.type === "match"),
    safe: recommendations.filter((item) => item.risk.type === "safe")
  }

  return {
    reportId: `local-report-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    datasetId: "local",
    dataQuality: dataQuality || null,
    query,
    summary: {
      total: recommendations.length,
      reach: groups.reach.length,
      match: groups.match.length,
      safe: groups.safe.length,
      sources: Array.from(new Set(recommendations.map((item) => item.sourceName).filter(Boolean)))
    },
    sections: [
      {
        key: "overview",
        title: "总体结论",
        content: `本次生成 ${recommendations.length} 条候选志愿，包含冲刺 ${groups.reach.length} 条、稳妥 ${groups.match.length} 条、保底 ${groups.safe.length} 条。`
      }
    ],
    recommendations: {
      reach: groups.reach.slice(0, 8),
      match: groups.match.slice(0, 8),
      safe: groups.safe.slice(0, 8)
    },
    warnings: ["当前为本地预览报告，推荐结果仅供参考，不构成录取承诺。"].concat(dataQuality && dataQuality.warnings ? dataQuality.warnings : []),
    payment: {
      productId: "volunteer-report-basic",
      productName: "志愿方案基础报告",
      status: "preview",
      priceCents: 0,
      note: "当前为预览版报告。"
    }
  }
}

function buildLocalShareSummary(report) {
  return [
    "志愿方案基础报告",
    `${report.query.province} ${report.query.subject} ${report.query.rank}位`,
    `冲刺${report.summary.reach}条，稳妥${report.summary.match}条，保底${report.summary.safe}条`,
    "推荐结果仅供参考，最终以官方招生计划和投档规则为准。"
  ].join("\n")
}

function buildLocalExportText(report) {
  const matchItems = report.recommendations.match || []
  const lines = [
    "# 志愿方案基础报告",
    "",
    `报告编号：${report.reportId}`,
    `查询条件：${report.query.province} / ${report.query.subject} / ${report.query.rank} 位 / ${report.query.score} 分`,
    "",
    "## 摘要",
    `候选志愿：${report.summary.total}`,
    `冲刺：${report.summary.reach}，稳妥：${report.summary.match}，保底：${report.summary.safe}`,
    "",
    "## 重点推荐"
  ]

  matchItems.slice(0, 8).forEach((item, index) => {
    lines.push(`${index + 1}. ${item.name} - ${item.major}`)
    lines.push(`   ${item.risk.reason}`)
  })

  lines.push("")
  lines.push("## 风险提示")
  report.warnings.forEach((warning) => lines.push(`- ${warning}`))

  return lines.join("\n")
}

Page({
  data: {
    loading: true,
    actionLoading: false,
    paymentLoading: false,
    refundLoading: false,
    report: null,
    source: "remote",
    orderDraft: null,
    shareText: "",
    exportText: ""
  },

  onLoad() {
    const query = app.globalData.latestQuery || wx.getStorageSync("latest_query")
    const recommendations = app.globalData.latestRecommendations || wx.getStorageSync("latest_recommendations") || []
    const dataQuality = app.globalData.latestRecommendationMeta || wx.getStorageSync("latest_recommendation_meta") || null

    if (!query || !recommendations.length) {
      this.setData({
        loading: false
      })
      wx.showToast({
        title: "暂无报告数据",
        icon: "none"
      })
      return
    }

    const payload = {
      ...query,
      recommendations,
      dataQuality,
      limit: 60
    }

    ensureSession()
      .then((session) => createReportWithSession(session, payload))
      .catch(() => createReport(payload))
      .then((report) => {
        app.globalData.latestReport = report
        wx.setStorageSync("latest_report", report)
        this.setData({
          report,
          source: "remote"
        })
      })
      .catch(() => {
        const report = fallbackReport(query, recommendations, dataQuality)
        app.globalData.latestReport = report
        wx.setStorageSync("latest_report", report)
        this.setData({
          report,
          source: "local-fallback"
        })
      })
      .finally(() => {
        this.setData({
          loading: false
        })
      })
  },

  createOrderDraft() {
    const { report } = this.data
    if (!report) return

    const payload = {
      productId: report.payment.productId,
      reportId: report.reportId
    }

    ensureSession()
      .then((session) => createOrderDraftWithSession(session, payload))
      .catch(() => createOrderDraft(payload))
      .then((orderDraft) => {
        this.setData({
          orderDraft
        })
        wx.showToast({
          title: "已生成订单草稿",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "订单草稿生成失败",
          icon: "none"
        })
      })
  },

  refreshOrder() {
    const { orderDraft } = this.data
    if (!orderDraft) return

    getOrder(orderDraft.orderId)
      .then((freshOrder) => {
        this.setData({
          orderDraft: freshOrder
        })
        wx.showToast({
          title: "订单状态已刷新",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "订单查询失败",
          icon: "none"
        })
      })
  },

  preparePayment() {
    const { orderDraft } = this.data
    if (!orderDraft) return

    this.setData({ paymentLoading: true })
    ensureSession()
      .then((session) => prepareOrderPayment(orderDraft.orderId, session))
      .catch(() => prepareOrderPayment(orderDraft.orderId))
      .then((result) => {
        this.setData({
          orderDraft: result.order
        })
        wx.showToast({
          title: "已创建预支付",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "预支付创建失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ paymentLoading: false })
      })
  },

  mockPayOrder() {
    const { orderDraft } = this.data
    if (!orderDraft) return

    this.setData({ paymentLoading: true })
    mockPayOrder(orderDraft.orderId)
      .then((paidOrder) => {
        this.setData({
          orderDraft: paidOrder
        })
        wx.showToast({
          title: "开发态支付已完成",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "支付状态更新失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ paymentLoading: false })
      })
  },

  requestRefund() {
    const { orderDraft } = this.data
    if (!orderDraft) return

    this.setData({ refundLoading: true })
    requestOrderRefund(orderDraft.orderId, "用户在小程序内申请退款")
      .then((refundOrder) => {
        this.setData({
          orderDraft: refundOrder
        })
        wx.showToast({
          title: "退款申请已提交",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "退款申请失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ refundLoading: false })
      })
  },

  mockRefundOrder() {
    const { orderDraft } = this.data
    if (!orderDraft) return

    this.setData({ refundLoading: true })
    mockRefundOrder(orderDraft.orderId)
      .then((refundedOrder) => {
        this.setData({
          orderDraft: refundedOrder
        })
        wx.showToast({
          title: "开发态退款已完成",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "退款状态更新失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ refundLoading: false })
      })
  },

  copyShareText() {
    const { report, source } = this.data
    if (!report) return

    if (source !== "remote") {
      const shareText = buildLocalShareSummary(report)
      this.setData({ shareText })
      wx.setClipboardData({
        data: shareText,
        success() {
          wx.showToast({
            title: "分享文案已复制",
            icon: "none"
          })
        }
      })
      return
    }

    this.setData({ actionLoading: true })
    getReportShareSummary(report.reportId)
      .then((result) => {
        const shareText = result.shareText || ""
        this.setData({ shareText })
        wx.setClipboardData({
          data: shareText,
          success() {
            wx.showToast({
              title: "分享文案已复制",
              icon: "none"
            })
          }
        })
      })
      .catch(() => {
        wx.showToast({
          title: "分享文案生成失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ actionLoading: false })
      })
  },

  copyExportText() {
    const { report, source } = this.data
    if (!report) return

    if (source !== "remote") {
      const exportText = buildLocalExportText(report)
      this.setData({ exportText })
      wx.setClipboardData({
        data: exportText,
        success() {
          wx.showToast({
            title: "报告正文已复制",
            icon: "none"
          })
        }
      })
      return
    }

    this.setData({ actionLoading: true })
    getReportExportText(report.reportId, "markdown")
      .then((exportText) => {
        this.setData({ exportText })
        wx.setClipboardData({
          data: exportText,
          success() {
            wx.showToast({
              title: "报告正文已复制",
              icon: "none"
            })
          }
        })
      })
      .catch(() => {
        wx.showToast({
          title: "报告导出失败",
          icon: "none"
        })
      })
      .finally(() => {
        this.setData({ actionLoading: false })
      })
  },

  onShareAppMessage() {
    const { report } = this.data
    const title = report
      ? `志愿报告：${report.query.province} ${report.query.rank}位`
      : "高考志愿推荐报告"
    return {
      title,
      path: "/pages/index/index"
    }
  }
})
