# Apple App Store ASO 规则边界与审核合规速查

本文档将 **Apple 官方文档明文** 与 **行业实测经验** 明确分开，便于 Agent 在给出建议时保持准确、克制，不误导开发者。

---

## 一、官方明文规则 vs 行业实测经验对照表

| 事项 | 属性 | 说明与依据 |
| :--- | :---: | :--- |
| **搜索排序由「文本相关性 + 用户行为」共同决定** | **Apple 官方明文** | [Search on the App Store](https://developer.apple.com/app-store/search/) 明确指出文本相关性与用户行为（下载量、评分评论等）共同影响搜索结果。 |
| **文本相关性字段：Name、Subtitle、Keywords、Primary Category** | **Apple 官方明文** | Name ≤ 30 字、Subtitle ≤ 30 字、Keywords ≤ 100 字；近期新增系统自动生成的 App Tags。 |
| **Keywords 格式：英文逗号分隔、无空格、不重复** | **Apple 官方明文** | [App Store 产品页指南](https://developer.apple.com/app-store/product-page/) 建议逗号后不加空格，不重复名称、副标题、分类或 `app` 等已有词。 |
| **宣传文本（Promotional Text）不影响搜索排名** | **Apple 官方明文** | 官方明确写明 Promotional Text 不参与搜索排序，主要用于免提审更新卖点与拉高进店转化。 |
| **Promoted IAP / In-App Events / CPP 可出现在搜索结果** | **Apple 官方明文** | App 内活动卡片、推广内购可出现在搜索结果；自定产品页（CPP）官方支持绑定自然搜索关键词。 |
| **名称与副标题权重高于 Keywords，过长标题可能稀释核心词** | **行业实测经验** | 苹果从未公开具体打分公式与权重系数；该结论来自行业长期 A/B 测试及竞品抓取观察（低评分短标题新 App 常因核心词集中度高而在大词上压过超长标题老 App）。 |
| **跨区副索引（如中国区同时索引 `en-GB`）** | **行业实测经验** | 苹果地区文档未将其列为官方承诺特性；属行业广泛验证的跨语言索引现象，苹果未来理论上可随时调整，应作为增效手段而非唯一依赖。 |

---

## 二、ASO 相关配置合规自查清单

> 范围说明：苹果 App Store 审核涉及功能、性能、隐私、支付、内容等多方面。本清单仅基于官方文档与实践经验，用于自查 **ASO 相关文案与商店配置** 里的常见合规问题，**不覆盖其他审核维度，也不保证审核一定通过**。

每次发布新版本或修改商店元数据前，逐项核对：

### 1. 价格与促销词红线（Guideline 2.3.7）
- [ ] 所有语言的 **Name** 和 **Subtitle** 中不含「免费 / Free / 限时免费 / 折扣 / 价格数字」；
- [ ] 「免费」如需承接搜索流量，放在 **Keywords** 栏（如首位 `免费,`），或在符合实际权益的前提下写在 `Promotional Text`、`Description` 与免费 `In-App Event` 中；
- [ ] 截图与描述中不虚标尚未上线的功能，不写虚假划线价。

### 2. 第三方商标词红线（Guideline 4.1 / 2.3.7）
- [ ] 全量扫描所有语言的 Name / Subtitle / Keywords / Promotional Text / Description / What's New / 截图文字 / In-App Event / CPP；
- [ ] 确认未直接出现竞品或第三方平台商标名，统一替换为通用场景词（如「系统相机及主流短视频、直播 App」）。

### 3. 自动续期订阅与 EULA 全语言核对（Guideline 3.1.2(c)）
- [ ] 若包含自动续期订阅，**逐个切换 App Store Connect 右上角每一个已启用的本地化语言**（特别注意为 ASO 新增的辅助语言，绝不能只填主语言）；
- [ ] 确认**每个语言**的 `Description` 末尾均写明：订阅周期、免费试用条件（如有）、通过 Apple 账户扣款、到期前 24 小时自动续订、在系统设置中取消方式；
- [ ] 确认**每个语言**均包含可访问（HTTP 200）的 **隐私政策 URL** 与 **使用条款 / EULA URL**（若未在后台提交自定义 EULA，附上 Apple 标准 EULA：`https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`）。

### 4. 好评引导与评价回复红线（Guideline 5.6.1 / 1.1.7）
- [ ] 商店文案及 App 内文案不出现「留个五星好评 / 5-star review」等索要特定星级的表述，统一改为中性表达（如「留个评价 / 给我们打个分」）；
- [ ] 不做“先问喜不喜欢，喜欢跳转商店、不喜欢跳转反馈”的分流弹窗；
- [ ] App 内系统好评弹窗使用原生 `AppStore.requestReview` / `SKStoreReviewController`，并控制在正向成就完成后温和触发。

### 5. 视觉素材与隐私一致性
- [ ] 所有上传截图与活动图均为 **24-bit RGB 无透明通道（No Alpha）PNG**；
- [ ] 截屏底边无按钮/文字被硬裁一半，多语言截图内展示的 App 界面语言与对应语言一致；
- [ ] 后台 **App Privacy** 申报与当前在售版本及 `PrivacyInfo.xcprivacy` 实际采集行为一致。
