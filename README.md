# 高考志愿填报小程序

微信原生小程序 MVP，用于验证“按省份、选科、分数、位次和专业方向生成冲稳保推荐”的核心流程。

## 当前功能

- 志愿测算：输入省份、选科、分数、位次、专业方向。
- 推荐结果：按冲、稳、保展示院校专业组。
- 志愿表：收藏推荐项，形成本机志愿草案。
- 账号同步：志愿表可同步到本地后端开发账号，后端不可用时保留本机回退。
- 报告：生成可解释的志愿方案，支持分享文案和 Markdown 正文复制。
- 顾问：基于结构化推荐结果回答问题，并展示证据项和回答边界。
- 我的：展示账号状态、数据来源、免责声明、隐私说明和缓存清理。
- 数据：已接入浙江官方录取数据导入链路，当前默认数据集为 `zhejiang-2024-2025-enriched`。
- 推荐规则：以位次为核心，结合近三年位次波动和选科硬约束。

## 运行方式

1. 打开微信开发者工具。
2. 导入本目录：`C:\Users\Mark\Documents\高考志愿填报小程序`。
3. AppID 可先使用测试号或继续使用 `touristappid` 体验。
4. 编译后从“测算”页输入条件。

后端环境变量示例见 [.env.example](.env.example)。本地开发默认使用文件存储和 mock 微信登录；正式上线前需要配置微信 `jscode2session` 和数据库存储。

## 目录结构

```text
.
├── app.js
├── app.json
├── app.wxss
├── data
│   └── sampleData.js
├── docs
│   └── product-plan.md
├── pages
│   ├── index
│   ├── results
│   └── saved
├── project.config.json
├── sitemap.json
└── utils
    ├── recommendation.js
    └── storage.js
```

## 推荐规则

当前规则在 `utils/recommendation.js`：

- 只推荐同省份数据。
- 选科要求不匹配则过滤。
- 专业方向按专业组、专业名称和标签做关键词匹配。
- 以近三年录取位次平均值作为目标位次。
- 按用户位次和目标位次差距分为冲、稳、保。

这不是最终录取预测模型，只是 MVP 的可解释规则。正式上线前需要接入权威招生计划、投档线、一分一段表，并按省份维护规则。

## 数据校验

当前样例数据带有 `sourceName`、`sourceType`、`sourceUrl`、`dataYear`、`sourceNote` 等来源字段。接入真实官方数据后，`sourceType` 不应再是 `sample`，且必须提供官方 `sourceUrl`。

运行校验：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js
```

官方数据导入流程见 [docs/data-import-workflow.md](docs/data-import-workflow.md)。

浙江 2025 官方投档线首批导入结果见 [docs/zhejiang-2025-import-report.md](docs/zhejiang-2025-import-report.md)。

浙江 2024 官方录取情况解析见 [docs/zhejiang-2024-import-report.md](docs/zhejiang-2024-import-report.md)，两年历史合并结果见 [docs/zhejiang-history-merge-report.md](docs/zhejiang-history-merge-report.md)。

本地管理后端和数据后台雏形见 [docs/admin-backend.md](docs/admin-backend.md)。

院校基础库与富集流程见 [docs/school-base-workflow.md](docs/school-base-workflow.md)。

当前后端默认推荐数据集为 `zhejiang-2024-2025-enriched`，由 [data/import-manifest.json](data/import-manifest.json) 的 `activeDataset` 控制。

报告与付费预留能力见 [docs/report-and-payment-plan.md](docs/report-and-payment-plan.md)。

结构化 AI 顾问规划见 [docs/ai-advisor-plan.md](docs/ai-advisor-plan.md)。

扩省规则与准入门槛见 [docs/province-expansion-plan.md](docs/province-expansion-plan.md)。

用户与志愿表同步见 [docs/user-volunteer-sync.md](docs/user-volunteer-sync.md)。

微信上架清单见 [docs/wechat-release-checklist.md](docs/wechat-release-checklist.md)。

## 下一步

- 扩展更多省份，逐省整理规则和官方数据源。
- 增加用户登录、云端志愿表和正式订单状态。
- 接入微信支付商户能力和支付回调。
- 增加隐私协议、免责声明、客服入口和提审资料。

真实数据采集必须遵循 [docs/official-data-sources.md](docs/official-data-sources.md)，优先使用省级教育考试院和高校招生官网。

项目长期落地节奏记录在 [docs/project-memory.md](docs/project-memory.md)。
