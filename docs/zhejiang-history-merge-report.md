# 浙江 2024-2025 历史数据合并报告

## 输入

- 2024 专业录取情况：`data/generated/zhejiang-2024-admission-book.zhejiang.js`
- 2025 普通类第一段投档线：`data/generated/zhejiang-2025-admission-lines.js`

## 输出

- 合并数据模块：`data/generated/zhejiang-2024-2025-merged.js`
- 诊断文件：`data/generated/zhejiang-2024-2025-merged.diagnostics.json`

## 合并规则

按以下键匹配：

- 学校代码
- 标准化后的专业名称

专业名称标准化会去除空格、部分中文标点，并统一中英文括号。

## 结果

- 2024 输入记录：2,395
- 2025 输入记录：16,565
- 成功合并：1,787
- 2025 未匹配：14,774
- 2025 多匹配歧义：4

未匹配数量较高的主要原因：当前 2024 只解析了浙江院校段，而 2025 投档线覆盖所有在浙江招生的院校。

## 当前定位

这是“候选推荐库”，尚不能直接作为正式推荐库，原因：

- 尚未解析 2024 PDF 中外省院校段。
- 尚未接入 2023 同口径数据。
- 尚未补齐院校层次、办学性质、学费等院校基础字段。

## 已验证命令

```powershell
& 'C:\Users\Mark\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' scripts\validate-data.js data\generated\zhejiang-2024-2025-merged.js
```

验证结果：

```text
data ok: 1787 college records
```
