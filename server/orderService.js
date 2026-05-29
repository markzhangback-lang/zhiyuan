const fs = require("fs")
const path = require("path")

const { ROOT } = require("./dataService")
const { getEntity, readCollection, saveEntity } = require("./storageService")
const { createJsapiPayment, createRefund } = require("./wechatPayClient")

const PRODUCTS_PATH = path.join(ROOT, "data", "products.json")
const ORDERS_FILE = "orders.json"

function listProducts() {
  return JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8")).products
}

function getProduct(productId) {
  const product = listProducts().find((item) => item.id === productId)
  if (!product) {
    throw new Error(`Unknown product: ${productId}`)
  }
  return product
}

function createOrderDraft({ productId, reportId, userId }) {
  const product = getProduct(productId)
  const order = {
    orderId: `order-draft-${Date.now()}`,
    productId: product.id,
    productName: product.name,
    userId: userId || null,
    reportId,
    status: "draft",
    priceCents: product.priceCents,
    paymentProvider: "wechat-pay",
    paymentStatus: "not_configured",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    events: [
      {
        type: "created",
        at: new Date().toISOString(),
        note: "订单草稿已创建"
      }
    ],
    note: "当前为订单草稿，尚未接入微信支付商户号、统一下单和支付回调。"
  }
  return saveEntity(ORDERS_FILE, order.orderId, order)
}

function listOrdersByUser(userId) {
  return Object.values(readCollection(ORDERS_FILE))
    .filter((order) => order.userId === userId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

function getOrder(orderId) {
  const order = getEntity(ORDERS_FILE, orderId)
  if (!order) {
    throw new Error(`Order not found: ${orderId}`)
  }
  return order
}

function updateOrderStatus(orderId, nextStatus, options = {}) {
  const order = getOrder(orderId)
  const allowed = {
    draft: ["pending_payment", "cancelled"],
    pending_payment: ["paid", "payment_failed", "cancelled"],
    payment_failed: ["pending_payment", "cancelled"],
    paid: ["refund_requested", "refund_processing"],
    refund_requested: ["refund_processing", "refund_rejected"],
    refund_processing: ["refunded", "refund_failed"],
    refund_failed: ["refund_processing"],
    refund_rejected: [],
    refunded: [],
    cancelled: []
  }
  if (!allowed[order.status] || !allowed[order.status].includes(nextStatus)) {
    throw new Error(`Invalid order status transition: ${order.status} -> ${nextStatus}`)
  }

  const now = new Date().toISOString()
  const next = {
    ...order,
    status: nextStatus,
    paymentStatus: nextStatus === "paid" ? "paid" : nextStatus,
    updatedAt: now,
    events: (order.events || []).concat({
      type: nextStatus,
      at: now,
      note: options.note || ""
    })
  }
  if (nextStatus === "paid") {
    next.paidAt = now
    next.transactionId = options.transactionId || `mock-transaction-${Date.now()}`
  }
  return saveEntity(ORDERS_FILE, orderId, next)
}

function appendOrderEvent(orderId, event) {
  const order = getOrder(orderId)
  const next = {
    ...order,
    updatedAt: new Date().toISOString(),
    events: (order.events || []).concat({
      at: new Date().toISOString(),
      ...event
    })
  }
  return saveEntity(ORDERS_FILE, orderId, next)
}

async function preparePayment(orderId, options = {}) {
  const order = getOrder(orderId)
  if (order.status === "draft") {
    const pending = updateOrderStatus(orderId, "pending_payment", {
      note: "预支付已创建。"
    })
    return {
      order: pending,
      paymentParams: await createJsapiPayment(pending, options)
    }
  }
  if (order.status === "pending_payment") {
    return {
      order,
      paymentParams: await createJsapiPayment(order, options)
    }
  }
  throw new Error(`Order cannot prepare payment from status: ${order.status}`)
}

function markOrderPaid(orderId, payload = {}) {
  const order = getOrder(orderId)
  if (order.status === "paid") {
    return order
  }
  return updateOrderStatus(orderId, "paid", {
    transactionId: payload.transactionId,
    note: payload.note || "开发态支付回调已确认；正式环境必须校验微信回调签名。"
  })
}

function cancelOrder(orderId, payload = {}) {
  const order = getOrder(orderId)
  if (order.status === "paid") {
    throw new Error("Paid order cannot be cancelled")
  }
  if (order.status === "cancelled") {
    return order
  }
  return updateOrderStatus(orderId, "cancelled", {
    note: payload.note || "订单已取消"
  })
}

async function requestRefund(orderId, payload = {}) {
  const order = getOrder(orderId)
  if (order.status !== "paid" && order.status !== "refund_failed") {
    throw new Error(`Order cannot request refund from status: ${order.status}`)
  }
  const requested = order.status === "paid"
    ? updateOrderStatus(orderId, "refund_requested", {
      note: payload.reason || "用户申请退款"
    })
    : order
  const refund = await createRefund(requested, {
    reason: payload.reason,
    refundCents: payload.refundCents
  })
  const processing = requested.status === "refund_requested"
    ? updateOrderStatus(orderId, "refund_processing", {
      note: "退款申请已受理，等待退款结果。"
    })
    : updateOrderStatus(orderId, "refund_processing", {
      note: "重新提交退款申请。"
    })
  const next = {
    ...processing,
    refundStatus: refund.status,
    refundId: refund.refundId,
    outRefundNo: refund.outRefundNo,
    refundAmountCents: refund.amount && refund.amount.refund ? refund.amount.refund : Number(payload.refundCents || processing.priceCents || 0),
    refundReason: refund.reason,
    refundProviderResponse: refund
  }
  return saveEntity(ORDERS_FILE, orderId, next)
}

function markRefunded(orderId, payload = {}) {
  const order = getOrder(orderId)
  if (order.status === "refunded") {
    return order
  }
  if (order.status !== "refund_processing") {
    throw new Error(`Order cannot be marked refunded from status: ${order.status}`)
  }
  const refunded = updateOrderStatus(orderId, "refunded", {
    note: payload.note || "退款已完成。"
  })
  return saveEntity(ORDERS_FILE, orderId, {
    ...refunded,
    refundStatus: "SUCCESS",
    refundedAt: new Date().toISOString()
  })
}

module.exports = {
  appendOrderEvent,
  cancelOrder,
  createOrderDraft,
  getOrder,
  listOrdersByUser,
  listProducts,
  markOrderPaid,
  markRefunded,
  requestRefund,
  preparePayment
}
