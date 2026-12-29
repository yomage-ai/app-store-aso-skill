# App Store ASO AI Skill

[简体中文](./README.md) | [English](./README.en.md)

An open-source Apple App Store Optimization (ASO) AI skill for iOS indie developers, compatible with Claude Code, Codex, Cursor, Antigravity, and web AI chats.

Once installed, just talk to your AI in plain language—it audits your App Store Connect metadata, checks live keyword rankings against competitors, drafts localized store copy, and helps review common compliance issues in your ASO metadata before release.

## What It Helps You Do

1. **Full ASO Audit & Copywriting**: Optimize App Name (30 chars), Subtitle (30 chars), Keywords (100 chars), localizations, Promotional Text, IAP display names, In-App Events, and Custom Product Pages.
2. **Keyword Rank Diagnostics**: Includes a zero-dependency script that queries Apple's public Search API to inspect your current rank and compare title length and rating counts against top competitors.
3. **Pre-Release ASO Metadata Check**: Checks whether your ASO copy and screenshots match the new release, and flags experience-based compliance risks in store metadata (such as price/free terms in Name/Subtitle, third-party trademarks in copy/screenshots, or missing Privacy Policy / EULA links in localized subscription descriptions).

## Installation

### Option 1: One-Line CLI (Recommended)

```bash
npx skills add yomage-ai/app-store-aso-skill
```

### Option 2: Git Clone

```bash
# Antigravity / Codex / generic Agent Skills
git clone https://github.com/yomage-ai/app-store-aso-skill.git .agents/skills/app-store-aso

# Claude Code
git clone https://github.com/yomage-ai/app-store-aso-skill.git .claude/skills/app-store-aso
```

### Option 3: No Plugin Needed (Web AI)

Download [`SKILL.md`](./SKILL.md) and drop it directly into any AI chat **together with your app summary, core features, existing store metadata, or repository** so the AI has your project context.

## Example Prompts

After installing, **open your AI agent inside your app's project repository** (so it can read your codebase and config directly), then just talk to it in plain language:

- **First-time optimization**: `Audit and optimize the App Store ASO for this project, and draft final copy for Name, Subtitle, Keywords, and localizations.`
- **Missing from search**: `My app doesn't show up when searching "habit tracker" on the US App Store. Check live rankings, compare with top competitors, and suggest fixes.`
- **Pre-release check**: `I'm about to release a new version. Check if our App Store ASO metadata and screenshots match the new features and review common ASO compliance issues.`

## Included Tool: Live Keyword Rank Checker

Zero dependencies (requires Node.js 18+):

```bash
node scripts/check-rank.mjs --term "pomodoro timer" --country us --app-id YOUR_APP_ID
```

## Disclaimer

- This skill clearly separates **documented Apple rules** from **empirical ASO practices**. Apple does not publish its exact ranking formula, and results vary by category competition; no specific rank or download outcome is guaranteed.
- **Review scope**: Apple App Review evaluates many areas including functionality, performance, privacy, payments, and content. This skill only assists with checking common compliance issues in **ASO-related metadata and store copy** based on experience—it does **not** cover the full App Review scope or guarantee approval.

## License

[MIT](./LICENSE)
