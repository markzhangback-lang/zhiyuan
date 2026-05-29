const https = require("https")

const AUTH_MODE = process.env.WECHAT_AUTH_MODE || "mock"
const WECHAT_APP_ID = process.env.WECHAT_APP_ID || ""
const WECHAT_APP_SECRET = process.env.WECHAT_APP_SECRET || ""

function requestJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      const chunks = []
      res.on("data", (chunk) => chunks.push(chunk))
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8")
        try {
          const data = JSON.parse(text)
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`Wechat API HTTP ${res.statusCode}: ${text}`))
            return
          }
          resolve(data)
        } catch (error) {
          reject(new Error(`Invalid Wechat API JSON: ${error.message}`))
        }
      })
    }).on("error", reject)
  })
}

async function exchangeWechatCode(code) {
  const normalizedCode = String(code || "").trim()
  if (!normalizedCode) {
    throw new Error("Wechat login code is required")
  }

  if (AUTH_MODE === "mock") {
    return {
      openid: `mock-openid-${normalizedCode}`,
      unionid: null,
      sessionKey: "mock-session-key",
      authProvider: "wechat-dev-mock"
    }
  }

  if (AUTH_MODE !== "wechat") {
    throw new Error(`Unsupported WECHAT_AUTH_MODE: ${AUTH_MODE}`)
  }
  if (!WECHAT_APP_ID || !WECHAT_APP_SECRET) {
    throw new Error("WECHAT_APP_ID and WECHAT_APP_SECRET are required when WECHAT_AUTH_MODE=wechat")
  }

  const params = new URLSearchParams({
    appid: WECHAT_APP_ID,
    secret: WECHAT_APP_SECRET,
    js_code: normalizedCode,
    grant_type: "authorization_code"
  })
  const data = await requestJson(`https://api.weixin.qq.com/sns/jscode2session?${params.toString()}`)
  if (data.errcode) {
    throw new Error(`Wechat code2Session failed: ${data.errcode} ${data.errmsg || ""}`.trim())
  }
  if (!data.openid || !data.session_key) {
    throw new Error("Wechat code2Session response missing openid or session_key")
  }

  return {
    openid: data.openid,
    unionid: data.unionid || null,
    sessionKey: data.session_key,
    authProvider: "wechat-code2session"
  }
}

function getWechatAuthInfo() {
  return {
    mode: AUTH_MODE,
    appIdConfigured: Boolean(WECHAT_APP_ID),
    appSecretConfigured: Boolean(WECHAT_APP_SECRET)
  }
}

module.exports = {
  exchangeWechatCode,
  getWechatAuthInfo
}
