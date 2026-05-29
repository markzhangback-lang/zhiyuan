const crypto = require("crypto")
const https = require("https")

const PAY_MODE = process.env.WECHAT_PAY_MODE || "mock"
const WECHAT_APP_ID = process.env.WECHAT_APP_ID || ""
const MCH_ID = process.env.WECHAT_PAY_MCH_ID || ""
const MERCHANT_SERIAL_NO = process.env.WECHAT_PAY_MERCHANT_SERIAL_NO || ""
const MERCHANT_PRIVATE_KEY = process.env.WECHAT_PAY_MERCHANT_PRIVATE_KEY || ""
const NOTIFY_URL = process.env.WECHAT_PAY_NOTIFY_URL || ""

function randomNonce() {
  return crypto.randomBytes(16).toString("hex")
}

function normalizePrivateKey(value) {
  return value.replace(/\\n/g, "\n")
}

function sign(message) {
  if (!MERCHANT_PRIVATE_KEY) {
    throw new Error("WECHAT_PAY_MERCHANT_PRIVATE_KEY is required when WECHAT_PAY_MODE=wechat")
  }
  return crypto.createSign("RSA-SHA256")
    .update(message)
    .end()
    .sign(normalizePrivateKey(MERCHANT_PRIVATE_KEY), "base64")
}

function buildAuthorization(method, urlPath, body) {
  if (!MCH_ID || !MERCHANT_SERIAL_NO) {
    throw new Error("WECHAT_PAY_MCH_ID and WECHAT_PAY_MERCHANT_SERIAL_NO are required when WECHAT_PAY_MODE=wechat")
  }
  const timestamp = String(Math.floor(Date.now() / 1000))
  const nonce = randomNonce()
  const message = `${method}\n${urlPath}\n${timestamp}\n${nonce}\n${body}\n`
  const signature = sign(message)
  return {
    authorization: `WECHATPAY2-SHA256-RSA2048 mchid="${MCH_ID}",nonce_str="${nonce}",signature="${signature}",timestamp="${timestamp}",serial_no="${MERCHANT_SERIAL_NO}"`,
    nonce,
    timestamp
  }
}

function requestWechatJson(method, urlPath, body) {
  const bodyText = JSON.stringify(body)
  const auth = buildAuthorization(method, urlPath, bodyText)
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: "api.mch.weixin.qq.com",
      path: urlPath,
      method,
      headers: {
        Authorization: auth.authorization,
        Accept: "application/json",
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(bodyText)
      }
    }, (res) => {
      const chunks = []
      res.on("data", (chunk) => chunks.push(chunk))
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8")
        let data = {}
        try {
          data = text ? JSON.parse(text) : {}
        } catch (error) {
          reject(new Error(`Invalid Wechat Pay JSON response: ${error.message}`))
          return
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`Wechat Pay API ${res.statusCode}: ${text}`))
          return
        }
        resolve(data)
      })
    })
    req.on("error", reject)
    req.end(bodyText)
  })
}

function buildRequestPaymentParams(prepayId) {
  const timeStamp = String(Math.floor(Date.now() / 1000))
  const nonceStr = randomNonce()
  const packageValue = `prepay_id=${prepayId}`
  const signMessage = `${WECHAT_APP_ID}\n${timeStamp}\n${nonceStr}\n${packageValue}\n`
  return {
    timeStamp,
    nonceStr,
    package: packageValue,
    signType: "RSA",
    paySign: sign(signMessage)
  }
}

async function createJsapiPayment(order, options = {}) {
  if (PAY_MODE === "mock") {
    return {
      provider: "wechat-pay",
      mode: "development-mock",
      prepayId: `mock-prepay-${order.orderId}`,
      requestPayment: {
        timeStamp: String(Math.floor(Date.now() / 1000)),
        nonceStr: randomNonce(),
        package: `prepay_id=mock-prepay-${order.orderId}`,
        signType: "RSA",
        paySign: "mock-pay-sign"
      },
      note: "当前为开发态支付参数，不可调用真实微信支付。"
    }
  }

  if (PAY_MODE !== "wechat") {
    throw new Error(`Unsupported WECHAT_PAY_MODE: ${PAY_MODE}`)
  }
  if (!WECHAT_APP_ID || !NOTIFY_URL) {
    throw new Error("WECHAT_APP_ID and WECHAT_PAY_NOTIFY_URL are required when WECHAT_PAY_MODE=wechat")
  }
  if (!options.payerOpenid) {
    throw new Error("payerOpenid is required for Wechat JSAPI payment")
  }

  const urlPath = "/v3/pay/transactions/jsapi"
  const response = await requestWechatJson("POST", urlPath, {
    appid: WECHAT_APP_ID,
    mchid: MCH_ID,
    description: order.productName,
    out_trade_no: order.orderId,
    notify_url: NOTIFY_URL,
    amount: {
      total: Number(order.priceCents || 0),
      currency: "CNY"
    },
    payer: {
      openid: options.payerOpenid
    }
  })
  if (!response.prepay_id) {
    throw new Error("Wechat Pay response missing prepay_id")
  }

  return {
    provider: "wechat-pay",
    mode: "wechat",
    prepayId: response.prepay_id,
    requestPayment: buildRequestPaymentParams(response.prepay_id)
  }
}

async function createRefund(order, options = {}) {
  const outRefundNo = options.outRefundNo || `refund-${order.orderId}-${Date.now()}`
  const reason = options.reason || "用户申请退款"
  const refundCents = Number(options.refundCents || order.priceCents || 0)

  if (PAY_MODE === "mock") {
    return {
      provider: "wechat-pay",
      mode: "development-mock",
      outRefundNo,
      refundId: `mock-refund-${Date.now()}`,
      status: "PROCESSING",
      amount: {
        refund: refundCents,
        total: Number(order.priceCents || 0),
        currency: "CNY"
      },
      reason,
      note: "当前为开发态退款受理结果，不会调用真实微信退款。"
    }
  }

  if (PAY_MODE !== "wechat") {
    throw new Error(`Unsupported WECHAT_PAY_MODE: ${PAY_MODE}`)
  }

  const urlPath = "/v3/refund/domestic/refunds"
  const response = await requestWechatJson("POST", urlPath, {
    out_trade_no: order.orderId,
    out_refund_no: outRefundNo,
    reason,
    amount: {
      refund: refundCents,
      total: Number(order.priceCents || 0),
      currency: "CNY"
    }
  })

  return {
    provider: "wechat-pay",
    mode: "wechat",
    outRefundNo,
    refundId: response.refund_id,
    status: response.status || "PROCESSING",
    amount: response.amount,
    reason
  }
}

function getWechatPayClientInfo() {
  return {
    paymentMode: PAY_MODE,
    mchIdConfigured: Boolean(MCH_ID),
    merchantSerialConfigured: Boolean(MERCHANT_SERIAL_NO),
    merchantPrivateKeyConfigured: Boolean(MERCHANT_PRIVATE_KEY),
    notifyUrlConfigured: Boolean(NOTIFY_URL)
  }
}

module.exports = {
  createRefund,
  createJsapiPayment,
  getWechatPayClientInfo
}
