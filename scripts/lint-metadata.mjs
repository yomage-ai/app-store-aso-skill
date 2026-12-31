#!/usr/bin/env node
/**
 * Zero-dependency App Store metadata character-count & compliance linter.
 * Validates App Store Connect character limits using conservative UTF-16 code units,
 * keyword formatting/deduplication, and common experience-based compliance checks.
 * Requires Node.js 20+.
 *
 * Exit codes:
 *   0 - All hard checks passed (warnings/notes may still be printed)
 *   1 - One or more hard errors found (e.g. character limit exceeded, invalid keyword syntax)
 *   2 - Invalid CLI arguments or malformed JSON input
 */

import fs from 'node:fs';

const LIMITS = {
  name: 30,
  subtitle: 30,
  keywords: 100,
  promotionalText: 170,
  description: 4000,
  whatsNew: 4000,
  // Apple's docs conflict (30/45 vs 35/55): above the lower value warns, above the higher fails
  iapDisplayName: [30, 35],
  iapDescription: [45, 55],
  eventName: 30,
  eventShortDescription: 50,
  eventLongDescription: 120,
};

// Every accepted key is listed here. Anything else is reported as an error, because a
// misspelled field would otherwise be skipped and still look like a pass.
const ROOT_FIELDS = ['hasAutoRenewableSubscription', 'priceTermExceptions', 'locales'];
const LOCALE_FIELDS = [
  'name',
  'subtitle',
  'keywords',
  'promotionalText',
  'description',
  'whatsNew',
  'privacyPolicyUrl',
  'screenshotTexts',
  'iap',
  'inAppEvents',
];
const IAP_FIELDS = ['displayName', 'description'];
const EVENT_FIELDS = ['name', 'shortDescription', 'longDescription'];

// "Free" that means "without X" or is part of a fixed word, not a price claim.
const NON_PRICE_FREE =
  /(?<![\p{L}\p{N}])(?:(?:gluten|sugar|dairy|lactose|nut|meat|fat|alcohol|smoke|nicotine|drug|ads?|hands|distraction|stress|pain|anxiety|worry|debt|cruelty|plastic|wi-?fi)[\s-]+free|free[\s-]?(?:form|hand|style|range|fall|diving|dive|weights?|throws?|kicks?|lance|lancers?|writing))(?![\p{L}\p{N}])/giu;

// `amount: true` marks concrete prices or discounts, which also fail in screenshots.
const PRICE_PATTERNS = [
  { label: '免费', re: /免费|免費|無料|무료/ },
  { label: 'free', re: /(?<![\p{L}\p{N}]|[\p{L}\p{N}]-)free(?![\p{L}\p{N}])/iu },
  { label: 'gratis', re: /(?<![\p{L}\p{N}])(?:gr[aá]tis|gratuite?|gratuit[oa]|kostenlos)(?![\p{L}\p{N}])/iu },
  { label: '特价/特惠', re: /特惠|限时优惠|限時優惠|早鸟|早鳥|特价|特價|半价|半價|打折|零元/ },
  { label: 'N折', amount: true, re: /[\d一二三四五六七八九]\s*折(?![叠疊纸紙线線])/ },
  { label: '% off', amount: true, re: /\d+\s*%\s*off(?![\p{L}\p{N}])/iu },
  {
    label: 'price/currency',
    amount: true,
    re: /[¥￥$€£₩₹]\s*\d|\d+(?:\.\d+)?\s*(?:元(?![素组組宇音]|[一二三]次|方程)|块钱|塊錢|(?:USD|CNY|RMB|EUR|GBP|JPY)\b)/i,
  },
];

// Often promotional, but also legitimate product words (e.g. a discount calculator).
const AMBIGUOUS_PROMO = /折扣|优惠|優惠|促销|促銷|(?<![\p{L}\p{N}])(?:sale|discounts?|deals?)(?![\p{L}\p{N}])/iu;

const NOT_CHECKED = [
  'third-party trademarks in any field',
  'text inside screenshot images unless supplied in screenshotTexts',
  'whether links open and match the locale language',
  'expired offers',
];

const GENERIC_KEYWORDS = new Set(['app', 'apps', '应用', '應用', '软件', '軟體', 'iphone', 'ipad', 'ios']);

const graphemeSegmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

function graphemeLen(str) {
  const s = String(str || '');
  if (!graphemeSegmenter) return Array.from(s).length;
  let n = 0;
  for (const _ of graphemeSegmenter.segment(s)) n++;
  return n;
}

class CliArgError extends Error {}

function printHelp(stream = process.stdout) {
  stream.write(`App Store ASO Metadata Character & Compliance Linter (Zero-Dependency)

Usage:
  node lint-metadata.mjs -f|--file <metadata.json> [--json]
  cat metadata.json | node lint-metadata.mjs --stdin [--json]
  node lint-metadata.mjs --locale zh-Hans --name "..." --subtitle "..." --keywords "..." [options]

Options:
  -f, --file <path>         Read metadata JSON from file
      --stdin               Read metadata JSON from stdin
      --locale <code>       Locale code for inline flags (default: default)
      --name <text>         App Name (<= 30)
      --subtitle <text>     Subtitle (<= 30)
      --keywords <csv>      100-char Keywords (<= 100)
      --promo <text>        Promotional Text (<= 170)
      --description <text>  App Description (<= 4000)
      --privacy-url <url>   Per-locale Privacy Policy URL field
      --has-subscription    Enable auto-renewable subscription checks (3.1.2(c))
      --json                Output machine-readable JSON
  -h, --help                Show this help message

Input JSON format (unknown field names are errors, so typos are never skipped):
  {
    "hasAutoRenewableSubscription": true,
    "priceTermExceptions": ["Free Weights"],   // optional, user-confirmed non-price phrases
    "locales": {
      "zh-Hans": {
        "name": "...",
        "subtitle": "...",
        "keywords": "词1,词2,词3",
        "promotionalText": "...",
        "description": "... Privacy Policy URL ... EULA URL ...",
        "whatsNew": "...",
        "privacyPolicyUrl": "https://example.com/privacy",
        "screenshotTexts": ["text shown in screenshot 1", "..."],
        "iap": [{ "displayName": "...", "description": "..." }],
        "inAppEvents": [{ "name": "...", "shortDescription": "...", "longDescription": "..." }]
      }
    }
  }

Notes:
  - Character limits use conservative UTF-16 code units (str.length), matching observed App Store Connect form behavior. Apple's docs conflict on Keywords: one page says 100 characters, another 100 bytes; the form has the final say.
  - Only checks ASO-related metadata formatting and experience-based risks; does not guarantee App Review approval.
  - Exit codes: 0 = pass, 1 = hard lint errors found, 2 = invalid CLI args or input JSON.
`);
}

function parseArgs(argv) {
  const args = {
    file: null,
    stdin: false,
    json: false,
    help: false,
    locale: 'default',
    name: undefined,
    subtitle: undefined,
    keywords: undefined,
    promo: undefined,
    description: undefined,
    privacyPolicyUrl: undefined,
    hasSubscription: undefined,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') {
      args.help = true;
      continue;
    }
    if (token === '--json') {
      args.json = true;
      continue;
    }
    if (token === '--stdin') {
      args.stdin = true;
      continue;
    }
    if (token === '--has-subscription') {
      args.hasSubscription = true;
      continue;
    }

    let flag = token;
    let inlineVal = null;
    if (token.startsWith('--') && token.includes('=')) {
      const idx = token.indexOf('=');
      flag = token.slice(0, idx);
      inlineVal = token.slice(idx + 1);
    }

    const takeValue = () => {
      if (inlineVal !== null) return inlineVal;
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        throw new CliArgError(`Missing value for ${flag}.`);
      }
      i++;
      return next;
    };

    if (flag === '--file' || flag === '-f') args.file = takeValue();
    else if (flag === '--locale') args.locale = takeValue();
    else if (flag === '--name') args.name = takeValue();
    else if (flag === '--subtitle') args.subtitle = takeValue();
    else if (flag === '--keywords') args.keywords = takeValue();
    else if (flag === '--promo') args.promo = takeValue();
    else if (flag === '--description') args.description = takeValue();
    else if (flag === '--privacy-url') args.privacyPolicyUrl = takeValue();
    else throw new CliArgError(`Unknown option "${token}". Run with --help for usage.`);
  }

  return args;
}

function checkLength(field, value, limitSpec, locale, errors, warnings, counts) {
  if (value === undefined || value === null) return;
  const [safeLimit, limit] = Array.isArray(limitSpec) ? limitSpec : [limitSpec, limitSpec];
  const s = String(value);
  const utf16 = s.length;
  const graphemes = graphemeLen(s);
  counts.push({ locale, field, utf16, graphemes, limit, ok: utf16 <= limit });
  if (utf16 > limit) {
    errors.push(`[${locale}] ${field} exceeds limit: ${utf16}/${limit} UTF-16 chars.`);
    return;
  }
  if (utf16 > safeLimit) {
    warnings.push(
      `[${locale}] ${field} is ${utf16} chars: Apple's docs conflict on this limit (${safeLimit} vs ${limit}); confirm App Store Connect accepts it.`
    );
  }
  if (utf16 !== graphemes) {
    warnings.push(
      `[${locale}] ${field} contains emoji/surrogate characters (${graphemes} visual graphemes = ${utf16}/${limit} UTF-16 code units in App Store Connect).`
    );
  }
}

function checkUnknownFields(where, obj, allowed, errors) {
  for (const key of Object.keys(obj)) {
    if (allowed.includes(key)) continue;
    const norm = key.toLowerCase().replace(/[^a-z]/g, '');
    const hint = allowed.find((f) => f.toLowerCase() === norm);
    errors.push(
      `[${where}] unknown field "${key}" was not checked.${hint ? ` Did you mean "${hint}"?` : ` Allowed: ${allowed.join(', ')}.`}`
    );
  }
}

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function checkObjectList(locale, field, list, allowed, errors, visit) {
  if (list === undefined || list === null) return;
  if (!Array.isArray(list)) {
    errors.push(`[${locale}] ${field} must be an array of objects.`);
    return;
  }
  list.forEach((item, idx) => {
    const where = `${field}[${idx}]`;
    if (!isPlainObject(item)) {
      errors.push(`[${locale}] ${where} must be an object.`);
      return;
    }
    checkUnknownFields(`${locale} ${where}`, item, allowed, errors);
    const strings = {};
    for (const key of allowed) {
      if (assertOptionalString(locale, `${where}.${key}`, item[key], errors)) strings[key] = item[key];
    }
    visit(strings, where);
  });
}

function findPriceTerms(text, exceptions) {
  let t = text;
  for (const phrase of exceptions) t = t.replace(new RegExp(escapeRegExp(phrase), 'gi'), ' ');
  t = t.replace(NON_PRICE_FREE, ' ');
  return {
    price: PRICE_PATTERNS.filter((p) => p.re.test(t)),
    ambiguous: (t.match(AMBIGUOUS_PROMO) || [])[0] || null,
  };
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeywordInText(text, token) {
  if (!text || !token) return false;
  const t = token.toLowerCase();
  const hay = text.toLowerCase();
  if (/^[a-z0-9]+$/i.test(t)) {
    return new RegExp(`(?<![a-z0-9])${escapeRegExp(t)}(?![a-z0-9])`, 'i').test(hay);
  }
  return hay.includes(t);
}

function normalizeUrl(url) {
  return String(url || '')
    .trim()
    .replace(/[.,;:!?)'"”’\]>}]+$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

function extractUrlsWithContext(text) {
  const re = /https?:\/\/[^\s)）>，。；、"'“”<>]+/gi;
  const seen = new Set();
  const out = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0].replace(/[.,;:!?)'"”’\]>}]+$/, '');
    const norm = normalizeUrl(raw);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    const start = Math.max(0, m.index - 40);
    const windowBefore = text.slice(start, m.index);
    // Keep only the current label/clause after the last sentence/line break or previous URL
    const parts = windowBefore.split(/[\n。；;!?！？]|(?:\.\s)/);
    const contextBefore = parts[parts.length - 1] || '';
    out.push({ raw, norm, contextBefore });
  }
  return out;
}

function assertOptionalString(locale, field, val, errors) {
  if (val === undefined || val === null) return true;
  if (typeof val !== 'string') {
    errors.push(`[${locale}] ${field} must be a string (got ${Array.isArray(val) ? 'array' : typeof val}).`);
    return false;
  }
  return true;
}

function lintLocale(locale, data, hasSub, priceExceptions, errors, warnings, notes, counts) {
  checkUnknownFields(locale, data, LOCALE_FIELDS, errors);
  if (!LOCALE_FIELDS.some((f) => data[f] !== undefined && data[f] !== null)) {
    errors.push(`[${locale}] has no metadata to check.`);
    return;
  }
  const nameOk = assertOptionalString(locale, 'name', data.name, errors);
  const subOk = assertOptionalString(locale, 'subtitle', data.subtitle, errors);
  const kwOk = assertOptionalString(locale, 'keywords', data.keywords, errors);
  const promoOk = assertOptionalString(locale, 'promotionalText', data.promotionalText, errors);
  const descOk = assertOptionalString(locale, 'description', data.description, errors);
  const newsOk = assertOptionalString(locale, 'whatsNew', data.whatsNew, errors);
  const privOk = assertOptionalString(locale, 'privacyPolicyUrl', data.privacyPolicyUrl, errors);

  const name = nameOk ? data.name : undefined;
  const subtitle = subOk ? data.subtitle : undefined;
  const keywords = kwOk ? data.keywords : undefined;
  const promo = promoOk ? data.promotionalText : undefined;
  const desc = descOk ? data.description : undefined;
  const privacyPolicyUrl = privOk ? data.privacyPolicyUrl : undefined;

  checkLength('name', name, LIMITS.name, locale, errors, warnings, counts);
  checkLength('subtitle', subtitle, LIMITS.subtitle, locale, errors, warnings, counts);
  checkLength('keywords', keywords, LIMITS.keywords, locale, errors, warnings, counts);
  checkLength('promotionalText', promo, LIMITS.promotionalText, locale, errors, warnings, counts);
  checkLength('description', desc, LIMITS.description, locale, errors, warnings, counts);
  checkLength('whatsNew', newsOk ? data.whatsNew : undefined, LIMITS.whatsNew, locale, errors, warnings, counts);

  if (typeof name === 'string' && name.trim().length < 2) {
    errors.push(`[${locale}] name must be at least 2 characters.`);
  }
  if (typeof keywords === 'string' && !keywords.trim()) {
    errors.push(`[${locale}] keywords is empty.`);
  }

  // Guideline 2.3.7 names app names, subtitles, screenshots and previews explicitly
  const checkPrice = (field, val, isHard) => {
    if (!val) return;
    const { price, ambiguous } = findPriceTerms(val, priceExceptions);
    if (price.length) {
      (price.some(isHard) ? errors : warnings).push(
        `[${locale}] ${field} contains price/promo term (${price.map((p) => `"${p.label}"`).join(', ')}) — high risk under Guideline 2.3.7. If it is not a price claim, confirm with the user and list the phrase in "priceTermExceptions".`
      );
    } else if (ambiguous) {
      warnings.push(`[${locale}] ${field} contains "${ambiguous}" — fine as a product feature, risky as a promotion (2.3.7).`);
    }
  };
  checkPrice('name', name, () => true);
  checkPrice('subtitle', subtitle, () => true);

  const shots = data.screenshotTexts;
  if (shots !== undefined && shots !== null) {
    if (!Array.isArray(shots) || shots.some((t) => typeof t !== 'string')) {
      errors.push(`[${locale}] screenshotTexts must be an array of strings.`);
    } else {
      // "Free" in screenshots is a review risk but not a certain rejection
      shots.forEach((t, idx) => checkPrice(`screenshotTexts[${idx}]`, t, (p) => p.amount));
    }
  }

  // Keywords formatting & deduplication
  if (keywords !== undefined && keywords !== null) {
    const kwStr = String(keywords);
    if (/[，、]/.test(kwStr)) {
      errors.push(`[${locale}] keywords uses full-width comma/pause mark ("，" or "、"); use ASCII "," only.`);
    }
    if (/,\s+|\s+,/.test(kwStr)) {
      warnings.push(`[${locale}] keywords has spaces around commas; remove spaces to avoid wasting characters.`);
    }
    if (/,,/.test(kwStr) || kwStr.startsWith(',') || kwStr.endsWith(',')) {
      warnings.push(`[${locale}] keywords has empty comma-separated entries.`);
    }

    const tokens = kwStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const seen = new Set();
    const dupes = [];
    for (const t of tokens) {
      const key = t.toLowerCase();
      if (seen.has(key)) dupes.push(t);
      seen.add(key);
    }
    if (dupes.length) {
      warnings.push(`[${locale}] keywords contains duplicate entries: ${dupes.join(', ')}.`);
    }

    const titleAndSub = `${name || ''} ${subtitle || ''}`;
    const titleDupes = tokens.filter((t) => t.length >= 2 && containsKeywordInText(titleAndSub, t));
    if (titleDupes.length) {
      warnings.push(
        `[${locale}] keywords repeats terms already in name/subtitle (wasted slots): ${titleDupes.join(', ')}.`
      );
    }

    const genericHits = tokens.filter((t) => GENERIC_KEYWORDS.has(t.toLowerCase()));
    if (genericHits.length) {
      warnings.push(
        `[${locale}] keywords includes low-value generic terms (${genericHits.join(', ')}) that Apple already indexes automatically.`
      );
    }

    if (tokens.some((t) => /免费|免費|(?<![\w-])(free|gratis)(?![\w-])/i.test(t))) {
      notes.push(
        `[${locale}] keywords includes "免费/free": common empirical practice, but Guideline 2.3.7 literally covers all metadata; user should weigh residual review risk.`
      );
    }

    if (kwStr.length > 0 && kwStr.length < 85) {
      notes.push(
        `[${locale}] keywords uses only ${kwStr.length}/100 chars — consider filling unused space with high-intent scene terms.`
      );
    }
  }

  // en-GB visible-field guard
  if (locale.toLowerCase() === 'en-gb') {
    for (const [field, val] of [
      ['name', name],
      ['subtitle', subtitle],
      ['promotionalText', promo],
      ['description', desc],
    ]) {
      if (val && /[\u4e00-\u9fff]/.test(String(val))) {
        warnings.push(
          `[${locale}] visible field "${field}" contains Chinese characters — UK users see this field; keep visible fields in natural English and put cross-locale Chinese terms only in invisible "keywords".`
        );
      }
    }
  }

  // Subscription compliance checks per locale
  if (hasSub) {
    const fieldPrivNorm =
      privacyPolicyUrl && /^https?:\/\/\S+$/i.test(privacyPolicyUrl.trim())
        ? normalizeUrl(privacyPolicyUrl)
        : null;
    if (!fieldPrivNorm) {
      errors.push(
        `[${locale}] missing valid per-locale "privacyPolicyUrl" (App Store Connect App Privacy / localized metadata field).`
      );
    }
    if (!desc || !desc.trim()) {
      errors.push(
        `[${locale}] missing "description" — required for auto-renewable subscription compliance checks (3.1.2(c)).`
      );
    } else {
      const urls = extractUrlsWithContext(desc);
      const isPrivacy = (u) =>
        (fieldPrivNorm && u.norm === fieldPrivNorm) ||
        /privacy/i.test(u.raw) ||
        /privacy|隐私|隱私|プライバシー|개인정보/i.test(u.contextBefore);
      const isTerms = (u) =>
        /eula|terms/i.test(u.raw) ||
        /eula|terms|(?:使用|服务|服務|用户|用戶|许可|許可)(?:条款|條款|协议|協議)|利用規約|이용약관/i.test(u.contextBefore);
      const privacyUrlEntry = urls.find(isPrivacy);
      const others = urls.filter((u) => u !== privacyUrlEntry);
      const termsUrlEntry = others.find(isTerms);
      // Labels exist in too many languages to recognize them all. A missing link is an error;
      // a link whose purpose is unclear is a warning for the agent to open and confirm.
      if (!privacyUrlEntry) {
        if (urls.length >= 2) {
          warnings.push(`[${locale}] could not tell which description URL is the Privacy Policy; open the links to confirm.`);
        } else {
          errors.push(`[${locale}] description missing Privacy Policy URL for auto-renewable subscription (3.1.2(c)).`);
        }
      }
      if (!termsUrlEntry) {
        if (others.length && urls.length >= 2) {
          warnings.push(
            `[${locale}] could not tell which description URL is the Terms of Use / EULA; open the links to confirm: ${others.map((u) => u.raw).join(', ')}`
          );
        } else {
          errors.push(
            `[${locale}] description missing distinct Terms of Use / EULA URL for auto-renewable subscription (3.1.2(c)).`
          );
        }
      }
    }
  }

  checkObjectList(locale, 'iap', data.iap, IAP_FIELDS, errors, (item, where) => {
    checkLength(`${where}.displayName`, item.displayName, LIMITS.iapDisplayName, locale, errors, warnings, counts);
    checkLength(`${where}.description`, item.description, LIMITS.iapDescription, locale, errors, warnings, counts);
    checkPrice(`${where}.displayName`, item.displayName, () => false);
  });

  checkObjectList(locale, 'inAppEvents', data.inAppEvents, EVENT_FIELDS, errors, (ev, where) => {
    checkLength(`${where}.name`, ev.name, LIMITS.eventName, locale, errors, warnings, counts);
    checkLength(`${where}.shortDescription`, ev.shortDescription, LIMITS.eventShortDescription, locale, errors, warnings, counts);
    checkLength(`${where}.longDescription`, ev.longDescription, LIMITS.eventLongDescription, locale, errors, warnings, counts);
    checkPrice(`${where}.name`, ev.name, () => false);
  });
}

function parseJson(text) {
  // PowerShell writes UTF-8 files with a BOM, which JSON.parse rejects
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

function loadInput(args) {
  if (args.file && args.stdin) {
    throw new CliArgError('Use either --file or --stdin, not both.');
  }
  if (args.file) {
    let text;
    try {
      text = fs.readFileSync(args.file, 'utf8');
    } catch (e) {
      throw new CliArgError(`Cannot read file "${args.file}": ${e.code === 'ENOENT' ? 'file not found' : e.message}`);
    }
    try {
      return parseJson(text);
    } catch (e) {
      throw new CliArgError(`Invalid JSON in ${args.file}: ${e.message}`);
    }
  }
  if (args.stdin) {
    const text = fs.readFileSync(0, 'utf8');
    try {
      return parseJson(text);
    } catch (e) {
      throw new CliArgError(`Invalid JSON on stdin: ${e.message}`);
    }
  }

  if (
    args.name === undefined &&
    args.subtitle === undefined &&
    args.keywords === undefined &&
    args.promo === undefined &&
    args.description === undefined
  ) {
    throw new CliArgError('Provide --file, --stdin, or at least one inline metadata flag (--name/--subtitle/--keywords/--promo).');
  }

  return {
    hasAutoRenewableSubscription: args.hasSubscription,
    locales: {
      [args.locale]: {
        name: args.name,
        subtitle: args.subtitle,
        keywords: args.keywords,
        promotionalText: args.promo,
        description: args.description,
        privacyPolicyUrl: args.privacyPolicyUrl,
      },
    },
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp(process.stdout);
    process.exit(0);
  }

  const input = loadInput(args);
  const locales = isPlainObject(input) && isPlainObject(input.locales) ? input.locales : null;
  if (!locales || !Object.keys(locales).length) {
    throw new CliArgError('Input JSON must include a non-empty "locales" object.');
  }

  if (
    input.hasAutoRenewableSubscription !== undefined &&
    typeof input.hasAutoRenewableSubscription !== 'boolean'
  ) {
    throw new CliArgError(
      `"hasAutoRenewableSubscription" must be a boolean (true or false), got ${typeof input.hasAutoRenewableSubscription}.`
    );
  }
  const hasSub = Boolean(input.hasAutoRenewableSubscription);
  const priceExceptions = input.priceTermExceptions ?? [];
  if (!Array.isArray(priceExceptions) || priceExceptions.some((p) => typeof p !== 'string' || !p.trim())) {
    throw new CliArgError('"priceTermExceptions" must be an array of non-empty strings.');
  }
  const errors = [];
  const warnings = [];
  const notes = [];
  const counts = [];

  checkUnknownFields('input', input, ROOT_FIELDS, errors);
  if (input.hasAutoRenewableSubscription === undefined) {
    notes.push('[input] subscription checks were skipped: set hasAutoRenewableSubscription to true or false.');
  }
  if (priceExceptions.length) {
    notes.push(`[input] price check ignored user-confirmed phrases: ${priceExceptions.join(', ')}.`);
  }

  for (const [locale, data] of Object.entries(locales)) {
    if (!isPlainObject(data)) {
      errors.push(`[${locale}] locale value must be an object.`);
      continue;
    }
    lintLocale(locale, data, hasSub, priceExceptions, errors, warnings, notes, counts);
  }

  // en-GB keywords only help the China storefront when they add terms zh-Hans does not have
  const words = (loc) => {
    const d = Object.entries(locales).find(([k]) => k.toLowerCase() === loc)?.[1];
    return typeof d?.keywords === 'string' ? d.keywords.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) : [];
  };
  const zhWords = new Set(words('zh-hans'));
  const shared = words('en-gb').filter((t) => zhWords.has(t));
  if (shared.length) {
    warnings.push(`[en-GB] keywords repeats zh-Hans keywords (wasted slots in the China storefront): ${shared.join(', ')}.`);
  }

  const report = {
    passed: errors.length === 0,
    errorCount: errors.length,
    warningCount: warnings.length,
    noteCount: notes.length,
    counts,
    errors,
    warnings,
    notes,
    notChecked: NOT_CHECKED,
  };

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('\nASO Metadata Lint Report (UTF-16 App Store Connect counts)');
    console.log('------------------------------------------------------------------------');
    for (const c of counts) {
      const status = c.ok ? 'OK  ' : 'FAIL';
      const extra = c.utf16 !== c.graphemes ? ` (${c.graphemes} visual)` : '';
      console.log(`  [${status}] ${c.locale} | ${c.field}: ${c.utf16}/${c.limit}${extra}`);
    }
    if (errors.length) {
      console.log('\nErrors (must fix):');
      for (const e of errors) console.log(`  - ${e}`);
    }
    if (warnings.length) {
      console.log('\nWarnings (recommended to fix):');
      for (const w of warnings) console.log(`  - ${w}`);
    }
    if (notes.length) {
      console.log('\nNotes:');
      for (const n of notes) console.log(`  - ${n}`);
    }
    console.log(`\nNot checked by this script (review separately): ${NOT_CHECKED.join('; ')}.`);
    console.log(`\nResult: ${report.passed ? 'PASSED' : 'FAILED'} (${errors.length} errors, ${warnings.length} warnings, ${notes.length} notes)`);
  }

  process.exitCode = report.passed ? 0 : 1;
}

try {
  main();
} catch (err) {
  if (err instanceof CliArgError) {
    console.error(`Error: ${err.message}\n`);
    printHelp(process.stderr);
    process.exit(2);
  }
  console.error(`Unexpected error: ${err && err.message ? err.message : String(err)}`);
  process.exit(2);
}
