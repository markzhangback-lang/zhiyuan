const { saveItem } = require("../../utils/storage")
const { saveUserVolunteer } = require("../../utils/apiClient")
const { ensureSession } = require("../../utils/session")

const app = getApp()

function groupByRisk(list) {
  return {
    reach: list.filter((item) => item.risk.type === "reach"),
    match: list.filter((item) => item.risk.type === "match"),
    safe: list.filter((item) => item.risk.type === "safe")
  }
}

Page({
  data: {
    query: null,
    list: [],
    recommendationSource: "local",
    recommendationMeta: null,
    recommendationWarnings: [],
    controlLines: [],
    scoreSegments: [],
    groups: {
      reach: [],
      match: [],
      safe: []
    }
  },

  onShow() {
    const query = app.globalData.latestQuery || wx.getStorageSync("latest_query") || null
    const list = app.globalData.latestRecommendations || wx.getStorageSync("latest_recommendations") || []
    const recommendationSource = app.globalData.latestRecommendationSource || wx.getStorageSync("latest_recommendation_source") || "local"
    const recommendationMeta = app.globalData.latestRecommendationMeta || wx.getStorageSync("latest_recommendation_meta") || null
    if (recommendationMeta && recommendationMeta.provinceReadiness && Array.isArray(recommendationMeta.provinceReadiness.blockers)) {
      recommendationMeta.provinceReadinessBlockersText = recommendationMeta.provinceReadiness.blockers.join(" / ")
    }
    this.setData({
      query,
      list,
      recommendationSource,
      recommendationMeta,
      recommendationWarnings: recommendationMeta && recommendationMeta.warnings ? recommendationMeta.warnings : [],
      controlLines: recommendationMeta && recommendationMeta.controlLines ? recommendationMeta.controlLines : [],
      scoreSegments: recommendationMeta && recommendationMeta.scoreSegments ? recommendationMeta.scoreSegments : [],
      groups: groupByRisk(list)
    })
  },

  saveCollege(event) {
    const id = event.currentTarget.dataset.id
    const college = this.data.list.find((item) => item.id === id)

    if (!college) return

    saveItem(college)
    ensureSession()
      .then((session) => saveUserVolunteer(session, college))
      .catch(() => null)
    wx.showToast({
      title: "已加入志愿表",
      icon: "success"
    })
  },

  openReport() {
    if (!this.data.query || !this.data.list.length) {
      wx.showToast({
        title: "暂无可生成报告的数据",
        icon: "none"
      })
      return
    }

    app.globalData.latestQuery = this.data.query
    app.globalData.latestRecommendations = this.data.list
    wx.setStorageSync("latest_query", this.data.query)
    wx.setStorageSync("latest_recommendations", this.data.list)
    wx.navigateTo({
      url: "/pages/report/report"
    })
  },

  openAdvisor() {
    if (!this.data.query || !this.data.list.length) {
      wx.showToast({
        title: "暂无可咨询的数据",
        icon: "none"
      })
      return
    }

    app.globalData.latestQuery = this.data.query
    app.globalData.latestRecommendations = this.data.list
    wx.setStorageSync("latest_query", this.data.query)
    wx.setStorageSync("latest_recommendations", this.data.list)
    wx.switchTab({
      url: "/pages/advisor/advisor"
    })
  }
})
