# 院校基础库流程

院校基础库用于把院校级字段合并进推荐数据，例如城市、办学层次、公办/民办、主管部门和院校标签。

## 当前产物

- 模板：`data/raw/school-base/school-base-template.csv`
- 浙江派生基础库：`data/raw/school-base/zhejiang-school-base.derived.csv`
- 教育部官方基础库：`data/raw/school-base/moe-2025-ordinary-schools.normalized.csv`
- 浙江官方合并基础库：`data/raw/school-base/zhejiang-school-base.official-merged.csv`
- 富集结果：`data/generated/zhejiang-2024-2025-enriched.js`
- 富集诊断：`data/generated/zhejiang-2024-2025-enriched.diagnostics.json`

## 当前覆盖

- 教育部官方高校名单：2,919
- 浙江基础库院校数：86
- 匹配教育部名单：83
- 未匹配教育部名单：3
- 富集候选记录：1,787
- 未匹配基础库记录：0
- 办学层次待补：5
- 办学性质待补：5

说明：当前 83 所院校的层次、主管部门、办学性质来自教育部官方名单。3 所未匹配项属于校区、医学院或教学点口径，仍保留浙江省教育考试院录取数据派生状态。

## 命令

从合并数据生成院校基础库草稿：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\build-school-base-from-records.js data\generated\zhejiang-2024-2025-merged.js data\raw\school-base\zhejiang-school-base.derived.csv
```

校验院校基础库：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-school-base.js data\raw\school-base\zhejiang-school-base.derived.csv
```

富集候选推荐库：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\enrich-with-school-base.js data\generated\zhejiang-2024-2025-merged.js data\raw\school-base\zhejiang-school-base.official-merged.csv data\generated\zhejiang-2024-2025-enriched.js data\generated\zhejiang-2024-2025-enriched.diagnostics.json
```

## 教育部名单处理

教育部 2025 年全国高等学校名单是补齐办学层次、主管部门、所在地和民办备注的优先来源：

```text
https://www.moe.gov.cn/jyb_xxgk/s5743/s5744/202506/t20250627_1195683.html
```

下载得到：

```text
data/raw/school-base/moe-2025-ordinary-schools.xls
```

标准化得到：

```text
data/raw/school-base/moe-2025-ordinary-schools.normalized.csv
```

用教育部名单合并浙江基础库：

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\merge-school-base.js data\raw\school-base\zhejiang-school-base.derived.csv data\raw\school-base\moe-2025-ordinary-schools.normalized.csv data\raw\school-base\zhejiang-school-base.official-merged.csv data\raw\school-base\zhejiang-school-base.official-merged.diagnostics.json
```

## 剩余缺口

- 北京航空航天大学（杭州国际校园）
- 浙江大学医学院
- 浙江师范大学（金华职业技术学院教学点）

这些名称是招生录取口径，不完全等同于教育部主名单院校名称。后续应接高校招生章程或浙江省招生计划核验。
