# 官方数据导入流程

本流程用于第 2 阶段：补管理后台和数据导入。目标是每年数据更新可维护，不靠程序员手改小程序代码。

## 当前导入链路

```text
官方来源
  ↓
原始 PDF / 网页 / Excel
  ↓
标准 CSV
  ↓
scripts/import-official-csv.js
  ↓
data/generated/*.js
  ↓
scripts/validate-data.js
  ↓
小程序推荐数据
```

## 标准 CSV 模板

模板文件：

```text
data/raw/templates/official-admissions-template.csv
```

字段说明见：

```text
data/raw/README.md
```

## 下载官方附件

官方来源登记在：

```text
data/import-manifest.json
```

下载已登记的官方附件：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\fetch-official-source.js zhejiang-2025-admission-lines
```

下载成功后会生成原始附件和对应 `.meta.json`，元数据包含 `sourceUrl`、`downloadUrl`、`fetchedAt`、`byteLength` 和 `sha256`。

## 将官方 XLS 转为 CSV

浙江省教育考试院 2025 投档线附件是旧版 `.xls` 二进制文件。当前本地转换脚本优先使用 Windows Excel COM：

```powershell
powershell -ExecutionPolicy Bypass -File scripts\convert-xls-to-csv.ps1 -InputPath data\raw\zhejiang\2025-admission-lines.xls -OutputPath data\raw\zhejiang\2025-admission-lines.extracted.csv
```

转换后可检查前几行：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\inspect-csv.js data\raw\zhejiang\2025-admission-lines.extracted.csv
```

如果检查结果出现乱码，先转成 UTF-8：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' scripts\normalize-csv-encoding.py data\raw\zhejiang\2025-admission-lines.extracted.csv data\raw\zhejiang\2025-admission-lines.extracted.utf8.csv
```

注意：`*.extracted.csv` 是从官方附件直接转出的原始表格，不等同于可入库的标准 CSV。入库前仍需整理到 `official-admissions-template.csv` 的字段结构。

## 浙江 2025 投档线标准化

浙江 2025 投档线原表字段为：学校代号、学校名称、专业代号、专业名称、计划数、分数线、位次。

该表缺少选考科目、城市、院校层次、学费等字段，因此只能先进入“官方事实表”，不能直接作为完整推荐库使用：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\normalize-zhejiang-2025-lines.js data\raw\zhejiang\2025-admission-lines.extracted.utf8.csv data\generated\zhejiang-2025-admission-lines.js
```

校验：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js data\generated\zhejiang-2025-admission-lines.js
```

## 浙江 2024 PDF 文本解析

抽取 PDF 文本：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' scripts\extract-pdf-text.py data\raw\zhejiang\2024-admission-book.pdf data\raw\zhejiang\2024-admission-book.zhejiang-pages.txt --max-pages 70
```

解析浙江院校段：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\normalize-zhejiang-2024-book-text.js data\raw\zhejiang\2024-admission-book.zhejiang-pages.txt data\generated\zhejiang-2024-admission-book.zhejiang.js data\generated\zhejiang-2024-admission-book.diagnostics.json
```

合并 2024 与 2025 历史：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\merge-zhejiang-history.js data\generated\zhejiang-2024-admission-book.zhejiang.js data\generated\zhejiang-2025-admission-lines.js data\generated\zhejiang-2024-2025-merged.js data\generated\zhejiang-2024-2025-merged.diagnostics.json
```

## 院校基础库富集

详见 [school-base-workflow.md](school-base-workflow.md)。当前先从浙江官方录取数据派生院校名称和所在地，后续再接教育部全国高校名单补齐办学层次、主管部门和民办备注。

## 发布数据集

数据后台通过 `data/import-manifest.json` 的 `activeDataset` 控制后端默认推荐数据集。当前发布数据集为：

```text
zhejiang-2024-2025-enriched
```

后台发布接口：

```text
POST /api/datasets/:datasetId/publish
```

小程序端如果不指定 `datasetId`，后端会使用当前发布数据集。

## 导入命令

示例：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\import-official-csv.js data\raw\templates\official-admissions-template.csv data\generated\official-colleges.demo.js
```

## 校验命令

校验当前小程序内置数据：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js
```

校验导入生成的数据：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js data\generated\official-colleges.demo.js
```

## 官方数据要求

- 每条正式数据必须有 `sourceUrl`。
- `sourceType` 正式数据使用 `official`。
- `sourceName` 必须写明官方机构或高校招生官网。
- `sourceNote` 需要说明数据口径，例如“浙江普通类第一段平行投档分数线”。
- 新高考改革前后的数据不能混算，必须在省份规则里区分。

## 后续管理后台形态

管理后台应提供：

- 官方来源登记。
- 原始文件上传。
- CSV 字段预览。
- 导入前校验。
- 数据版本发布。
- 回滚到上一版本。
- 每条推荐结果可追溯到来源链接。
