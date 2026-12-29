# App Store ASO 优化 AI Skill

[简体中文](./README.md) | [English](./README.en.md)

给 iOS 独立开发者准备的开源苹果商店搜索优化（ASO）AI Skill，支持 Claude Code、Codex、Cursor、Antigravity 等 Agent，也支持网页版 AI 直接使用。

装好之后，不用自己去背苹果后台的各项字段规则，平时直接跟 AI 说一句大白话，它就能帮你分析现状、查竞品排名、写出可直接填入后台的文案，并按经验辅助检查 ASO 相关配置有没有常见的合规问题。

## 它能帮你做什么

1. **首次 / 全量 ASO 优化**：检查当前项目的名称、副标题、100 字关键词、多语言、宣传文本、内购名、App 内活动和自定产品页，直接给出完整终稿。
2. **搜不到核心词排障**：自带公开搜索查询脚本，实时抓前排竞品的标题长度和评分对比，判断是不是标题太长稀释权重或少了关键配置。
3. **发版前 ASO 配置自查**：对照新功能检查 ASO 文案和截图是不是最新，并按经验排查 ASO 配置里常见的合规问题（如名称/副标题写价格词、文案或截图带第三方商标、多语言订阅描述漏填隐私政策与 EULA 链接）。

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

如果你用的是网页版 AI，直接下载本仓库的 [`SKILL.md`](./SKILL.md) 拖进对话框，**同时把你的 App 简介、核心功能或现有商店文案（或仓库）发给它**，再让它帮你分析即可。

## 装完怎么用

安装好后，**在你的 App 项目仓库目录下打开你的 AI Agent**（这样 AI 能直接读你的项目代码和配置），不用记固定提示词，直接说大白话就行：

- **第一次优化**：`帮我做一下这个项目的 App Store ASO 优化，给出名称、副标题、关键词和多语言终稿。`
- **搜不到某个词**：`我在 App Store 搜「某某词」找不到我的 App，帮我查下实时排名和前排竞品对比，看看怎么改。`
- **发新版本前**：`我准备发新版本了，对照这次新功能检查一下 ASO 配置有没有漏项，顺便按经验查一下 ASO 文案的常见合规问题。`

## 附带小工具：实时查关键词排名

仓库里带了一个零依赖小脚本（需要 Node.js 18+），可直接查公开商店搜索排名和前排竞品标题长度：

```bash
node scripts/check-rank.mjs --term "计时器" --country cn --app-id 你的AppID
```

## 说明

- 本 Skill 严格区分了 **Apple 官方文档明文规则** 与 **行业实测经验**（苹果从未公开完整搜索打分公式，不同品类竞争度不同，优化结果仅供参考，不保证固定排名或下载量）。
- **关于审核范围**：苹果 App Store 审核涵盖功能、性能、隐私、支付、内容等诸多维度。本 Skill 仅根据经验辅助分析和检查 **ASO 相关文案与配置** 的常见合规问题，**不覆盖其他审核项，也不代表检查后就一定能避免拒审**。

## License

[MIT](./LICENSE)
