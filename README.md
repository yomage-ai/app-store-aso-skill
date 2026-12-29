# App Store ASO 优化 AI Skill

[简体中文](./README.md) | [English](./README.en.md)

给 iOS 独立开发者和编程 Agent（Claude Code、Codex、Cursor、Antigravity 等）准备的开源苹果商店搜索优化（ASO）Skill。

装好之后，不用自己去背苹果后台的规则和红线，平时直接跟 AI 说一句大白话，它就能帮你分析现状、查竞品排名、写出可直接填入后台的文案，并在发版前排掉常见拒审坑。

## 它能帮你做什么

1. **首次 / 全量 ASO 优化**：检查当前项目的名称、副标题、100 字关键词、多语言、宣传文本、内购名、App 内活动和自定产品页，直接给出完整终稿。
2. **搜不到核心词排障**：自带公开搜索查询脚本，实时抓前排竞品的标题长度和评分对比，判断是不是标题太长稀释权重或少了关键配置。
3. **发版提审前合规体检**：自动排查常见拒审雷区（名称/副标题禁写免费、文案截图禁第三方商标、多语言订阅描述补齐隐私政策与 EULA 链接），如果让 AI 操作浏览器填后台，默认**只点保存，不擅自提审**。

## 安装方法

### 方式一：一行命令安装（推荐）

```bash
npx skills add yomage-ai/app-store-aso-skill
```

### 方式二：Git Clone 到项目或全局 Skills 目录

```bash
# Antigravity / Codex / 通用 Agent Skills
git clone https://github.com/yomage-ai/app-store-aso-skill.git .agents/skills/app-store-aso

# Claude Code
git clone https://github.com/yomage-ai/app-store-aso-skill.git .claude/skills/app-store-aso
```

### 方式三：不用装插件，直接发给任何 AI

如果你用的是网页版 AI，直接下载本仓库的 [`SKILL.md`](./SKILL.md) 拖进对话框即可使用。

## 装完怎么用

安装后不需要记固定提示词，直接对你的 AI 助手说就行：

- **第一次优化**：`帮我做一下这个项目的 App Store ASO 优化，给出名称、副标题、关键词和多语言终稿。`
- **搜不到某个词**：`我在 App Store 搜「某某词」找不到我的 App，帮我查下实时排名和前排竞品对比，看看怎么改。`
- **发新版本前**：`我准备提审新版本了，对照这次新功能检查一下 ASO 配置有没有漏项或踩审核红线。`

## 附带小工具：实时查关键词排名

仓库里带了一个零依赖小脚本（需要 Node.js 18+），可直接查公开商店搜索排名和前排竞品标题长度：

```bash
node scripts/check-rank.mjs --term "计时器" --country cn --app-id 你的AppID
```

## 说明

- 本 Skill 严格区分了 **Apple 官方文档明文规则** 与 **行业实测经验**（苹果从未公开完整搜索打分公式，不同品类竞争度不同，结果仅供参考）。
- 本仓库仅提供通用优化方法与合规自查，不保证固定排名或下载量。

## License

[MIT](./LICENSE)
