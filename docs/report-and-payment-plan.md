# 报告与付费能力

本文件对应第 3 阶段：做报告和付费。目标是生成可分享、可下载、可解释的志愿方案。

## 当前已完成

- 后端报告接口：`POST /api/reports`
- 小程序报告页：`pages/report/report`
- 报告内容：
  - 查询条件
  - 冲稳保数量
  - 总体结论
  - 风险分布说明
  - 数据来源说明
  - 重点推荐解释
  - 风险提示
- 产品配置：`data/products.json`
- 订单草稿接口：`POST /api/orders/draft`
- 开发态预支付接口：`POST /api/orders/:orderId/prepare-payment`
- 开发态支付确认接口：`POST /api/orders/:orderId/mock-paid`
- 订单取消接口：`POST /api/orders/:orderId/cancel`
- 退款申请接口：`POST /api/orders/:orderId/refund`
- 开发态退款完成接口：`POST /api/orders/:orderId/mock-refunded`
- 微信支付通知入口：`POST /api/payments/wechat/notify`
- 报告留档接口：`GET /api/reports/:reportId`
- 报告导出接口：`GET /api/reports/:reportId/export?format=text|markdown`
- 分享文案接口：`GET /api/reports/:reportId/share-summary`
- 订单查询接口：`GET /api/orders/:orderId`
- 小程序报告页已支持复制分享文案、复制 Markdown 报告正文、刷新订单状态。

## 当前产品

```text
volunteer-report-basic
```

状态：`preview`

当前价格：0 元

说明：当前只生成预览版报告，不触发真实微信支付。后端已有开发态订单状态机，可模拟 `draft -> pending_payment -> paid`，并有微信支付 JSAPI 下单、通知验签/解密骨架。正式接入微信支付时复用状态流转并替换支付配置。

## 统一下单

当前配置项：

```text
WECHAT_PAY_MODE=mock|wechat
WECHAT_PAY_MCH_ID=
WECHAT_PAY_MERCHANT_SERIAL_NO=
WECHAT_PAY_MERCHANT_PRIVATE_KEY=
WECHAT_PAY_NOTIFY_URL=
```

- `mock`：返回开发态 `requestPayment` 参数，用于小程序和后端烟测。
- `wechat`：请求微信支付 v3 JSAPI 下单接口，生成 `wx.requestPayment` 所需的 `timeStamp`、`nonceStr`、`package`、`signType`、`paySign`。
- JSAPI 下单需要用户 openid，因此小程序会优先携带当前 session 创建预支付。

## 退款与售后

当前订单状态机支持：

```text
paid -> refund_requested -> refund_processing -> refunded
refund_processing -> refund_failed
refund_failed -> refund_processing
```

本地 `WECHAT_PAY_MODE=mock` 时，退款申请返回开发态受理结果；正式 `wechat` 模式按微信支付 v3 退款接口 `/v3/refund/domestic/refunds` 提交退款。退款申请成功只代表微信受理，最终退款成功仍需后续查询或退款通知确认。

## 微信支付回调

当前配置项：

```text
WECHAT_PAY_CALLBACK_MODE=mock|wechat
WECHAT_PAY_PLATFORM_PUBLIC_KEY=
WECHAT_PAY_API_V3_KEY=
```

- `mock`：本地开发模式，不校验签名，不解密真实 resource。
- `wechat`：按微信支付 API v3 通知头组装验签消息，使用平台公钥验签；如果通知包含加密 `resource`，使用 API v3 key 解密。

回调处理规则：

- 只有验签通过后才能更新订单。
- 只有 `trade_state=SUCCESS` 才确认支付。
- `out_trade_no` 必须对应本系统订单号。
- 重复支付成功通知按幂等处理，已支付订单不会再次报错。

## 后续付费接入

微信支付正式接入前需要：

- 小程序主体和商户号。
- 服务类目和支付权限。
- 后端统一下单接口。
- 支付回调验签联调。
- 订单状态机中的支付确认必须只接受通过验签的微信回调。
- 订单状态持久化到正式数据库，并替换当前 `STORAGE_DRIVER=file` 本地文件存储。
- 退款结果查询或退款通知回调。
- 客服规则。

## 免责声明

报告必须展示：

- 推荐结果仅供参考，不构成录取承诺。
- 最终志愿填报以省教育考试院招生计划、投档规则、高校招生章程为准。
- 数据缺失项必须显式提示。
