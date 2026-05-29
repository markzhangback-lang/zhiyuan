const { provinces, subjectOptions, interestOptions } = require("../../data/dataset")
const { recommend } = require("../../utils/recommendation")
const config = require("../../utils/config")
const { fetchProvinceReadiness, fetchRecommendations } = require("../../utils/apiClient")

const app = getApp()

function defaultProvinceReadiness(province) {
  const isZhejiang = province === "\u6d59\u6c5f"
  return {
    province,
    status: isZhejiang ? "mvp-ready" : "not-ready",
    recommendationReady: isZhejiang,
    releaseReady: false,
    blockers: isZhejiang
      ? ["\u6b63\u5f0f AppID\u3001\u57df\u540d\u3001\u9690\u79c1\u534f\u8bae\u3001\u5ba2\u670d\u548c\u652f\u4ed8\u8054\u8c03\u5f85\u914d\u7f6e"]
      : ["\u7f3a\u5c11\u6b63\u5f0f\u6295\u6863/\u5f55\u53d6\u660e\u7ec6", "\u5206\u6bb5\u8868\u4ecd\u5728\u590d\u6838", "\u6682\u4e0d\u4f5c\u4e3a\u6b63\u5f0f\u63a8\u8350\u7701\u4efd"]
  }
}

function buildReadinessView(readiness) {
  if (!readiness) {
    return {
      readinessClass: "limited",
      readinessRecommendationText: "\u672a\u83b7\u53d6",
      readinessReleaseText: "\u672a\u83b7\u53d6",
      readinessBlockersText: "\u7b49\u5f85\u540e\u53f0\u8fd4\u56de\u7701\u4efd\u6570\u636e\u72b6\u6001"
    }
  }

  return {
    readinessClass: readiness.recommendationReady ? "ready" : "limited",
    readinessRecommendationText: readiness.recommendationReady ? "MVP \u53ef\u7528" : "\u6570\u636e\u51c6\u5907\u4e2d",
    readinessReleaseText: readiness.releaseReady ? "\u53ef\u53d1\u5e03" : "\u672a\u8fbe\u4e0a\u7ebf\u95e8\u69db",
    readinessBlockersText: readiness.blockers && readiness.blockers.length
      ? readiness.blockers.join(" / ")
      : "\u6682\u65e0\u963b\u65ad\u9879"
  }
}

Page({
  data: {
    provinces,
    subjectOptions,
    interestOptions,
    provinceIndex: 0,
    subjectIndex: 1,
    interestIndex: 0,
    form: {
      province: provinces[0],
      subject: subjectOptions[1],
      score: "",
      rank: "",
      interest: interestOptions[0]
    },
    provinceReadiness: provinces.map(defaultProvinceReadiness),
    currentReadiness: defaultProvinceReadiness(provinces[0]),
    readinessClass: "limited",
    readinessRecommendationText: "",
    readinessReleaseText: "",
    readinessBlockersText: ""
  },

  onLoad() {
    this.updateCurrentReadiness(provinces[0])
    this.loadProvinceReadiness()
  },

  onProvinceChange(event) {
    const index = Number(event.detail.value)
    this.setData({
      provinceIndex: index,
      "form.province": provinces[index]
    })
    this.updateCurrentReadiness(provinces[index])
  },

  onSubjectChange(event) {
    const index = Number(event.detail.value)
    this.setData({
      subjectIndex: index,
      "form.subject": subjectOptions[index]
    })
  },

  onInterestChange(event) {
    const index = Number(event.detail.value)
    this.setData({
      interestIndex: index,
      "form.interest": interestOptions[index]
    })
  },

  onScoreInput(event) {
    this.setData({
      "form.score": event.detail.value
    })
  },

  onRankInput(event) {
    this.setData({
      "form.rank": event.detail.value
    })
  },

  runRecommendation() {
    const { form } = this.data
    const score = Number(form.score)
    const rank = Number(form.rank)

    if (!score || score < 100 || score > 750) {
      wx.showToast({
        title: "请输入有效分数",
        icon: "none"
      })
      return
    }

    if (!rank || rank < 1) {
      wx.showToast({
        title: "请输入有效位次",
        icon: "none"
      })
      return
    }

    const query = {
      ...form,
      score,
      rank
    }

    wx.showLoading({
      title: "正在测算"
    })

    this.getRecommendations(query)
      .then(({ list, source, meta }) => {
        app.globalData.latestQuery = query
        app.globalData.latestRecommendations = list
        app.globalData.latestRecommendationSource = source
        app.globalData.latestRecommendationMeta = meta
        wx.setStorageSync("latest_query", query)
        wx.setStorageSync("latest_recommendations", list)
        wx.setStorageSync("latest_recommendation_source", source)
        wx.setStorageSync("latest_recommendation_meta", meta)

        wx.switchTab({
          url: "/pages/results/results"
        })
      })
      .finally(() => {
        wx.hideLoading()
      })
  },

  getRecommendations(query) {
    if (!config.preferRemoteRecommendation) {
      return Promise.resolve({
        list: recommend(query),
        source: "local",
        meta: {
          status: "limited",
          provinceReadiness: this.data.currentReadiness,
          warnings: ["当前使用本地样例规则和样例数据，不可作为正式填报依据。"]
        }
      })
    }

    return fetchRecommendations(query)
      .then((response) => ({
        list: response.recommendations || [],
        source: "remote",
        meta: response.dataQuality || null
      }))
      .catch(() => {
        wx.showToast({
          title: "已使用本地规则",
          icon: "none"
        })
        return {
          list: recommend(query),
          source: "local-fallback",
          meta: {
            status: "limited",
            provinceReadiness: this.data.currentReadiness,
            warnings: ["后端推荐接口不可用，当前已回退到本地样例规则。"]
          }
        }
      })
  },

  loadProvinceReadiness() {
    const fallback = provinces.map(defaultProvinceReadiness)
    if (!config.preferRemoteRecommendation) {
      this.setData({
        provinceReadiness: fallback
      })
      this.updateCurrentReadiness(this.data.form.province)
      return
    }

    fetchProvinceReadiness()
      .then((response) => {
        const list = response.provinces && response.provinces.length ? response.provinces : fallback
        this.setData({
          provinceReadiness: list
        })
        this.updateCurrentReadiness(this.data.form.province)
      })
      .catch(() => {
        this.setData({
          provinceReadiness: fallback
        })
        this.updateCurrentReadiness(this.data.form.province)
      })
  },

  updateCurrentReadiness(province) {
    const readiness = (this.data.provinceReadiness || []).find((item) => item.province === province)
      || defaultProvinceReadiness(province)
    const view = buildReadinessView(readiness)
    this.setData({
      currentReadiness: readiness,
      ...view
    })
  }
})
