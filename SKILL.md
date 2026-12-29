---
name: app-store-aso
description: >-
  Audit, plan, diagnose, and update Apple App Store Optimization (ASO) metadata,
  keyword rankings, multi-language localizations, conversion assets, and review
  compliance for iOS apps. Use whenever optimizing App Store search visibility,
  drafting or reviewing App Name, Subtitle, 100-character Keywords, Promotional
  Text, Description, IAP display names, In-App Events, or Custom Product Pages,
  diagnosing why an app ranks poorly for target keywords, or running a
  pre-submission metadata & review-guideline check. 适用于 iOS App 的苹果应用商店搜索优化（ASO）、撰写或审查名称/副标题/100字关键词/多语言文案、排查核心词搜不到、以及提审前的商店元数据与审核红线体检。
---

# App Store ASO 优化与合规工作流

> 语言约定：始终使用**用户当前提问的语言**回复（中文提问用中文，英文提问用英文）。

本 Skill 帮助 AI 编程助手系统化完成 Apple App Store 搜索优化（ASO）、关键词排名排障与提审前合规自查。

**核心严谨原则（必须遵守）**：
- **明确区分「Apple 官方文档规则」与「行业实测经验」**：苹果从未公开完整的搜索权重公式。向用户解释原因或建议时，凡属官方文档明文（如索引字段、字符上限、审核条款）可直接按规则执行；凡属行业实测规律（如主标题长度稀释、跨区副索引），必须如实说明是行业经验/实测观察，不包装成苹果官方承诺。
- **所有优化结论以真实项目代码、线上商店页面与实时搜索数据为依据**：不凭空捏造功能，不盲目删掉用户已有排名的流量词。
- **后台操作安全红线**：若通过浏览器或 API 协助修改 App Store Connect 后台，**默认仅点击「保存 / Save」**，未获用户当轮明确授权，**严禁点击「提交审核 / Submit for Review」或「移出审核 / Remove from Review」**。

---

## 第 0 步：识别任务类型并收集现状

开始输出方案前，先判断用户属于以下哪一类场景（可组合执行），并先读本地仓库与线上现状：

1. **场景 A｜首次 / 全量 ASO 优化与出稿**：准备上架、或已上架但从未系统做过 ASO。
2. **场景 B｜核心词搜不到 / 排名靠后排障**：用户反馈搜某些关键词找不到自己的 App，甚至低评分新 App 排在前面。
3. **场景 C｜发新版本提审前体检**：准备提交新版本，核对 ASO 是否同步覆盖新卖点，并全量扫描拒审红线。

收集基线信息（按已有条件能查多少查多少，不向用户索要多余背景）：
- 读取项目代码、`app.json` / `Info.plist`、现有商店文案文件，明确真实核心功能、内购/订阅方案、支持语言和目标市场；
- 若 App 已上架且有 `App ID`，优先查线上当前名称、副标题、评分数量、主次分类与实时搜索表现；
- 若用户授权打开浏览器查看 App Store Connect，先备份当前线上的 `Name / Subtitle / Keywords / Promotional Text`，避免误删已有排名的词。

---

## 场景 A：全量 ASO 方案与终稿生成

按以下结构逐项检查并输出**可直接复制填入后台的终稿**（每项标注精确字符数）：

### 1. 搜索相关性核心字段（Apple 官方明文参与搜索匹配）

详细官方规则与实测边界见 [`references/rules-and-compliance.md`](./references/rules-and-compliance.md)。

- **App 名称（Name，≤ 30 字符）**：
  - 核心品牌名 + 最核心品类/差异化词放在前 14–16 字内（避免搜索结果列表页截断）；
  - **行业实测提醒**：避免把 30 字塞满成功能说明书导致核心大词被稀释。若核心赛道竞争激烈，优先保持精炼聚焦（中文常见 12–18 字，把核心大词做清晰分词），长尾场景词放到副标题与 100 字关键词中组合；
  - **红线**：严禁写「免费 / Free」或价格词（Guideline 2.3.7），严禁含第三方平台或竞品商标（Guideline 4.1）。
- **副标题（Subtitle，≤ 30 字符）**：
  - 承接次核心场景词与差异化卖点，与主标题互补、**不重复主标题已出现的核心词**；
  - 同样严禁写「免费 / Free」或第三方商标。
- **100 字关键词栏（Keywords，≤ 100 字符）**：
  - **Apple 官方格式规则**：仅使用英文半角逗号 `,` 分隔、**逗号后不加空格**；不重复名称、副标题和主分类里已经出现的词；不写泛词 `app` / `应用`；
  - **高意图选词策略**：优先填用户真实痛点词、动作/场景词、口语同义词与高频错别字；若 App 核心功能免费，可将 `免费`（英文区 `free`）放在关键词栏前位，合规组合命中「免费 + 核心词」搜索；
  - 尽量用满 95–100 字符，不留大段空位。
- **主次分类（Primary / Secondary Category）与 App Tags**：
  - 核对主分类是否贴合产品核心场景及主要竞品所在赛道；提醒用户在新版上线后检查后台自动生成的 App Store Tags，关闭明显误分类的标签。

### 2. 多语言与跨区覆盖

- **按目标市场补齐完整本地化**：如面向中文及海外市场，评估配置简体中文（`zh-Hans`）、繁体中文（`zh-Hant`）、英文（美国 `en-US`）等；
- **跨区副索引实测技巧（须向用户注明为行业实测经验，非苹果官方承诺）**：
  - 行业长期实测及线上接口验证表明，中国大陆 App Store 除索引 `zh-Hans` 外，通常也会索引 **英文（英国 / `en-GB`）**（非 `en-US`）；
  - `en-GB` 的 `Name / Subtitle / Description / Promotional Text` 对英国用户可见，应保持地道英文；而 `en-GB` 的 `Keywords` 对所有终端用户不可见，可在保留核心英文词根的同时补充不与 `zh-Hans` 重复的高意图词。
  - **重要提醒**：每新增一套本地化语言，凡涉及自动续期订阅的 App，必须同步补齐该语言的订阅说明、隐私政策 URL 与 EULA URL。

### 3. 进店转化与官方额外展示位

- **宣传文本（Promotional Text，≤ 170 字符）**：明确告知用户——Apple 官方写明宣传文本**不影响搜索排名权重**，但无需提审即可随时修改，适合写最新亮点、限时活动与核心转化卖点。
- **描述（Description）**：前 3 行直击痛点与核心价值（折叠前可见区），功能如实描述不虚标；含订阅时末尾写清扣款、续订与取消方式 + 隐私政策 URL + 使用条款 / EULA URL。
- **展示图与预览视频（CRO）**：前 2–3 张图直接决定搜索列表点击下载转化率。优先真实使用场景 + 清晰大字卖点，所有上传 PNG 必须为 **24-bit RGB 无透明通道（No Alpha）**；强动态交互类 App 建议准备 15–20 秒真机 App Preview 视频（搜索页自动静音播放）。
- **推广内购（Promoted IAP）**：不同档位内购的显示名（≤ 30 字）避免完全重复，可差异化覆盖场景词，并视需要上传 `1024×1024` 推广图。
- **App 内活动（In-App Events）**：适合大版本更新、节日或专题挑战，单次最长 31 天，可作为独立卡片出现在搜索结果页；文案同样遵守无第三方商标红线。
- **自定产品页（Custom Product Pages / CPP）**：针对 2–3 个高意图细分搜索词制作不同首图顺序与宣传文本的专属页，并直接在 App Store Connect 中**绑定对应自然搜索关键词**，提升精准词点击下载转化率。

---

## 场景 B：核心词搜不到 / 排名靠后排障

不要凭感觉猜原因。优先运行本 Skill 自带的零依赖公开接口脚本，用真实线上数据诊断：

```bash
node scripts/check-rank.mjs --term "<目标关键词>" --country cn --app-id <AppID> --limit 100
```

（若脚本不在当前工作目录，请按本 Skill 所在路径定位 `scripts/check-rank.mjs` 执行；多词可多次运行对比。）

拿到实时结果后，从以下 4 个维度交叉定位病因并按 `P0 / P1 / P2` 给出动作清单：

1. **标题权重与分词结构**：对比排在前面的低评分 / 0 评分竞品平均标题长度。若自身标题堆满 25–30 字而前排竞品普遍仅 5–15 字且精准词独立成词，优先评估收紧主标题、把次要词移至副标题和关键词栏。
2. **词槽覆盖与重复浪费**：核对目标词是否被拆散在不同字段、关键词栏是否空置或与标题重复、是否遗漏了高频口语同义词。
3. **用户行为与口碑信号（Apple 官方明确纳入排序）**：检查当前评分总数、均分、历史差评回复率、以及 App 内系统好评弹窗（`AppStore.requestReview` / `SKStoreReviewController`）的触发门槛是否过严导致评分长期不涨。
4. **赛道体量现实评估**：如实告诉用户大词前 20 名的评分中位数。若头部竞品动辄数万评分，明确指出**单靠改文案无法短期冲进红海大词前排**，应采取「先吃透精准长尾词 + 优化首图转化 + 积累真实好评与站外搜索引流」的务实路径。

---

## 场景 C：发新版本提审前 ASO & 合规体检

逐项对照 [`references/rules-and-compliance.md`](./references/rules-and-compliance.md) 的门禁清单扫描，发现任何问题按「阻断提审（必改）」与「建议优化（可选）」分级汇报：

1. **新功能同步核对**：本版本新增的核心卖点是否已写进 `What's New`、`Promotional Text`、`Keywords` 与新版截图；截图界面是否与最新代码一致（多语言商店图内的 App 界面语言是否匹配）。
2. **2.3.7 价格与促销词扫描**：全部语言的 `Name / Subtitle` 不含「免费 / Free / 限时特惠 / 价格数字」。
3. **4.1 第三方商标词扫描**：全部语言的元数据、截图文案、In-App Event 与 CPP 中不含第三方平台或竞品商标名，已改为通用场景描述。
4. **3.1.2(c) 订阅与 EULA 全语言核对**：若含自动续期订阅，**逐一检查每一个已启用语言**（含辅助本地化语言）的 `Description` 末尾是否都包含订阅周期/扣款/取消说明 + 隐私政策 URL + 可访问的 EULA URL（若未填自定义 EULA，附上 Apple 标准 EULA：`https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`），并验证全部外部链接返回 HTTP 200。
5. **在审期无损热改提示**：若版本已进入 `Waiting for Review`（尚未 `In Review`），部分元数据（如关键词、描述等）可直接编辑保存而不必撤回审核队列；但操作前须先确认页面控件处于可编辑状态，**严禁擅自点击 Remove from Review**。
6. **提审安全锁**：修改完成后只点 **Save**，逐项回读确认无误后汇报给用户，由用户自行确认并点击提交审核。
