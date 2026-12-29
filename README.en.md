# App Store ASO AI Skill

[简体中文](./README.md) | [English](./README.en.md)

An open-source Apple App Store Optimization (ASO) skill for iOS indie developers and AI coding agents (Claude Code, Codex, Cursor, Antigravity, etc.).

Once installed, just talk to your agent in plain language—it audits your App Store Connect metadata, checks live keyword rankings against competitors, drafts localized store copy, and catches common App Review rejections before you submit.

## What It Helps You Do

1. **Full ASO Audit & Copywriting**: Optimize App Name (30 chars), Subtitle (30 chars), Keywords (100 chars), localizations, Promotional Text, IAP display names, In-App Events, and Custom Product Pages.
2. **Keyword Rank Diagnostics**: Includes a zero-dependency script that queries Apple's public Search API to inspect your current rank and compare title length and rating counts against top competitors.
3. **Pre-Submission Compliance Gate**: Catches common metadata rejections (Guideline 2.3.7 price/free terms in Name/Subtitle, 4.1 third-party trademarks, 3.1.2(c) missing Privacy Policy / EULA links across all localizations). When automating App Store Connect in a browser, the agent defaults to **Save only—never Submit for Review** without explicit approval.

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

Download [`SKILL.md`](./SKILL.md) and drop it directly into any AI chat alongside your app description or App Store metadata.

## Example Prompts

- **First-time optimization**: `Audit and optimize the App Store ASO for this project, and draft final copy for Name, Subtitle, Keywords, and localizations.`
- **Missing from search**: `My app doesn't show up when searching "habit tracker" on the US App Store. Check live rankings, compare with top competitors, and suggest fixes.`
- **Pre-release check**: `I'm about to submit a new version. Check if our App Store ASO metadata and screenshots match the new features and scan for review redlines.`

## Included Tool: Live Keyword Rank Checker

Zero dependencies (requires Node.js 18+):

```bash
node scripts/check-rank.mjs --term "pomodoro timer" --country us --app-id YOUR_APP_ID
```

## Disclaimer

- This skill clearly separates **documented Apple rules** from **empirical ASO practices**. Apple does not publish its exact ranking formula, and results vary by category competition.
- For guidance and compliance self-checks only; no specific rank or download outcome is guaranteed.

## License

[MIT](./LICENSE)
