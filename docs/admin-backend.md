# 本地管理后端

本地管理后端用于第 2 阶段：补管理后台和数据导入。当前不依赖 npm 包，直接使用 Node.js 内置 `http` 模块。

## 启动

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' server\server.js
```

默认地址：

```text
http://127.0.0.1:8787
```

如果 `8787` 被占用，可以指定其他端口：

```powershell
$env:PORT='8791'; & 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' server\server.js
```

管理页：

```text
http://127.0.0.1:8787/admin
```

## API

健康检查：

```text
GET /api/health
```

导入清单：

```text
GET /api/import-manifest
```

省份规则：

```text
GET /api/province-rules
GET /api/province-rules/:province
GET /api/province-readiness
```

扩省前先维护省份规则档案，避免把浙江规则直接复制到其他省份。
`/api/province-readiness` 会按省份汇总规则、正式推荐数据集、控制线、分段表、投档/录取明细和官方来源，区分 `mvp-ready`、`release-ready` 与 `not-ready`。

事实表：

```text
GET /api/fact-tables
GET /api/fact-tables/:sourceId
GET /api/score-segment-review-status
```

事实表用于控制线、分段表等“不能直接产生推荐但必须可追溯”的官方数据。目前已接入 `sichuan-2025-control-lines`。
`/api/score-segment-review-status` 用于查看四川分段表图片复核进度、剩余图片数、已复核分数范围和下一张待复核图片。

数据集统计：

```text
GET /api/datasets/:datasetId/stats
```

当前发布数据集：

```text
GET /api/active-dataset
```

发布某个数据集：

```text
POST /api/datasets/:datasetId/publish
```

数据抽查：

```text
GET /api/datasets/:datasetId/query?keyword=浙江大学&limit=20
```

推荐接口：

```text
POST /api/recommendations
```

结构化顾问接口：

```text
POST /api/advisor
```

顾问只基于请求中的查询条件、推荐结果或当前数据集生成回答，并返回 `evidence` 与 `limitations`，用于约束后续 AI 顾问不凭空编造。

报告接口：

```text
POST /api/reports
GET /api/reports/:reportId
GET /api/reports/:reportId/export?format=text|markdown
GET /api/reports/:reportId/share-summary
```

`POST /api/reports` 会生成报告并临时留档到 `.runtime/reports.json`。后续接口用于查询报告、导出纯文本或 Markdown、生成小程序分享文案。

产品列表：

```text
GET /api/products
```

登录与用户志愿表：

```text
POST /api/auth/wechat-login
GET /api/users/:userId/volunteers
POST /api/users/:userId/volunteers
PUT /api/users/:userId/volunteers
DELETE /api/users/:userId/volunteers/:itemId
GET /api/users/:userId/export
DELETE /api/users/:userId
GET /api/users/:userId/reports
GET /api/users/:userId/orders
```

当前为开发占位登录，使用 Bearer session 访问用户志愿表。正式上线前需要替换为微信 `code2Session` 和数据库存储。

环境变量：

```text
WECHAT_AUTH_MODE=mock|wechat
WECHAT_APP_ID=
WECHAT_APP_SECRET=
WECHAT_PAY_CALLBACK_MODE=mock|wechat
WECHAT_PAY_MODE=mock|wechat
WECHAT_PAY_PLATFORM_PUBLIC_KEY=
WECHAT_PAY_API_V3_KEY=
WECHAT_PAY_MCH_ID=
WECHAT_PAY_MERCHANT_SERIAL_NO=
WECHAT_PAY_MERCHANT_PRIVATE_KEY=
WECHAT_PAY_NOTIFY_URL=
STORAGE_DRIVER=file|jsonl
RUNTIME_DIR=.runtime
```

`WECHAT_AUTH_MODE=wechat` 时，后端会调用微信官方 `jscode2session`；默认 `mock` 只用于本地开发。

订单草稿：

```text
POST /api/orders/draft
GET /api/orders/:orderId
POST /api/orders/:orderId/prepare-payment
POST /api/orders/:orderId/mock-paid
POST /api/orders/:orderId/cancel
POST /api/orders/:orderId/refund
POST /api/orders/:orderId/mock-refunded
POST /api/payments/wechat/notify
```

当前可创建、查询和模拟订单状态流转，但不触发真实支付；订单草稿临时存储在 `.runtime/orders.json`。正式环境必须用微信支付回调验签替换 `mock-paid`。

任务列表：

```text
GET /api/tasks
```

运行任务：

```text
POST /api/tasks/:taskId/run
```

请求示例：

```json
{
  "datasetId": "sample-2025",
  "province": "浙江",
  "subject": "物理+化学",
  "score": 612,
  "rank": 22000,
  "interest": "工科",
  "limit": 10
}
```

小程序端默认会请求：

```text
http://127.0.0.1:8791/api/recommendations
```

配置文件：

```text
utils/config.js
```

如果后端不可用，小程序会自动回退到本地推荐规则，并在推荐结果页显示“本地规则回退”。

当 `utils/config.js` 中 `recommendationDatasetId` 为空字符串时，小程序推荐请求不指定数据集，由后端使用 `data/import-manifest.json` 中的 `activeDataset`。

## 冒烟测试

启动服务后运行：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\smoke-admin-api.js
```

如果服务使用了自定义端口，测试脚本也要使用相同端口：

```powershell
$env:PORT='8791'; & 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\smoke-admin-api.js
```

预期输出包含：

```text
"health": true
```

## 当前限制

- 这是本地管理后台雏形，尚未加入登录鉴权。
- 当前只读查看导入状态、数据统计、关键词抽查和推荐接口验证。
- 导入状态卡片会显示下一步动作和阻塞缺口，方便按数据源逐项推进。
- 导入任务可以在后台触发，当前任务在服务端同步执行并返回 stdout/stderr，日志写入 `.runtime/tasks/`。
- 当前任务包含教育部高校名单标准化、浙江院校基础库官方合并、浙江候选推荐库富集。
- 后续需要把长任务改成队列、加运行中状态轮询、失败重试和权限控制。
