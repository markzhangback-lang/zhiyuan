# 浙江 2024 官方录取情况导入报告

## 来源

- 来源机构：浙江省教育考试院
- 官方文件：`https://www.zjzs.net/attach/0/a9189771c9514010accbac9b2699af95.pdf`
- 数据名称：浙江省普通高校招生投档及专业录取情况（2024 年）
- 原始附件：`data/raw/zhejiang/2024-admission-book.pdf`
- 元数据：`data/raw/zhejiang/2024-admission-book.pdf.meta.json`
- SHA-256：`18a03717b61ae3b318d2c81a9e6aa47bd085d2ef986989c6762f8bb26d5a55b8`

## 处理结果

- 文本抽取样本：`data/raw/zhejiang/2024-admission-book.sample.txt`
- 浙江段文本：`data/raw/zhejiang/2024-admission-book.zhejiang-pages.txt`
- 生成数据模块：`data/generated/zhejiang-2024-admission-book.zhejiang.js`
- 诊断文件：`data/generated/zhejiang-2024-admission-book.diagnostics.json`
- 解析院校数：104
- 有效专业记录：2,395
- 跳过疑似专业行：641

## 字段口径

PDF 文本可解析字段：

- 院校代码
- 院校名称
- 所在地
- 专业名称
- 选考科目范围要求
- 录取人数
- 学制
- 平均分
- 最低分
- 位次

## 当前范围

当前仅解析普通类平行投档的浙江院校段，作为合并 2025 投档线的第一批历史数据。PDF 目录中还包括北京、天津、河北等外省院校段，后续可以用同一脚本继续扩大解析范围。

## 已验证命令

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js data\generated\zhejiang-2024-admission-book.zhejiang.js
```

验证结果：

```text
data ok: 2395 college records
```
