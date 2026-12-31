---
name: app-store-aso
description: >-
  Audit, plan, diagnose, and update Apple App Store Optimization (ASO) metadata,
  keyword rankings, competitor analysis, multi-language localizations,
  conversion assets, and ASO-related metadata compliance self-checks for iOS
  apps. Use whenever optimizing App Store search visibility, drafting or
  reviewing App Name, Subtitle, 100-character Keywords, Promotional Text,
  Description, IAP display names, In-App Events, or Custom Product Pages,
  checking live keyword rankings or competitors, diagnosing why an app ranks
  poorly, or running a pre-release ASO check. 适用于 iOS App 的苹果应用商店搜索优化（ASO）、查排名、关键词排名、竞品对比、撰写或审查上架文案（名称/副标题/100字关键词/多语言文案）、排查核心词搜不到、以及发版前基于经验的 ASO 相关配置与文案合规自查。
---

# App Store ASO 优化与配置自查工作流

> 语言约定：始终使用**用户当前提问的语言**回复（中文提问用中文，英文提问用英文）。

本 Skill 帮助 AI 助手系统化完成 Apple App Store 搜索优化（ASO）、公开接口排名与竞品诊断，以及发版前 ASO 相关配置的合规自查。

**核心严谨原则（必须遵守）**：
- **明确区分「Apple 官方文档规则」与「行业实测经验」**：苹果从未公开完整的搜索权重公式。凡属官方文档明文（索引字段、字符上限、审核条款）按规则执行；凡属行业实测规律（如标题精简实验、跨区副索引），必须注明是行业经验/实测观察，不包装成苹果官方承诺。
- **如实说明合规检查边界**：苹果 App Store 审核涵盖功能、性能、隐私、支付、内容等诸多维度。本 Skill 仅基于经验辅助分析和排查 **ASO 相关文案与配置** 的常见合规问题，**不覆盖其他审核维度，也不得向用户暗示检查后就一定能通过审核或避免被拒**。
- **以真实项目代码、当前后台数据与实时搜索数据为依据**：不凭空捏造功能，不盲目删掉用户已有排名的流量词。
- **严禁 AI 手算字数**：输出任何商店文案终稿前，**必须运行本 Skill 自带的 `scripts/lint-metadata.mjs` 校验字符上限与格式**，字数以脚本输出为准。
- **后台操作安全红线**：若获用户授权通过浏览器或 API 协助修改 App Store Connect 后台，**默认仅点击「保存 / Save」**，未获用户当轮明确授权，**严禁点击「提交审核 / Submit for Review」或「移出审核 / Remove from Review」**。

---

## 附带脚本定位规则（执行命令前先定位）

本 Skill 附带两个零依赖 Node.js（20+）脚本，位于**本 `SKILL.md` 同级的 `scripts/` 目录**下：
- `scripts/check-rank.mjs`：调苹果公开 Search / Lookup API 查词排名、前排竞品标题长度/评分、多词批量对比；
- `scripts/lint-metadata.mjs`：校验终稿字数上限、关键词去重与常见合规提示。

当前工作目录通常是用户的 App 项目，不是本 Skill 目录。先确定脚本目录的**绝对路径**，下文命令里的 `<SKILL_DIR>` 都要替换成它再执行。**不要存进 shell 变量给后面的命令用**：很多 Agent 的每条命令是独立的 shell，变量不会保留。

加载本 Skill 时若已给出所在目录，直接使用；否则运行下面命令，会打印绝对路径：

```bash
for d in .claude/skills/app-store-aso .agents/skills/app-store-aso .agent/skills/app-store-aso .cursor/skills/app-store-aso ~/.claude/skills/app-store-aso ~/.agents/skills/app-store-aso ~/.codex/skills/app-store-aso ~/.gemini/antigravity/skills/app-store-aso; do [ -f "$d/scripts/check-rank.mjs" ] && (cd "$d" && pwd) && break; done
```

没有输出时，在本 `SKILL.md` 旁边找 `scripts/`。

---

## 第 0 步：识别任务类型并收集现状

开始输出方案前，判断用户属于以下哪一类场景（可组合执行），先收集基线信息：

1. **场景 A｜首次 / 全量 ASO 优化与出稿**：准备上架，或已上架但未系统做过 ASO。
2. **场景 B｜核心词搜不到 / 排名靠后排障**：搜某些关键词找不到自己的 App，或大量低评分新 App 排在前面。
3. **场景 C｜发新版本前 ASO 配置自查**：准备发新版本，核对 ASO 是否同步覆盖新卖点，并按经验排查 ASO 配置常见合规问题。

收集基线信息（明确区分能自动查的与需要用户提供的）：
- **自动读取本地项目**：读代码、`app.json` / `Info.plist`、本地商店文案文件，确认真实核心功能、内购/订阅方案、支持语言和目标市场；
- **自动拉取公开线上信息**：若 App 已上架且有 `App ID`，用 `check-rank.mjs`（内部调 Apple Lookup / Search API）获取线上 `Name`、评分数、主分类和 `languageCodesISO2A`；
- **关于不可公开的后台字段**：苹果公开接口**不暴露 `Subtitle`（副标题）和 100 字 `Keywords`（关键词）**。若没有浏览器/后台访问权限，且本地仓库里也没有保存当前后台文案，**先请用户按语言把当前的 `Name / Subtitle / Keywords` 贴出来**（避免盲目覆盖已有排名的词或造成重复）；仓库里的文案与线上名称不一致时，以线上为准，并告诉用户差在哪；若用户已授权用浏览器查看 App Store Connect，先备份当前全部语言的线上值再给修改方案。

---

## 场景 A：全量 ASO 方案与终稿生成

详细官方规则与实测边界见 [`references/rules-and-compliance.md`](./references/rules-and-compliance.md)。

### 1. 先看哪些词打得进去，再决定主标题放什么

用 `check-rank.mjs --terms "<词1>,<词2>,<词3>"` 批量查候选词，**先看前 10 名的评分数，再看标题**：

| 脚本看到的情况 | 怎么判断 | 主标题怎么放 |
| :--- | :--- | :--- |
| 目标 App 已在前 50 名左右（经验值） | 现有资产 | 改标题时优先保留；更靠后的名次波动大，不必为它留位 |
| 前 10 名里至少有 3 个 App 的评分数与目标 App 相近或更低 | 有机会的词 | 挑 1–3 个最贴合功能的放进主标题，其余放副标题和关键词 |
| 前 10 名里这样的 App 不到 3 个 | 靠改文案短期难进前排，如实告诉用户 | 如果是说明产品是什么的品类词，仍要保留；不为它牺牲其他能打的词 |

**「进不了前排」和「完全不在列表里」是两个问题。** 若输出里 `Listed apps with no more ratings than target` 数量很多，说明许多评分同样少的 App 也能进列表，不能把没上榜归因于评分少。公开数据查不出原因，要如实说明，再提可验证的实验。

**标题长短没有固定的最佳字数，不得告诉用户“短标题排名更高”或给出必须遵守的字数。** 公开数据里，热门词前排既有几个字的标题，也有接近 30 字的（抽样见规则文档）。行业里有“标题堆太满会摊薄核心词”的说法，苹果未证实。

评分少的 App 若在核心词上没进列表，或排在一批同样评分很少、标题更短的 App 后面，可以把精简主标题**作为一次实验**提给用户：说明这是待验证的假设，记下改前各词排名，上线后用相同参数复查，没有改善或丢了原有排名就换回。

### 2. 搜索相关性核心字段

- **App 名称（Name，≤ 30 字符，脚本按 UTF-16 保守计数）**：
  - 核心品牌词 + 最核心品类/场景词尽量靠前（搜索列表窄屏易截断后半段）；
  - **严格避开**：「免费 / Free / 限时特惠 / 价格数字」（Guideline 2.3.7），以及第三方平台或竞品商标名（Guideline 2.3.7 / 5.2.1）。
- **副标题（Subtitle，≤ 30 字符，脚本按 UTF-16 保守计数）**：
  - 承接次核心场景词与差异化卖点，尽量用满、**不重复主标题已出现的词**；
  - 同样严格避开价格词与第三方商标。
- **100 字关键词栏（Keywords，≤ 100 字符，脚本按 UTF-16 保守计数）**：
  - **Apple 官方格式建议**：仅用英文半角逗号 `,` 分隔、**逗号后不加空格**；不重复本语言名称、副标题和分类里已经出现的词；不写泛词 `app` / `应用`；
  - **行业实操经验**：通常也不必浪费字符写 `iphone` / `ipad`，尽量用满 90–100 字符覆盖真实用户口语同义词与痛点词；
  - **关于在关键词栏填 `免费` / `free`**：行业内不少人会把 `免费`（英文区 `free`）放进 Keywords 栏来组合命中「免费 + 核心词」，但须如实提醒用户——**Guideline 2.3.7 原文覆盖全部元数据，该做法属于行业经验、仍存在一定被判定为价格词违规的风险**，由用户自行权衡决定。
- **主次分类（Primary / Secondary Category）与 App Tags**：
  - 主、次分类都会被苹果搜索收录，两个都要选且都要贴合真实功能；选不相关的分类会被拒审。
  - 对照主要竞品的分类核对主分类是否合适；若后台出现系统自动生成的 App Store Tags，提醒用户上线后复查并关闭明显误分类的标签。

### 3. 多语言与跨区覆盖（国区 `en-GB`、繁中 `zh-Hant`、美英 `en-US`）

- **简体中文（`zh-Hans`）**：覆盖中国大陆主商店。
- **英文（英国 / `en-GB`）—— 国区跨区副索引技巧（行业实测经验，非苹果官方搜索承诺）**：
  - Apple 官方商店本地化表支持中国大陆显示 `en-GB`；行业长期实测表明，中国大陆 App Store 搜索除索引 `zh-Hans` 外，目前通常也会索引 **`en-GB`**（非 `en-US`）；
  - **重要边界**：`en-GB` 的 `Name / Subtitle / Promotional Text / Description` **对英国用户直接可见，必须保持地道英文，不要塞中文**；而 `en-GB` 的 100 字 `Keywords` **对所有终端用户不可见**，可在保留核心英文词根的同时，填入不与 `zh-Hans` 重复的高意图中文补充词（作为加分项使用，苹果未来理论上可随时调整策略）。
- **繁体中文（`zh-Hant`）**：覆盖台湾、香港、澳门商店。**禁止直接简转繁**，必须按当地用语改写（如：视频→影片、软件→軟體、屏幕→螢幕、自定义→自訂、后台→背景、默认→預設）。
- **英文（美国 / `en-US`）**：覆盖美国及大量未单独本地化国家/地区的默认英文回退商店；使用自然美式英语和当地真实搜索词，不直译中文功能名。
- **订阅联动提醒**：每新增一套本地化语言，凡含自动续期订阅的 App，必须同步检查该语言的 **App 隐私政策 URL 字段** 以及 **描述末尾的订阅说明 + 隐私政策 URL + EULA URL**。

### 4. 商店转化与官方额外展示位

- **宣传文本（Promotional Text，≤ 170 字符）**：Apple 官方明确写明**不参与搜索排名权重**，但免提审、随时修改即刻生效，适合放最新亮点或限时活动。
- **描述（Description，≤ 4000 字符）**：前 3 行直击核心用途（折叠前可见区），功能如实描述；含自动续期订阅时末尾写清周期、扣款、续订与取消方式 + 隐私政策 URL + 使用条款 / EULA URL。
- **推广内购（Promoted IAP）**：各档位显示名（≤ 30 字符）可带场景词，描述建议 ≤ 45 字符（苹果文档对这两项上限写法不一，见规则文档）；**各档权益相同时，名称不得写成不同功能**，以免误导用户；如需在搜索页以卡片展示，可配置 `1024×1024` 推广图。
- **App 内活动（In-App Events）**：适合大版本、节日或专题挑战，单次最长 31 天，可作为独立卡片出现在搜索结果；名称 ≤ 30、简短描述 ≤ 50、详细描述 ≤ 120，同样避开第三方商标。
- **自定产品页（Custom Product Pages / CPP）**：针对 2–3 个高意图细分搜索词制作不同首图顺序与宣传文本，并在 App Store Connect 中绑定对应自然搜索关键词。只能选**最新过审版本的关键词栏里已有的词**，设计方案前先核对。

### 5. 终稿输出前必跑校验 & 交付格式

把全部语言的终稿写进一个临时 JSON（字段名见 `--help`，**拼错的字段会直接报错**），校验到 0 个硬错误再交付，用完删除临时文件：

```bash
node "<SKILL_DIR>/scripts/lint-metadata.mjs" --file "<临时文件>.json"
```

- `hasAutoRenewableSubscription` 必须按项目实际情况写 `true` 或 `false`；截图上的文字按语言填进 `screenshotTexts` 一起查。
- 若价格词报错其实不是价格（如健身 App 的 `Free Weights`），**先请用户确认**，再把该短语写进 `priceTermExceptions`；不得为了通过校验自行添加。
- 通过校验不等于合规：脚本结尾列出的「未检查项」（第三方商标、图片里的文字、链接内容、过期优惠）由 Agent 逐项人工核对。
- 警告要逐条看过：提示“无法判断链接用途”时，打开链接确认后再交付。

向用户交付时，统一用清晰对照表给出可直接复制填入后台的终稿（覆盖全部目标语言，以及内购名、App 内活动、自定产品页方案）：

| 语言 | 字段 | 终稿内容（可直接复制） | 字符数 / 上限（脚本实测） | 改动说明 |
| :--- | :--- | :--- | :---: | :--- |
| `zh-Hans` | Name / Subtitle / Keywords / Promotional Text | `...` | `xx / 30` | ... |

描述和 What's New 较长，放在表格下方的代码块里，并标出字符数。

---

## 场景 B：核心词搜不到 / 排名靠后排障

不要凭感觉猜原因。先用本 Skill 的 `check-rank.mjs` 拉真实公开数据（支持单次 `--terms` 批量查多个词；目标未上榜时脚本会自动调 Apple Lookup API 拉取目标 App 自己的线上标题、字数与评分）：

```bash
node "<SKILL_DIR>/scripts/check-rank.mjs" --terms "<词1>,<词2>,<词3>" --country cn --app-id <AppID> --limit 200
```

若中途被苹果限流，脚本会保留已查到的词并列出未完成的词（退出码 3），等约 1 分钟只补查剩下的，不要整批重跑。

**解读数据时必须向用户说明的 2 个局限**：
1. 公开 Search API 返回的是**近似相关性序位**（实测第 15 名之后会随 `limit` 波动，且不含真机个性化与近期下载增速）；做前后对比时保持 `--limit 200` 一致，关键核心词务必在真机 App Store 复核一次。
2. 公开接口**拿不到竞品的 Subtitle 和 100 字 Keywords**，看到的标题与排名关系只是相关，不能当成原因。

从以下 4 个维度交叉定位病因，按 `P0 / P1 / P2` 给出行动清单：

1. **是否未在该区上架**：若脚本提示 Search 和 Lookup 均未查到目标 App，先核对 App ID 和该国家/地区的可销售范围，别误判成排名靠后。
2. **这个词打不打得进**：先看前 10 名里有几个评分数与目标 App 相近的 App，再看目标词是否完整出现在主标题（`targetTermInTitle`），按场景 A 第 1 节的表判断。只有 `zeroRatingAheadOfTarget`（已上榜）或 `resultsAtOrBelowTargetRatings`（未上榜）较多、说明差距不只在评分时，才考虑提出精简主标题的实验。
3. **词槽覆盖与重复浪费**：对照用户提供的后台 `Subtitle / Keywords`，先运行 `lint-metadata.mjs` 检查留空、全角逗号/空格与重复占位；再由 Agent 人工判断有无遗漏高频口语同义词或常见错别字。
4. **用户行为信号与竞争现实**：
   - **Apple 官方明确纳入排序**：下载量、评分与评论（如实给出 Top 20 评分中位数，若头部动辄数万评分，明确告知单靠改文案无法短期冲进红海大词前排，应先吃透高意图细分需求词、积累真实下载与评分）；
   - **行业经验加分项**：回复历史差评、合理时机调用原生 `AppStore.requestReview` / `SKStoreReviewController`（须注明属行业经验，非苹果官方公开权重项）。

---

## 场景 C：发新版本前 ASO 配置自查

逐项对照 [`references/rules-and-compliance.md`](./references/rules-and-compliance.md) 检查（并向用户明确：**这里只查 ASO 相关文案与配置，不覆盖功能/性能/隐私/支付等其他审核维度，不代表检查后就一定通过审核**），按「高风险（建议优先修正）」与「建议优化（可选）」分级汇报：

1. **新功能与素材同步核对**：本次版本新增卖点是否已更新进 `What's New`（≤ 4000 字符）、`Promotional Text`、`Keywords` 与对应截图；截图界面是否与最新代码及各语言一致（须为无透明通道的 RGB PNG 或 JPEG）。
2. **字数与关键词格式化校验**：把全部语言的终稿过一遍 `scripts/lint-metadata.mjs`，确保无超字、无全角逗号、无重复占位、无漏查字段。
3. **价格与促销词检查（Guideline 2.3.7）**：全部语言的 `Name / Subtitle`、**截图和预览视频**都不出现价格、免费或促销信息。条款原文点名了截图和预览，写真实价格同样有风险；逐张看图，留意截图里的付费页是否露出价格。截图出现「免费 / Free」属于风险提示，不是必然被拒，由用户决定是否替换。若 `Keywords` 含 `免费 / free`，按经验提示残余风险由用户确认。
4. **第三方商标词检查（Guideline 2.3.7 / 5.2.1）**：全量扫描所有语言的元数据、截图文案、In-App Event 与 CPP，确认无第三方平台或竞品商标名，改为通用场景描述。
5. **自动续期订阅全语言核对（Guideline 3.1.2(c)）**：若含自动续期订阅，**逐个检查每一个已启用语言**（特别注意为 ASO 新增的 `en-GB` / `zh-Hant` / `en-US`）：
   - 后台按语言单独填写的 **隐私政策 URL 字段** 均已补齐；
   - 每个语言的 `Description` 末尾均含订阅周期/扣款/续订/取消说明 + 隐私政策 URL + 可访问的 EULA URL（未设自定义 EULA 时附上 Apple 标准 EULA：`https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`）；
   - 打开链接看内容语言是否与该语言商店页匹配，状态码 200 不代表语言正确；
   - 用 `curl -sIL -o /dev/null -w '%{http_code}\n' "<URL>"` 抽测全部链接（若部分站点防爬虫返回 403/405，提醒用户在浏览器打开人工复核）。
6. **生效时机与在审期操作提示**：
   - 先问清或查明是否已有版本在审。已提审时，默认把名称、副标题、关键词改动放到下一版，不建议只为改文案撤回；
   - `Promotional Text` 免提审立即生效；`Name / Subtitle / Keywords / Description` 需随新版本提交过审后生效；`In-App Event / CPP` 可独立送审；
   - 按实操经验，版本处于 `Waiting for Review`（尚未 `In Review`）时，部分元数据通常可直接编辑保存而无需撤回队列（属后台实操经验，苹果可能随时调整，编辑前先看页面控件是否开放）。
7. **提审安全锁**：若协助在后台保存改动，修改完成后**只点 Save**，逐项回读确认后交由用户自行决定是否提审。
