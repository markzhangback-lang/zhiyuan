# 用户与志愿表同步

本文件补齐上线前的用户与志愿表能力。目标是让收藏志愿不只保存在本机，而是能同步到后端账号。

## 当前已完成

- 登录占位接口：`POST /api/auth/wechat-login`
- 用户志愿表接口：
  - `GET /api/users/:userId/volunteers`
  - `POST /api/users/:userId/volunteers`
  - `PUT /api/users/:userId/volunteers`
  - `DELETE /api/users/:userId/volunteers/:itemId`
- 用户数据接口：
  - `GET /api/users/:userId/export`
  - `DELETE /api/users/:userId`
- 用户报告/订单接口：
  - `GET /api/users/:userId/reports`
  - `GET /api/users/:userId/orders`
- 小程序收藏时会异步同步到后端。
- 志愿表页打开时会合并本机和后端志愿表。
- 后端不可用时，小程序继续使用本机志愿表。
- 我的页支持查看账号报告/订单数量、复制账号数据导出摘要，并删除开发后端中的账号、志愿表和会话。
- 删除账号数据时会删除账号、志愿表、报告和会话；订单保留业务状态但解除用户归属，避免影响支付/审计类记录。

## 当前实现边界

当前默认登录模式是本地开发占位：`WECHAT_AUTH_MODE=mock` 时，后端根据前端传入的 `code` 生成 mock openid 和 session，数据临时保存在 `.runtime/`。

正式上线前必须替换为：

- 小程序端 `wx.login` 获取临时 code。
- 服务端设置 `WECHAT_AUTH_MODE=wechat`，并配置 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`。
- 服务端调用微信 `jscode2session` 换取 openid/session_key。
- 服务端签发自有 session，并设置过期、刷新和吊销策略。
- 用户、志愿表、订单、报告迁移到正式数据库。
- 所有用户接口校验 session 与用户归属。
- 数据导出与删除需要纳入正式隐私政策，并明确哪些订单、支付、审计记录因合规要求需要保留。

## 数据合并规则

小程序志愿表页会按 `id` 合并本机和后端记录，同一条志愿保留 `savedAt` 较新的记录，再按收藏时间升序展示。

## 存储配置

当前业务存储通过 `server/storageService.js` 收口：

```text
STORAGE_DRIVER=file
# 或 STORAGE_DRIVER=jsonl
RUNTIME_DIR=.runtime
```

当前支持：

- `file`：每个集合一个 JSON 文件，方便查看和调试。
- `jsonl`：每个集合一个追加日志文件，按 `set/delete` 事件回放成当前状态，更适合开发态保留操作痕迹。

后续接正式数据库时，应保持 `getEntity/saveEntity/readCollection/deleteEntity` 等接口不变，把 driver 替换为数据库实现。
