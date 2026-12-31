# Apple App Store ASO 规则边界与配置自查速查

本文档将 **Apple 官方文档明文** 与 **行业实测经验** 明确分开，便于 Agent 在给出建议时保持准确、克制，不误导开发者。

---

## 一、官方明文规则 vs 行业实测经验对照表

| 事项 | 属性 | 说明与依据 |
| :--- | :---: | :--- |
| **搜索排序由「文本相关性 + 用户行为」共同决定** | **Apple 官方明文** | [Search on the App Store](https://developer.apple.com/app-store/search/) 明确指出文本相关性与用户行为（下载量、评分评论等）共同影响搜索结果。 |
| **文本相关性字段：Name、Subtitle、Keywords、主分类与次分类** | **Apple 官方明文** | Name 2–30、Subtitle ≤ 30 字符。[搜索说明页](https://developer.apple.com/app-store/search/)写明主分类和可选的次分类都会被搜索算法收录。 |
| **Keywords 上限与单词长度** | **Apple 官方文档互相矛盾** | [产品页指南](https://developer.apple.com/app-store/product-page/)写 100 **字符**；[App Store Connect 字段说明](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information)写 100 **字节**，且每个词要多于 2 个字符。按字节算，中文只能写约 33 个字；实际填写中文时，后台通常按 100 字符计，两个字的词也能保存。附带脚本按 100 字符（UTF-16）计数，最终以后台能否保存为准。 |
| **内购显示名与描述上限** | **Apple 官方文档互相矛盾** | [内购字段说明](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information)写 30 / 45，产品页指南写 35 / 55。脚本在两者之间给警告，超过 35 / 55 才报错。 |
| **App Store Tags（系统自动生成标签）** | **官方功能 / 权重未明文** | 苹果在 App Store Connect 提供系统生成的标签管理入口，建议关闭明显误分类标签；官方未公布其在搜索排序中的具体权重占比。 |
| **Keywords 格式：英文逗号分隔、无空格、不重复** | **Apple 官方明文** | [App Store 产品页指南](https://developer.apple.com/app-store/product-page/) 建议逗号后不加空格，不重复名称、副标题、分类或 `app` 等泛词。 |
| **宣传文本（Promotional Text）不影响搜索排名** | **Apple 官方明文** | 官方明确写明 Promotional Text 不参与搜索排序，但无需提审即可随时修改生效，适合放最新亮点与活动说明。 |
| **Promoted IAP / In-App Events / CPP 可出现在搜索结果** | **Apple 官方明文** | 推广内购、App 内活动卡片可出现在搜索结果；自定产品页（CPP）官方支持绑定自然搜索关键词，但[只能选最新过审版本里的关键词](https://developer.apple.com/help/app-store-connect/create-custom-product-pages/configure-multiple-product-page-versions)。 |
| **主标题越短，核心词排名越高** | **未证实的行业说法** | 苹果从未公开标题长度的影响，抽样数据也不支持把它当成通用规律（见下方抽样）。只能作为可回退的实验提出。 |
| **跨区副索引（如中国大陆同时索引 `en-GB` 关键词）** | **本地化支持属官方 / 跨区搜索索引属实测经验** | 苹果商店本地化支持表将 `en-GB` 列为中国大陆支持的展示语言之一；而利用 `en-GB` 不可见的 `Keywords` 栏为中国大陆补充检索词属于行业长期实测经验，苹果未将其承诺为官方搜索特性，未来理论上可随时调整。 |
| **差评回复率、Waiting for Review 在审期编辑** | **行业实测经验** | 苹果官方将评分与评论纳入用户行为信号，但未公开“回复率”是否直接加权；在 `Waiting for Review` 阶段直接编辑部分元数据属常见后台行为，苹果可能随时调整，以页面实际可编辑状态为准。 |

### 标题长度抽样（2026-12-31，中国大陆，公开搜索接口，`limit=200`）

只统计标题里完整包含搜索词的 App，数字为中位数：

| 搜索词 | 前 10 名标题字数 | 第 11–50 名标题字数 | 前 10 名评分数 | 第 11–50 名评分数 |
| :--- | :---: | :---: | :---: | :---: |
| 提词器 | 18 | 15 | 3,753 | 5 |
| 计时器 | 23 | 17 | 11,609 | 27 |
| 记账 | 16 | 15 | 116,047 | 4,651 |
| 番茄钟 | 23 | 18 | 53,977 | 33 |

这 4 个词的前排标题并不更短，更明显的差别是评分数。样本小，且只能说明相关，不能证明原因；给用户建议时以当次查询结果为准。

---

## 二、商店元数据生效时机速查

| 字段 / 功能 | 修改后何时生效 | 是否需要随新 App 版本提审 |
| :--- | :--- | :---: |
| **宣传文本（Promotional Text）** | 保存后立即生效 | 否（随时可改） |
| **App 名称、副标题、100 字关键词、描述、截图、主次分类** | 新版本过审发布后生效 | 是 |
| **App 内活动（In-App Events）** | 独立审核通过后按排期生效 | 否（可独立送审） |
| **自定产品页（Custom Product Pages）** | 独立审核通过后生效 | 否（可独立送审） |
| **内购 / 订阅显示名称与推广图** | 随首次或独立内购审核通过后生效 | 视商品状态而定 |

---

## 三、ASO 相关配置合规自查清单

> 范围说明：苹果 App Store 审核涉及功能、性能、隐私、支付、内容等多方面。本清单仅基于官方文档与实践经验，用于自查 **ASO 相关文案与商店配置** 里的常见合规问题，**不覆盖其他审核维度，也不保证审核一定通过**。

每次发布新版本或修改商店元数据前，逐项核对：

### 1. 价格与促销词检查（Guideline 2.3.7）
- [ ] 全部语言的**截图和预览视频**不出现价格、免费或促销信息。条款原文：*"Metadata such as app names, subtitles, screenshots, and previews should not include prices, terms, or descriptions that are not specific to the metadata type."* 按保守理解，真实价格也不要出现；「免费 / Free」是否算价格信息由审核员判断，属风险项而非必然被拒。逐张看图，包括截图里露出的付费页；
- [ ] 全部语言的 **Name** 和 **Subtitle** 中不含「免费 / Free / Gratis / 限时免费 / 折扣 / 价格数字」；
- [ ] 说明：Guideline 2.3.7 原文面向全部元数据（*"don't try to pack any of your metadata with … pricing information … just to game the system"*）。若在 **Keywords** 栏填写 `免费` / `free`，属行业常见实操做法，但仍存在一定被判定为违规的残余风险，需由开发者自行权衡；
- [ ] 截图与描述中不虚标尚未上线的功能。

### 2. 第三方商标词检查（Guideline 2.3.7 / 5.2.1）
- [ ] 全量扫描全部语言的 Name / Subtitle / Keywords / Promotional Text / Description / What's New / 截图文字 / In-App Event / CPP；
- [ ] 确认未直接出现竞品或第三方平台商标名，统一替换为通用场景描述（如「系统相机及主流短视频、直播 App」）。

### 3. 自动续期订阅与 EULA 全语言核对（Guideline 3.1.2(c)）
- [ ] 若包含自动续期订阅，**逐个切换 App Store Connect 右上角每一个已启用的本地化语言**（特别注意为 ASO 新增的 `en-GB`、`zh-Hant`、`en-US` 等语言）；
- [ ] 确认**每个语言**单独填写的 **隐私政策 URL 字段**（App 隐私 / 本地化设置中）均已填齐且有效；
- [ ] 确认**每个语言**的 `Description` 末尾均写明：订阅周期、免费试用条件（如有）、通过 Apple 账户扣款、到期前 24 小时自动续订、在系统设置中取消方式；
- [ ] 确认**每个语言**的 `Description` 均包含 **隐私政策 URL** 与 **使用条款 / EULA URL**（若未在后台提交自定义 EULA，附上 Apple 标准 EULA：`https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`）；
- [ ] 用 `curl -sIL -o /dev/null -w '%{http_code}\n' "<URL>"` 抽测全部外部链接（若站点防爬虫返回 403/405，请在浏览器中打开人工确认可访问）。

### 4. 好评引导与评价文案检查（Guideline 5.6.1）
- [ ] 商店文案及 App 内文案不出现「留个五星好评 / 5-star review」等索要特定星级的表述，统一改为中性表达（如「留个评价 / 给我们打个分」）；
- [ ] 不做“先问喜不喜欢，喜欢跳转商店、不喜欢跳转反馈”的分流弹窗；
- [ ] App 内系统评价弹窗使用原生 `AppStore.requestReview` / `SKStoreReviewController`。

### 5. 视觉素材与隐私一致性
- [ ] 所有上传截图与活动图均为 **无透明通道（No Alpha）的 RGB PNG 或 JPEG**；
- [ ] 截屏底边无按钮/文字被硬裁一半，多语言截图内展示的 App 界面语言与对应语言一致；
- [ ] 后台 **App Privacy** 申报与当前在售版本及 `PrivacyInfo.xcprivacy` 实际采集行为一致。
