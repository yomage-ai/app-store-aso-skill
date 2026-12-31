# App Store ASO AI Skill

[简体中文](./README.md) | [English](./README.en.md)

An open-source Apple App Store Optimization (ASO) AI skill for iOS indie developers, compatible with Claude Code, Codex, Cursor, Antigravity, and other agents.

Once installed, just talk to your agent in plain language—it analyzes your project and current store metadata (from your repo, public storefront info, or pasted/authorized App Store Connect fields), checks keyword rankings against competitors, drafts localized store copy with verified character counts, and helps review common compliance issues in your ASO metadata before release.

## What It Helps You Do

1. **Full ASO Audit & Copywriting**: Drafts ready-to-paste copy for App Name (30 chars), Subtitle (30 chars), Keywords (100 chars), localizations (including `en-GB` cross-indexing notes for CN, `zh-Hant`, `en-US`), Promotional Text, IAP display names, In-App Events, and Custom Product Pages, validated with a built-in character linter.
2. **Keyword Rank & Competitor Diagnostics**: Includes a zero-dependency script querying Apple's public Search & Lookup APIs (single or multi-term) to inspect your rank (or live store metadata when unranked), compare top competitors' title lengths and rating counts, and judge which keywords are winnable and what your title and metadata are missing.
3. **Pre-Release ASO Metadata Check**: Checks whether your ASO copy and screenshots match the new release, and flags experience-based compliance risks in store metadata (such as prices or free claims in Name, Subtitle, or screenshots, third-party trademarks in copy/screenshots, or missing Privacy Policy / EULA links across all localizations).

## Installation

```bash
npx skills add yomage-ai/app-store-aso-skill
```

## Usage

After installing, open your AI agent inside your app's project repository (so it can read your codebase and config directly), then just talk to it in plain language:

- **First-time optimization**: `Optimize the App Store ASO for this project and draft final copy for Name, Subtitle, Keywords, and localizations.`
- **Missing from search**: `My app doesn't show up when searching "habit tracker" on the US App Store. Check rankings, compare with top competitors, and suggest fixes.`
- **Pre-release check**: `I'm about to release a new version. Check if our App Store ASO metadata and screenshots match the new features and review common ASO compliance issues.`

> Tip: Apple's public APIs do not expose your Subtitle or 100-character Keywords. If your agent doesn't have App Store Connect access, paste your current Name, Subtitle, and Keywords in chat so existing ranking terms aren't overwritten.

## Included Scripts (Usually Run Automatically by Your Agent)

Two zero-dependency Node.js (20+) scripts are bundled in the installed skill directory (e.g. `.claude/skills/app-store-aso/scripts/` or `.agents/skills/app-store-aso/scripts/`, or under `~/` for global `-g` installs). Your agent invokes them automatically, or you can run them manually:

```bash
# 1. Check keyword rankings & top competitors (supports --terms for multi-term comparison)
node .claude/skills/app-store-aso/scripts/check-rank.mjs --term "pomodoro timer" --country us --app-id YOUR_APP_ID

# 2. Lint character limits & keyword formatting
node .claude/skills/app-store-aso/scripts/lint-metadata.mjs --locale en-US --name "Your Title" --subtitle "Your Subtitle" --keywords "word1,word2"
```

- Public API search ordering is approximate (especially volatile past ~#15) and can differ from live on-device App Store search; verify critical decisions on an actual device.
- Behind an HTTP proxy on Node.js 24+, prefix commands with `NODE_USE_ENV_PROXY=1`. On Windows, prefer PowerShell (UTF-8) when passing non-ASCII search terms.

## Disclaimer

- This skill clearly separates **documented Apple rules** from **empirical ASO practices**. Apple does not publish its exact ranking formula, and results vary by category competition; no specific rank or download outcome is guaranteed.
- **Review scope**: Apple App Review evaluates many areas including functionality, performance, privacy, payments, and content. This skill only assists with checking common compliance issues in **ASO-related metadata and store copy** based on experience—it does **not** cover the full App Review scope or guarantee approval.

## License

[MIT](./LICENSE)
