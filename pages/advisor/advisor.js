const { askAdvisor } = require("../../utils/apiClient")

const app = getApp()

const QUICK_QUESTIONS = [
  "我应该保留几条保底志愿？",
  "这份方案里哪些更稳妥？",
  "这些推荐的数据来源是什么？"
]

function fallbackAdvisorAnswer(query, recommendations, question) {
  const safe = recommendations.filter((item) => item.risk.type === "safe").slice(0, 5)
  const evidence = safe.length ? safe : recommendations.slice(0, 5)
  return {
    datasetId: "local",
    intent: "local-fallback",
    question,
    answer: `当前后端顾问不可用。本地规则建议：基于${query.province}、${query.subject}、${query.rank}位，优先保留足够保底志愿，再配置稳妥和少量冲刺。`,
    evidence,
    limitations: [
      "当前为本地回退回答，仅基于已生成推荐结果。",
      "正式填报必须以省教育考试院和高校招生章程为准。"
    ]
  }
}

Page({
  data: {
    query: null,
    recommendations: [],
    question: QUICK_QUESTIONS[0],
    quickQuestions: QUICK_QUESTIONS,
    loading: false,
    answer: null,
    source: ""
  },

  onShow() {
    const query = app.globalData.latestQuery || wx.getStorageSync("latest_query") || null
    const recommendations = app.globalData.latestRecommendations || wx.getStorageSync("latest_recommendations") || []
    this.setData({
      query,
      recommendations
    })
  },

  onQuestionInput(event) {
    this.setData({
      question: event.detail.value
    })
  },

  useQuickQuestion(event) {
    this.setData({
      question: event.currentTarget.dataset.question
    })
  },

  ask() {
    const { query, recommendations, question } = this.data
    if (!query || !recommendations.length) {
      wx.showToast({
        title: "请先生成推荐结果",
        icon: "none"
      })
      return
    }

    if (!String(question || "").trim()) {
      wx.showToast({
        title: "请输入问题",
        icon: "none"
      })
      return
    }

    this.setData({ loading: true })
    askAdvisor({
      query,
      recommendations,
      question
    })
      .then((answer) => {
        app.globalData.latestAdvisorAnswer = answer
        this.setData({
          answer,
          source: "remote"
        })
      })
      .catch(() => {
        this.setData({
          answer: fallbackAdvisorAnswer(query, recommendations, question),
          source: "local-fallback"
        })
      })
      .finally(() => {
        this.setData({ loading: false })
      })
  }
})
