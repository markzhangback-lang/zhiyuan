const { deleteUserData, exportUserData, getUserOrders, getUserReports } = require("../../utils/apiClient")
const { clearCachedSession, getCachedSession } = require("../../utils/session")

function clearAllLocalData() {
  wx.removeStorageSync("saved_volunteer_items")
  wx.removeStorageSync("latest_query")
  wx.removeStorageSync("latest_recommendations")
  wx.removeStorageSync("latest_recommendation_source")
  wx.removeStorageSync("latest_report")
  clearCachedSession()
}

Page({
  data: {
    session: null,
    cacheCount: 0,
    reportCount: 0,
    orderCount: 0
  },

  onShow() {
    const saved = wx.getStorageSync("saved_volunteer_items") || []
    this.setData({
      session: getCachedSession(),
      cacheCount: saved.length
    })
    this.refreshAccountSummary()
  },

  refreshAccountSummary() {
    const session = getCachedSession()
    if (!session) {
      this.setData({
        reportCount: 0,
        orderCount: 0
      })
      return
    }

    Promise.all([
      getUserReports(session).catch(() => ({ reports: [] })),
      getUserOrders(session).catch(() => ({ orders: [] }))
    ]).then(([reports, orders]) => {
      this.setData({
        reportCount: (reports.reports || []).length,
        orderCount: (orders.orders || []).length
      })
    })
  },

  clearLocalCache() {
    clearAllLocalData()
    this.setData({
      session: null,
      cacheCount: 0,
      reportCount: 0,
      orderCount: 0
    })
    wx.showToast({
      title: "本机缓存已清理",
      icon: "none"
    })
  },

  copyServiceInfo() {
    wx.setClipboardData({
      data: "客服与数据纠错：请在正式上线后配置小程序客服入口、邮箱和主体信息。",
      success() {
        wx.showToast({
          title: "客服信息已复制",
          icon: "none"
        })
      }
    })
  },

  exportAccountData() {
    const session = this.data.session
    if (!session) {
      wx.showToast({
        title: "暂无账号会话",
        icon: "none"
      })
      return
    }

    exportUserData(session)
      .then((data) => {
        const text = [
          "账号数据导出摘要",
          `用户：${data.user.userId}`,
          `志愿表：${data.volunteerList.items.length} 条`,
          `报告：${data.reports.length} 份`,
          `订单：${data.orders.length} 个`,
          `会话：${data.sessions.length} 个`,
          data.note
        ].join("\n")
        wx.setClipboardData({
          data: text,
          success() {
            wx.showToast({
              title: "导出摘要已复制",
              icon: "none"
            })
          }
        })
      })
      .catch(() => {
        wx.showToast({
          title: "导出失败",
          icon: "none"
        })
      })
  },

  deleteAccountData() {
    const session = this.data.session
    if (!session) {
      wx.showToast({
        title: "暂无账号会话",
        icon: "none"
      })
      return
    }

    deleteUserData(session)
      .then(() => {
        clearAllLocalData()
        this.setData({
          session: null,
          cacheCount: 0,
          reportCount: 0,
          orderCount: 0
        })
        wx.showToast({
          title: "账号数据已删除",
          icon: "none"
        })
      })
      .catch(() => {
        wx.showToast({
          title: "删除失败",
          icon: "none"
        })
      })
  }
})
