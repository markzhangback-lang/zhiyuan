const crypto = require("crypto")

const { deleteEntity, getEntity, readCollection, saveEntity } = require("./storageService")
const { exchangeWechatCode } = require("./wechatAuthService")

const USERS_FILE = "users.json"
const SESSIONS_FILE = "sessions.json"
const VOLUNTEERS_FILE = "user-volunteers.json"
const REPORTS_FILE = "reports.json"
const ORDERS_FILE = "orders.json"

function createId(prefix, value) {
  const hash = crypto.createHash("sha256").update(String(value)).digest("hex").slice(0, 16)
  return `${prefix}-${hash}`
}

function createSessionToken(userId, code) {
  return crypto.createHash("sha256").update(`${userId}:${code}:${Date.now()}`).digest("hex")
}

async function loginWithWechatCode({ code, nickname }) {
  const normalizedCode = String(code || "local-dev").trim() || "local-dev"
  const auth = await exchangeWechatCode(normalizedCode)
  const openid = auth.openid
  const userId = createId("user", openid)
  const user = {
    userId,
    openid,
    unionid: auth.unionid,
    nickname: nickname || "微信用户",
    authProvider: auth.authProvider,
    updatedAt: new Date().toISOString()
  }
  const sessionToken = createSessionToken(userId, normalizedCode)
  const session = {
    sessionToken,
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  }

  saveEntity(USERS_FILE, userId, user)
  saveEntity(SESSIONS_FILE, sessionToken, session)

  return {
    user,
    sessionToken,
    note: auth.authProvider === "wechat-code2session"
      ? "当前会话由微信 code2Session 换取 openid 后签发。"
      : "当前为本地开发会话。正式上线需设置 WECHAT_AUTH_MODE=wechat 并配置微信 AppID/AppSecret。"
  }
}

function assertSession(userId, sessionToken) {
  const session = getEntity(SESSIONS_FILE, sessionToken)
  if (!session || session.userId !== userId) {
    throw new Error("Invalid user session")
  }
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    throw new Error("User session expired")
  }
  return session
}

function getVolunteerList(userId) {
  return getEntity(VOLUNTEERS_FILE, userId) || {
    userId,
    items: [],
    updatedAt: null
  }
}

function saveVolunteerItem(userId, item) {
  if (!item || !item.id) {
    throw new Error("Volunteer item id is required")
  }
  const list = getVolunteerList(userId)
  const now = new Date().toISOString()
  const normalizedItem = {
    ...item,
    savedAt: item.savedAt || Date.now(),
    syncedAt: now
  }
  const withoutExisting = list.items.filter((saved) => saved.id !== item.id)
  const next = {
    userId,
    items: withoutExisting.concat(normalizedItem),
    updatedAt: now
  }
  return saveEntity(VOLUNTEERS_FILE, userId, next)
}

function replaceVolunteerList(userId, items) {
  const now = new Date().toISOString()
  const seen = new Set()
  const normalizedItems = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || !item.id || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  }).map((item) => ({
    ...item,
    savedAt: item.savedAt || Date.now(),
    syncedAt: now
  }))
  return saveEntity(VOLUNTEERS_FILE, userId, {
    userId,
    items: normalizedItems,
    updatedAt: now
  })
}

function removeVolunteerItem(userId, itemId) {
  const list = getVolunteerList(userId)
  const next = {
    userId,
    items: list.items.filter((item) => item.id !== itemId),
    updatedAt: new Date().toISOString()
  }
  return saveEntity(VOLUNTEERS_FILE, userId, next)
}

function listUserSessions(userId) {
  const sessions = readCollection(SESSIONS_FILE)
  return Object.values(sessions).filter((session) => session.userId === userId)
}

function exportUserData(userId) {
  const user = getEntity(USERS_FILE, userId)
  if (!user) {
    throw new Error(`User not found: ${userId}`)
  }
  const reports = Object.values(readCollection(REPORTS_FILE))
    .filter((report) => report.userId === userId)
    .map((report) => ({
      reportId: report.reportId,
      generatedAt: report.generatedAt,
      datasetId: report.datasetId,
      query: report.query,
      summary: report.summary,
      payment: report.payment
    }))
  const orders = Object.values(readCollection(ORDERS_FILE))
    .filter((order) => order.userId === userId)
    .map((order) => ({
      orderId: order.orderId,
      reportId: order.reportId,
      productId: order.productId,
      productName: order.productName,
      status: order.status,
      paymentStatus: order.paymentStatus,
      priceCents: order.priceCents,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt
    }))
  return {
    exportedAt: new Date().toISOString(),
    user,
    volunteerList: getVolunteerList(userId),
    reports,
    orders,
    sessions: listUserSessions(userId).map((session) => ({
      sessionTokenTail: session.sessionToken.slice(-8),
      createdAt: session.createdAt,
      expiresAt: session.expiresAt
    })),
    note: "当前导出范围包含账号、志愿表、报告摘要、订单摘要和会话摘要。支付、审计等依法需保留记录应在正式环境单独说明。"
  }
}

function deleteUserData(userId) {
  const sessions = listUserSessions(userId)
  const reports = Object.values(readCollection(REPORTS_FILE)).filter((report) => report.userId === userId)
  const orders = Object.values(readCollection(ORDERS_FILE)).filter((order) => order.userId === userId)
  sessions.forEach((session) => deleteEntity(SESSIONS_FILE, session.sessionToken))
  reports.forEach((report) => deleteEntity(REPORTS_FILE, report.reportId))
  orders.forEach((order) => saveEntity(ORDERS_FILE, order.orderId, {
    ...order,
    userId: null,
    privacyDeletedAt: new Date().toISOString(),
    privacyDeleteNote: "用户删除账号数据后，订单保留业务和支付状态，已解除用户归属。"
  }))
  deleteEntity(VOLUNTEERS_FILE, userId)
  deleteEntity(USERS_FILE, userId)
  return {
    userId,
    deletedAt: new Date().toISOString(),
    deleted: {
      user: true,
      volunteerList: true,
      reports: reports.length,
      ordersDetached: orders.length,
      sessions: sessions.length
    },
    note: "已删除当前开发存储中的账号、志愿表、报告和会话；订单保留业务状态但已解除用户归属。正式环境需按隐私政策和财务合规规则处理。"
  }
}

module.exports = {
  assertSession,
  deleteUserData,
  exportUserData,
  getVolunteerList,
  loginWithWechatCode,
  removeVolunteerItem,
  replaceVolunteerList,
  saveVolunteerItem
}
