# 原始官方数据目录

这里放从省级教育考试院、高校招生官网等官方来源取得的原始数据和标准化 CSV。

## 目录约定

```text
data/raw/
├── templates/
│   └── official-admissions-template.csv
├── zhejiang/
│   ├── 2025-admission-lines.xls
│   ├── 2025-admission-lines.xls.meta.json
│   └── 2025-admission-lines.csv
└── sichuan/
    └── 2025-control-lines.csv
```

## 处理规则

- 原始 PDF、网页附件、Excel 文件需要保存到对应省份目录。
- 从官方文件整理出的标准 CSV 必须保留来源信息。
- 正式数据入库前必须运行 `scripts/validate-data.js`。
- 第三方整理数据不能放入正式目录，只能用于辅助比对。
- 原始附件下载后会生成 `.meta.json`，记录来源、下载时间、文件大小和 SHA-256。

## 标准 CSV

招生录取类数据使用 `templates/official-admissions-template.csv` 的字段。

必要字段：

- `id`
- `province`
- `name`
- `city`
- `level`
- `ownership`
- `group`
- `major`
- `subjectRequirement`
- `batch`
- `tuition`
- `planCount`
- `rank2023`
- `rank2024`
- `rank2025`
- `score2023`
- `score2024`
- `score2025`
- `tags`
- `dataYear`
- `sourceName`
- `sourceUrl`
- `sourceType`
- `sourceNote`
