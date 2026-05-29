# 浙江 2025 官方投档线导入报告

## 来源

- 来源机构：浙江省教育考试院
- 官方页面：`https://www.zjzs.net/art/2025/7/21/art_155_11451.html`
- 数据名称：浙江省 2025 年普通高校招生普通类第一段平行投档分数线表
- 原始附件：`data/raw/zhejiang/2025-admission-lines.xls`
- 元数据：`data/raw/zhejiang/2025-admission-lines.xls.meta.json`
- SHA-256：`fb48d5cdb84bfd43e334a57afba57e1fca4763d3065bc7f6d1030af47efe99ad`

## 处理结果

- Excel COM 导出：`data/raw/zhejiang/2025-admission-lines.extracted.csv`
- UTF-8 标准化：`data/raw/zhejiang/2025-admission-lines.extracted.utf8.csv`
- 生成数据模块：`data/generated/zhejiang-2025-admission-lines.js`
- 有效记录数：16,565
- 覆盖院校数：1,183
- 跳过记录数：1,325

跳过原因：原始表中部分行没有有效位次，不能进入推荐计算。

## 字段口径

官方原表字段：

- 学校代号
- 学校名称
- 专业代号
- 专业名称
- 计划数
- 分数线
- 位次

标准化后增加：

- `sourceName`
- `sourceUrl`
- `sourceType`
- `sourceNote`
- `dataYear`
- `schoolCode`
- `majorCode`

## 当前限制

这份数据暂时不能直接替换小程序推荐库，原因：

- 原表不含选考科目要求。
- 原表不含城市、院校层次、办学性质、学费。
- 当前只有 2025 单年投档数据，尚未合并 2024/2023 历史位次。

当前定位是“官方投档线事实表”，后续需要与招生计划、选科要求、院校基础库、历史录取数据合并后，再进入正式推荐库。

## 已验证命令

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js data\generated\zhejiang-2025-admission-lines.js
```

验证结果：

```text
data ok: 16565 college records
```

## 抽查命令

按院校或专业关键词查询生成数据：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\query-generated-data.js data\generated\zhejiang-2025-admission-lines.js 浙江大学 5
```
