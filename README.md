# App Store ASO 优化 AI Skill

[简体中文](./README.md) | [English](./README.en.md)

给 iOS 独立开发者准备的开源苹果商店搜索优化（ASO）AI Skill，支持 Claude Code、Codex、Cursor、Antigravity 等 Agent。

装好之后，不用自己去背苹果后台的各项字段规则，平时直接跟 AI 说一句大白话，它就能帮你分析现状、查竞品排名、写出可直接填入后台的文案，并按经验辅助检查 ASO 相关配置有没有常见的合规问题。

## 它能帮你做什么

1. **首次 / 全量 ASO 优化**：结合你的项目代码与当前商店配置，输出名称、副标题、100 字关键词、多语言（简中 / 繁中 / 美英 / 国区英式英文副索引）、宣传文本、内购名、App 内活动和自定产品页终稿，并用内置校验脚本核对字符上限。
2. **搜不到核心词排障**：自带公开搜索查询脚本（调苹果公开 Search / Lookup API），支持单次多词对比、拉取前排竞品标题长度和评分，帮你判断哪些词打得进去、标题和配置还缺什么。
3. **发版前 ASO 配置自查**：对照新功能检查 ASO 文案和截图是不是最新，并按经验排查 ASO 配置里常见的合规问题（如名称、副标题或截图出现价格、文案或截图带第三方商标、多语言订阅描述及各语言隐私政策/EULA 链接漏填）。

## 安装

```bash
npx skills add yomage-ai/app-store-aso-skill
```

## 怎么用

安装好后，在你的 App 项目仓库目录下打开 Agent（这样 AI 能直接读你的项目代码和配置），不用记固定提示词，直接说大白话就行：

- **第一次优化**：`帮我做一下这个项目的 App Store ASO 优化，给出名称、副标题、关键词和多语言终稿。`
- **搜不到某个词**：`我在 App Store 搜「某某词」找不到我的 App，帮我查下排名和前排竞品对比，看看怎么改。`
- **发新版本前**：`我准备发新版本了，对照这次新功能检查一下 ASO 配置有没有漏项，顺便按经验查一下 ASO 文案的常见合规问题。`

> 提示：苹果公开接口拿不到后台的副标题和 100 字关键词。如果没有给 Agent 后台权限，对话时直接把当前的名称、副标题和关键词贴给它，就能避免漏掉已有排名的词。

## 附带脚本（通常由 Agent 自动调用）

仓库自带两个零依赖小脚本（需要 Node.js 20+）。安装后脚本位于对应 Agent 的 Skills 目录下（例如项目内 `.claude/skills/app-store-aso/scripts/` 或 `.agents/skills/app-store-aso/scripts/`；全局 `-g` 安装则在 `~/.claude/` 或 `~/.agents/` 下），一般让 AI 自动调用即可，也可以手动运行：

```bash
# 1. 查关键词排名与前排竞品（支持 --terms 批量多词对比）
node .claude/skills/app-store-aso/scripts/check-rank.mjs --term "计时器" --country cn --app-id 你的AppID

# 2. 校验终稿字符上限与关键词格式
node .claude/skills/app-store-aso/scripts/lint-metadata.mjs --locale zh-Hans --name "你的标题" --subtitle "你的副标题" --keywords "词1,词2"
```

- 公开接口返回的是近似相关性序位（尤其第 15 名之后会波动），与真机搜索结果可能存在差异，关键决策建议在真机 App Store 复核。
- 若本机开启了 HTTP 代理（Node.js 24+），运行脚本时可加 `NODE_USE_ENV_PROXY=1`；Windows 用户传中文关键词建议使用 PowerShell（UTF-8）而非旧版 CMD。

## 说明

- 本 Skill 严格区分了 **Apple 官方文档明文规则** 与 **行业实测经验**（苹果从未公开完整搜索打分公式，不同品类竞争度不同，优化结果仅供参考，不保证固定排名或下载量）。
- **关于审核范围**：苹果 App Store 审核涵盖功能、性能、隐私、支付、内容等诸多维度。本 Skill 仅根据经验辅助分析和检查 **ASO 相关文案与配置** 的常见合规问题，**不覆盖其他审核项，也不代表检查后就一定能避免拒审**。

## License

[MIT](./LICENSE)
