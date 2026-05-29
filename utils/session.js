const { loginWithWechat } = require("./apiClient")

const SESSION_KEY = "user_session"

function getCachedSession() {
  return wx.getStorageSync(SESSION_KEY) || null
}

function setCachedSession(session) {
  wx.setStorageSync(SESSION_KEY, session)
  return session
}

function clearCachedSession() {
  wx.removeStorageSync(SESSION_KEY)
}

function ensureSession() {
  const cached = getCachedSession()
  if (cached && cached.sessionToken && cached.user) {
    return Promise.resolve(cached)
  }

  return new Promise((resolve) => {
    if (!wx.login) {
      resolve({ code: "local-dev" })
      return
    }
    wx.login({
      success(result) {
        resolve({ code: result.code || "local-dev" })
      },
      fail() {
        resolve({ code: "local-dev" })
      }
    })
  }).then(({ code }) => loginWithWechat(code).then(setCachedSession))
}

module.exports = {
  clearCachedSession,
  ensureSession,
  getCachedSession,
  setCachedSession
}
