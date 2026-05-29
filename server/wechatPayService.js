const crypto = require("crypto")

const { markOrderPaid } = require("./orderService")
const { saveEntity } = require("./storageService")

const CALLBACKS_FILE = "wechat-pay-callbacks.json"
const CALLBACK_MODE = process.env.WECHAT_PAY_CALLBACK_MODE || "mock"
const PLATFORM_PUBLIC_KEY = process.env.WECHAT_PAY_PLATFORM_PUBLIC_KEY || ""
const API_V3_KEY = process.env.WECHAT_PAY_API_V3_KEY || ""

function getHeader(headers, name) {
  const lowerName = name.toLowerCase()
  return headers[lowerName] || headers[name] || ""
}

function verifySignature(headers, rawBody) {
  if (CALLBACK_MODE === "mock") {
    return true
  }
  if (CALLBACK_MODE !== "wechat") {
    throw new Error(`Unsupported WECHAT_PAY_CALLBACK_MODE: ${CALLBACK_MODE}`)
  }
  if (!PLATFORM_PUBLIC_KEY) {
    throw new Error("WECHAT_PAY_PLATFORM_PUBLIC_KEY is required when WECHAT_PAY_CALLBACK_MODE=wechat")
  }

  const timestamp = getHeader(headers, "wechatpay-timestamp")
  const nonce = getHeader(headers, "wechatpay-nonce")
  const signature = getHeader(headers, "wechatpay-signature")
  if (!timestamp || !nonce || !signature) {
    throw new Error("Wechat Pay callback signature headers are missing")
  }

  const message = `${timestamp}\n${nonce}\n${rawBody}\n`
  const verifier = crypto.createVerify("RSA-SHA256")
  verifier.update(message)
  verifier.end()
  const publicKey = PLATFORM_PUBLIC_KEY.replace(/\\n/g, "\n")
  const ok = verifier.verify(publicKey, signature, "base64")
  if (!ok) {
    throw new Error("Wechat Pay callback signature verification failed")
  }
  return true
}

function decryptResource(resource) {
  if (!resource || !resource.ciphertext) {
    return null
  }
  if (CALLBACK_MODE === "mock" && resource.plaintext) {
    return resource.plaintext
  }
  if (!API_V3_KEY) {
    throw new Error("WECHAT_PAY_API_V3_KEY is required to decrypt callback resource")
  }

  const ciphertext = Buffer.from(resource.ciphertext, "base64")
  const authTag = ciphertext.slice(ciphertext.length - 16)
  const encrypted = ciphertext.slice(0, ciphertext.length - 16)
  const decipher = crypto.createDecipheriv("aes-256-gcm", API_V3_KEY, resource.nonce)
  if (resource.associated_data) {
    decipher.setAAD(Buffer.from(resource.associated_data))
  }
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8")
  return JSON.parse(decrypted)
}

function parseNotification(rawBody) {
  const payload = JSON.parse(rawBody || "{}")
  if (payload.resource) {
    const decrypted = decryptResource(payload.resource)
    return {
      payload,
      transaction: decrypted
    }
  }
  return {
    payload,
    transaction: payload
  }
}

function getOrderIdFromTransaction(transaction) {
  return transaction.out_trade_no || transaction.orderId || transaction.order_id
}

function handleWechatPayCallback({ headers, rawBody }) {
  verifySignature(headers, rawBody)
  const { payload, transaction } = parseNotification(rawBody)
  const orderId = getOrderIdFromTransaction(transaction || {})
  if (!orderId) {
    throw new Error("Wechat Pay callback missing out_trade_no")
  }

  const eventId = payload.id || `wechat-pay-callback-${Date.now()}`
  saveEntity(CALLBACKS_FILE, eventId, {
    eventId,
    orderId,
    eventType: payload.event_type || payload.trade_state || "unknown",
    receivedAt: new Date().toISOString(),
    mode: CALLBACK_MODE,
    transaction
  })

  if (transaction.trade_state && transaction.trade_state !== "SUCCESS") {
    return {
      orderId,
      handled: false,
      reason: `trade_state=${transaction.trade_state}`
    }
  }

  const order = markOrderPaid(orderId, {
    transactionId: transaction.transaction_id || transaction.transactionId,
    note: CALLBACK_MODE === "wechat"
      ? "微信支付回调验签通过，订单已确认支付。"
      : "开发态微信支付回调已处理。"
  })
  return {
    orderId,
    handled: true,
    order
  }
}

function getWechatPayInfo() {
  return {
    callbackMode: CALLBACK_MODE,
    platformPublicKeyConfigured: Boolean(PLATFORM_PUBLIC_KEY),
    apiV3KeyConfigured: Boolean(API_V3_KEY)
  }
}

module.exports = {
  getWechatPayInfo,
  handleWechatPayCallback
}
