# 官方数据源与采集规范

本项目凡涉及真实高考数据，优先使用省级教育考试院、教育主管部门、高校招生官网等官方来源。第三方平台只能用于发现线索，不作为入库依据。

扩展新省份前，必须先在 `data/province-rules.json` 中登记省份规则、官方来源和缺口，再接入推荐数据。

## 数据源优先级

1. 省级教育考试院官网。
2. 省级教育厅/教育厅直属官方平台。
3. 高校本科招生官网。
4. 教育部及阳光高考平台。
5. 第三方媒体或教育平台，仅用于辅助定位官方原文。

## 教育部

官方主站：中华人民共和国教育部 `https://www.moe.gov.cn`

已确认来源：

- 2025 年全国高等学校名单：`https://www.moe.gov.cn/jyb_xxgk/s5743/s5744/202506/t20250627_1195683.html`

用途：

- 院校名称
- 主管部门
- 所在地
- 办学层次
- 民办备注

当前处理状态：

- 官方附件已下载：`data/raw/school-base/moe-2025-ordinary-schools.xls`
- 标准化数据：`data/raw/school-base/moe-2025-ordinary-schools.normalized.csv`
- 覆盖高校：2,919 所
- 已用于升级浙江院校基础库。

## 浙江

官方主站：浙江省教育考试院 `https://www.zjzs.net`

已确认来源：

- 2025 年普通高校招生普通类第一段平行投档分数线表：`https://www.zjzs.net/art/2025/7/21/art_155_11451.html`
- 2025 年高考各类别分数线与志愿填报提醒：`https://www.zjzs.net/art/2025/6/25/art_30_11378.html`
- 2025 年普通高校招生网上填报志愿工作通知：`https://www.zjzs.net/art/2025/6/12/art_156_11296.html`
- 2025 年普通类平行志愿投档录取解读：`https://www.zjzs.net/art/2025/7/20/art_159_11447.html`
- 2024 年浙江省普通高校招生投档及专业录取情况 PDF：`https://www.zjzs.net/attach/0/a9189771c9514010accbac9b2699af95.pdf`

当前处理状态：

- 2025 年普通类第一段平行投档分数线表已下载、转码并标准化为官方事实表。
- 生成数据：`data/generated/zhejiang-2025-admission-lines.js`
- 导入报告：`docs/zhejiang-2025-import-report.md`
- 2024 年投档及专业录取情况 PDF 已解析浙江院校段。
- 生成数据：`data/generated/zhejiang-2024-admission-book.zhejiang.js`
- 两年合并数据：`data/generated/zhejiang-2024-2025-merged.js`

可入库字段：

- 年份
- 科类
- 批次/段次
- 院校代码
- 院校名称
- 专业代码
- 专业名称
- 选考科目要求
- 计划数/录取人数
- 学制
- 平均分
- 最低分
- 最低位次

注意：

- 浙江普通类以专业为投档录取单位，不能简单按“学校最低分”推荐。
- 选考科目要求中 `/` 通常表示选考其中一门即可，`&` 表示均须选考。
- 官方提醒应结合当年招生计划、往年录取数据、今年位次和一分一段表使用。

## 四川

官方主站：四川省教育考试院 `https://www.sceea.cn`

已确认来源：

- 2025 年普通高校招生考试和录取工作实施方案：`https://www.sceea.cn/Html/202501/Newsdetail_4130.html`
- 2025 年普通高校招生录取控制分数线：`https://www.sceea.cn/Html/202506/Newsdetail_4332.html`
- 2025 年普通高考志愿填报时间温馨提示：`https://www.sceea.cn/Html/202506/Newsdetail_4364.html`

当前处理状态：

- 已结构化四川 2025 年普通类志愿规则。
- 已下载并结构化四川 2025 普通类录取控制分数线，生成事实表：`data/generated/sichuan-2025-control-lines.js`。
- 后台已登记四川控制线下载、生成、校验任务，可通过 `/api/fact-tables/sichuan-2025-control-lines` 查询。
- 已下载四川 2025 普通高考历史类、物理类成绩分段统计表官方网页，并提取官方图片源：
  - `data/generated/sichuan-2025-history-score-segment-assets.js`
  - `data/generated/sichuan-2025-physics-score-segment-assets.js`
- 分段表当前仍是图片事实源，尚未 OCR/人工复核为逐分数段结构化记录。
- 已建立人工复核 CSV -> 结构化事实表的导入链路，并完成首张图片样例复核：
  - `data/raw/sichuan/score-segments/history.review.csv`
  - `data/raw/sichuan/score-segments/physics.review.csv`
  - `data/raw/sichuan/score-segments/history.review.template.csv`
  - `data/raw/sichuan/score-segments/physics.review.template.csv`
  - `data/generated/sichuan-2025-history-score-segments.reviewed-partial.js`
  - `data/generated/sichuan-2025-physics-score-segments.reviewed-partial.js`
- 当前 reviewed-partial 只覆盖历史类、物理类各第 1 张图片，不能作为完整一分一段表使用。
- 复核模板保留已复核行，其余行标记 `pending`。补齐 `count`、`cumulative` 并改为 `reviewed` 后，可重新生成结构化事实表。
- 推荐接口已能在用户分数命中 reviewed-partial 范围时返回本分人数和累计人数参考，并继续标记为 `limited`。
- 已接入四川 2025 普通类本科批次 B 段、高职（专科）批次官方投档概况汇总事实表：
  - `data/generated/sichuan-2025-undergraduate-b-filing-summary.js`
  - `data/generated/sichuan-2025-vocational-filing-summary.js`
- 投档概况只包含院校数、院校专业组数、投档规模或计划满足率等汇总信息，不含逐院校专业组调档线，不能替代正式推荐所需的投档明细。
- 尚未接入四川正式招生计划、一分一段表、院校专业组投档线或录取线。
- 当前四川仍不能作为正式推荐省份发布。

已确认来源：

- 2025 年普通高校招生录取控制分数线：`https://www.sceea.cn/Html/202506/Newsdetail_4332.html`
- 2025 年普通高校招生工作通知：`https://www.sceea.cn/Html/202505/Newsdetail_4261.html`
- 2025 年普通类本科批次 B 段投档说明：`https://www.sceea.cn/Html/202507/Newsdetail_4405.html`
- 2025 年艺术体育类招生录取控制分数线：`https://www.sceea.cn/Html/202506/Newsdetail_4337.html`

可入库字段：

- 年份
- 首选科目：历史类/物理类
- 批次
- 录取控制线
- 特殊类型控制线
- 院校专业组
- 调档线
- 招生计划
- 选科要求

注意：

- 四川 2025 年进入新高考 `3+1+2` 模式，普通类按首选历史、物理分别划线。
- 新高考前后的历史数据不可直接混用，推荐模型需要区分改革前文理科与改革后物理/历史类。
- 官方投档线和一分一段表发布后，应按年份版本化，不覆盖历史版本。

## 入库规则

- 每条数据必须保存 `source_url`、`source_name`、`published_at`、`collected_at`。
- 附件类数据保存原始文件名、文件哈希和解析版本。
- 禁止把未经核验的第三方整理表直接写入正式库。
- 如果不同官方来源冲突，以同一省教育考试院最新公告或更正公告为准。
- 数据表保留原始字段和标准化字段，标准化过程可追溯。

## 产品展示规则

- 在报告页展示“数据来源”和“数据年份”。
- 对缺少年份或缺少历史位次的数据标记为“数据不足”。
- 对新增专业组、新增院校、招生计划显著变化的项降低置信度。
- 所有推荐结果必须带免责声明：结果仅供志愿填报参考，不构成录取承诺。

## 采集计划

第一批：

- 浙江 2024-2025 普通类分段线、成绩分段表、平行投档和专业录取数据。
- 四川 2024 文理科历史数据、2025 新高考物理/历史类控制线和投档数据。

第二批：

- 江苏、湖北、广东等新高考省份。
- 各高校招生章程和招生计划。

第三批：

- 专业目录、学科评估、双一流、硕博点、就业方向等辅助标签。
