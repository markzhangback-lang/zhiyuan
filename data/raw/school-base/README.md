# 院校基础库

院校基础库用于补齐推荐数据里的院校级字段，例如城市、办学层次、公办/民办、主管部门、院校标签等。

## 字段

标准 CSV：

```text
data/raw/school-base/school-base-template.csv
```

字段说明：

- `schoolCode`：招生或教育部院校代码；没有稳定代码时可为空，但必须有 `schoolName`。
- `schoolName`：院校名称。
- `province`：院校所在省份。
- `city`：院校所在地。
- `educationLevel`：本科、专科、本科/专科、待补层次。
- `ownership`：公办、民办、中外合作办学、内地与港澳台地区合作办学、待补性质。
- `authority`：主管部门。
- `tags`：院校标签，用 `|` 分隔。
- `sourceName`：官方来源名称。
- `sourceUrl`：官方来源链接。
- `sourceType`：`official`、`derived` 或 `sample`。
- `sourceNote`：来源和口径说明。

## 来源优先级

1. 教育部全国普通高等学校名单。
2. 省级教育主管部门公布的高校名单。
3. 高校招生章程或本科招生官网。
4. 从官方招生录取文件中抽取的所在地等派生字段。

## 当前策略

当前先从浙江省教育考试院 2024 官方 PDF 解析结果中抽取院校名称和所在地，生成 `derived` 类型基础库草稿。办学层次和办学性质不得猜测，必须等教育部或高校官方来源补齐。
