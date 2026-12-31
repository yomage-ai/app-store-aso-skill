#!/usr/bin/env node
/**
 * Zero-dependency App Store live keyword rank & competitor diagnostic CLI.
 * Queries Apple's public iTunes Search & Lookup APIs (read-only, no credentials required).
 * Requires Node.js 20+.
 *
 * Exit codes:
 *   0 - Success
 *   2 - Invalid CLI arguments
 *   3 - Network / Apple API / JSON parse error (multi-term runs still print the terms that finished)
 */

const REQUEST_TIMEOUT_MS = 15000;
const RATE_LIMIT_RETRY_DELAY_MS = 2000;
const BATCH_PAUSE_MS = 400;

const graphemeSegmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

function printHelp(stream = process.stdout) {
  stream.write(`App Store Live Keyword Rank & Competitor Diagnostic (Zero-Dependency)

Usage:
  node check-rank.mjs --term "<keyword>" [options]
  node check-rank.mjs --terms "<k1>,<k2>,<k3>" [options]

Options:
  -t, --term <text>       Single keyword to search (mutually exclusive with --terms)
      --terms <csv>       Comma-separated keywords for multi-term comparison
  -c, --country <code>    Two-letter App Store storefront code (default: cn)
  -a, --app-id <id|url>   Target App Store numeric ID, id123456, or apps.apple.com URL
  -l, --limit <1..200>    Max results requested from Apple API (default: 200)
      --top <1..50>       Number of top competitors shown in detail (default: 10)
      --json              Output machine-readable JSON
  -h, --help              Show this help message

Examples:
  node check-rank.mjs --term "计时器" --country cn --app-id 123456789
  node check-rank.mjs --terms "timer,habit tracker,pomodoro" --country us --app-id 123456789
  node check-rank.mjs --term="pomodoro timer" --country=us --json

Notes:
  - Requires Node.js 20+. Behind an HTTP proxy on Node 24+, set NODE_USE_ENV_PROXY=1.
  - Apple Search API ordering is approximate (especially volatile past ~#15) and does
    not expose Subtitle or Keywords; verify key decisions on a real iPhone.
  - Exit codes: 0 = ok, 2 = invalid arguments, 3 = network/API error
    (a multi-term run still prints finished terms and lists the ones to retry).
`);
}

class CliArgError extends Error {}
class ApiError extends Error {}

function parseAppId(raw) {
  const s = String(raw || '').trim();
  if (!s) throw new CliArgError('Missing value for --app-id.');
  const urlMatch = s.match(/\/id(\d+)(?:[/?#]|$)/i);
  if (urlMatch) return urlMatch[1];
  const bare = s.replace(/^id/i, '');
  if (!/^\d+$/.test(bare)) {
    throw new CliArgError(
      `Invalid --app-id "${raw}". Expected numeric App ID (e.g. 123456789), id123456789, or an apps.apple.com URL.`
    );
  }
  return bare;
}

function parseIntInRange(raw, flagName, min, max) {
  if (!/^-?\d+$/.test(String(raw || '').trim())) {
    throw new CliArgError(`Invalid ${flagName} "${raw}". Expected an integer between ${min} and ${max}.`);
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new CliArgError(`${flagName} must be an integer between ${min} and ${max} (got ${raw}).`);
  }
  return n;
}

function parseArgs(argv) {
  const args = {
    terms: [],
    country: 'cn',
    limit: 200,
    top: 10,
    json: false,
    help: false,
    appId: null,
  };

  let singleTerm = null;
  let multiTermsRaw = null;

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

    let flag = token;
    let inlineVal = null;
    if (token.startsWith('--') && token.includes('=')) {
      const eqIdx = token.indexOf('=');
      flag = token.slice(0, eqIdx);
      inlineVal = token.slice(eqIdx + 1);
    }

    const takeValue = () => {
      if (inlineVal !== null) {
        if (inlineVal.length === 0) throw new CliArgError(`Missing value for ${flag}.`);
        return inlineVal;
      }
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('-')) {
        throw new CliArgError(`Missing value for ${flag}.`);
      }
      i++;
      return next;
    };

    if (flag === '--term' || flag === '-t') {
      singleTerm = takeValue().trim();
      if (!singleTerm) throw new CliArgError('--term cannot be empty.');
    } else if (flag === '--terms') {
      multiTermsRaw = takeValue();
    } else if (flag === '--country' || flag === '-c') {
      const cc = takeValue().trim().toLowerCase();
      if (!/^[a-z]{2}$/.test(cc)) {
        throw new CliArgError(`Invalid --country "${cc}". Expected a 2-letter ISO code (e.g. cn, us, gb, tw, hk).`);
      }
      args.country = cc;
    } else if (flag === '--app-id' || flag === '-a') {
      args.appId = parseAppId(takeValue());
    } else if (flag === '--limit' || flag === '-l') {
      args.limit = parseIntInRange(takeValue(), '--limit', 1, 200);
    } else if (flag === '--top') {
      args.top = parseIntInRange(takeValue(), '--top', 1, 50);
    } else {
      throw new CliArgError(`Unknown option "${token}". Run with --help for usage.`);
    }
  }

  if (args.help) return args;

  if (singleTerm && multiTermsRaw) {
    throw new CliArgError('Use either --term or --terms, not both.');
  }
  if (singleTerm) {
    args.terms = [singleTerm];
  } else if (multiTermsRaw) {
    args.terms = multiTermsRaw
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!args.terms.length) {
      throw new CliArgError('--terms must contain at least one non-empty keyword.');
    }
  } else {
    throw new CliArgError('Missing required --term or --terms argument.');
  }

  return args;
}

function charLen(str) {
  const s = String(str || '');
  if (graphemeSegmenter) {
    let count = 0;
    for (const _ of graphemeSegmenter.segment(s)) count++;
    return count;
  }
  return Array.from(s).length;
}

function median(nums) {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function avgTitleChars(items) {
  if (!items.length) return null;
  const total = items.reduce((sum, item) => sum + charLen(item.trackName), 0);
  return Number((total / items.length).toFixed(1));
}

function classifyTermInTitle(title, term) {
  const normTitle = String(title || '').toLowerCase();
  const normTerm = String(term || '').trim().toLowerCase();
  if (!normTerm || !normTitle) return 'none';
  if (normTitle.includes(normTerm)) return 'exact';

  const compactTitle = normTitle.replace(/\s+/g, '');
  const compactTerm = normTerm.replace(/\s+/g, '');
  if (compactTitle.includes(compactTerm)) return 'exact';

  const parts = normTerm.split(/[\s\-_·,:：|/]+/).filter(Boolean);
  if (parts.length > 1 && parts.some((p) => p.length >= 2 && normTitle.includes(p))) {
    return 'partial';
  }
  // CJK partial overlap: only apply single-char overlap when the query itself contains CJK characters
  if (/[\u4e00-\u9fff]/.test(compactTerm)) {
    const termChars = Array.from(compactTerm);
    const matched = termChars.filter((ch) => compactTitle.includes(ch)).length;
    if (termChars.length >= 2 && matched >= Math.ceil(termChars.length * 0.5) && matched >= 2) {
      return 'partial';
    }
  }
  return 'none';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAppleJson(url, contextLabel) {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': 'app-store-aso-skill/1.0' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      const reason =
        err && err.name === 'TimeoutError'
          ? `request timed out after ${REQUEST_TIMEOUT_MS / 1000}s`
          : err && err.message
            ? err.message
            : String(err);
      throw new ApiError(
        `${contextLabel} network error: ${reason}. If you use an HTTP proxy on Node 24+, try NODE_USE_ENV_PROXY=1.`
      );
    }

    const bodyText = await res.text();
    if ((res.status === 403 || res.status === 429) && attempt < maxAttempts) {
      await sleep(RATE_LIMIT_RETRY_DELAY_MS);
      continue;
    }
    if (!res.ok) {
      const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 200);
      if (res.status === 403 || res.status === 429) {
        throw new ApiError(
          `${contextLabel} was rate-limited by Apple (HTTP ${res.status}). Wait ~1 minute and retry.`
        );
      }
      if (res.status === 400) {
        throw new ApiError(
          `${contextLabel} rejected request (HTTP 400 — check --country or query parameters). Response: ${snippet || '(empty)'}`
        );
      }
      throw new ApiError(
        `${contextLabel} returned HTTP ${res.status}. Response: ${snippet || '(empty)'}`
      );
    }

    try {
      return JSON.parse(bodyText);
    } catch {
      const snippet = bodyText.replace(/\s+/g, ' ').trim().slice(0, 200);
      throw new ApiError(
        `${contextLabel} returned non-JSON response (possible proxy/captive portal). Body preview: ${snippet || '(empty)'}`
      );
    }
  }
  throw new ApiError(`${contextLabel} failed after retries.`);
}

async function lookupApp(appId, country) {
  const params = new URLSearchParams({ id: appId, country, entity: 'software' });
  const data = await fetchAppleJson(`https://itunes.apple.com/lookup?${params.toString()}`, 'Apple Lookup API');
  const results = Array.isArray(data.results) ? data.results : [];
  const app = results.find((r) => String(r.trackId) === appId) || results[0] || null;
  if (!app) return null;
  return {
    appId: String(app.trackId),
    name: app.trackName || '',
    chars: charLen(app.trackName),
    utf16Len: (app.trackName || '').length,
    ratings: typeof app.userRatingCount === 'number' ? app.userRatingCount : 0,
    avgRating:
      typeof app.averageUserRating === 'number' ? Number(app.averageUserRating.toFixed(2)) : null,
    primaryGenre: app.primaryGenreName || '',
    version: app.version || null,
    languages: Array.isArray(app.languageCodesISO2A) ? app.languageCodesISO2A : [],
  };
}

function toAppSummary(r) {
  return {
    appId: String(r.trackId),
    name: r.trackName || '',
    chars: charLen(r.trackName),
    utf16Len: (r.trackName || '').length,
    ratings: typeof r.userRatingCount === 'number' ? r.userRatingCount : 0,
    avgRating:
      typeof r.averageUserRating === 'number' ? Number(r.averageUserRating.toFixed(2)) : null,
    primaryGenre: r.primaryGenreName || '',
    version: r.version || null,
    languages: Array.isArray(r.languageCodesISO2A) ? r.languageCodesISO2A : [],
  };
}

async function queryTerm(term, args, cachedLookup) {
  const params = new URLSearchParams({
    term,
    country: args.country,
    entity: 'software',
    limit: String(args.limit),
  });
  const data = await fetchAppleJson(`https://itunes.apple.com/search?${params.toString()}`, `Apple Search API ("${term}")`);
  const results = Array.isArray(data.results) ? data.results : [];

  const targetIdx = args.appId ? results.findIndex((r) => String(r.trackId) === args.appId) : -1;
  const targetHit = targetIdx >= 0 ? toAppSummary(results[targetIdx]) : null;

  let targetLookupError = null;
  let targetLookup = cachedLookup.fetched ? cachedLookup.data : null;
  if (args.appId && !targetHit && !cachedLookup.fetched) {
    try {
      targetLookup = await lookupApp(args.appId, args.country);
      cachedLookup.fetched = true;
      cachedLookup.data = targetLookup;
    } catch (err) {
      // Keep the search results; only the target's own store info is unknown
      if (!(err instanceof ApiError)) throw err;
      targetLookupError = err.message;
    }
  }

  const targetInfo = targetHit || targetLookup;
  const sampleSize = Math.min(20, results.length);
  const topSample = results.slice(0, sampleSize);
  const zeroRatingTopSample = topSample.filter((r) => (r.userRatingCount || 0) === 0);

  const ahead = targetIdx >= 0 ? results.slice(0, targetIdx) : null;
  const zeroRatingAhead = ahead ? ahead.filter((r) => (r.userRatingCount || 0) === 0) : null;

  // Being unranked is a different problem from ranking low: if many apps with no more ratings
  // than the target are listed, ratings alone cannot explain why the target is missing.
  const zeroRatingInResults = results.filter((r) => (r.userRatingCount || 0) === 0).length;
  const atOrBelowTargetRatings = targetInfo
    ? results.filter((r) => String(r.trackId) !== args.appId && (r.userRatingCount || 0) <= targetInfo.ratings).length
    : null;

  const top10 = results.slice(0, Math.min(10, results.length));
  const top10ExactTitleMatches = top10.filter((r) => classifyTermInTitle(r.trackName, term) === 'exact').length;

  return {
    term,
    country: args.country.toUpperCase(),
    fetchedAt: new Date().toISOString(),
    limitRequested: args.limit,
    totalReturned: results.length,
    sampleSize,
    targetAppId: args.appId,
    targetRank: targetIdx >= 0 ? targetIdx + 1 : null,
    targetFoundInStorefront: args.appId && !targetLookupError ? Boolean(targetInfo) : null,
    targetLookupError,
    targetName: targetInfo ? targetInfo.name : null,
    targetNameChars: targetInfo ? targetInfo.chars : null,
    targetNameUtf16Len: targetInfo ? targetInfo.utf16Len : null,
    targetTermInTitle: targetInfo ? classifyTermInTitle(targetInfo.name, term) : null,
    targetRatingCount: targetInfo ? targetInfo.ratings : null,
    targetAverageRating: targetInfo ? targetInfo.avgRating : null,
    targetPrimaryGenre: targetInfo ? targetInfo.primaryGenre : null,
    targetLanguages: targetInfo ? targetInfo.languages : null,
    topSampleMedianRatings: median(topSample.map((r) => r.userRatingCount || 0)),
    topSampleAvgTitleChars: avgTitleChars(topSample) ?? 0,
    top10SampleSize: top10.length,
    top10ExactTitleMatches,
    zeroRatingInTopSample: zeroRatingTopSample.length,
    zeroRatingInTopSampleAvgTitleChars: avgTitleChars(zeroRatingTopSample),
    zeroRatingInResults,
    resultsAtOrBelowTargetRatings: atOrBelowTargetRatings,
    zeroRatingAheadOfTarget: zeroRatingAhead ? zeroRatingAhead.length : null,
    zeroRatingAheadOfTargetAvgTitleChars: zeroRatingAhead ? avgTitleChars(zeroRatingAhead) : null,
    topCompetitors: results.slice(0, args.top).map((r, i) => ({
      rank: i + 1,
      appId: String(r.trackId),
      name: r.trackName || '',
      chars: charLen(r.trackName),
      termInTitle: classifyTermInTitle(r.trackName, term),
      ratings: typeof r.userRatingCount === 'number' ? r.userRatingCount : 0,
      avgRating:
        typeof r.averageUserRating === 'number' ? Number(r.averageUserRating.toFixed(2)) : null,
      primaryGenre: r.primaryGenreName || '',
    })),
    caveats: [
      'Apple Search API ordering is approximate (especially volatile past ~#15) and differs from personalized on-device App Store search.',
      'Public Apple APIs do not expose competitors Subtitle or 100-char Keywords.',
      'Character counts use Unicode grapheme clusters (Intl.Segmenter); App Store Connect form validation uses UTF-16 code units (see targetNameUtf16Len).',
    ],
  };
}

function formatSingleReport(s) {
  const lines = [];
  lines.push(
    `\nApp Store Search Snapshot (${s.country}) | Term: "${s.term}" | Returned: ${s.totalReturned} (limit=${s.limitRequested})`
  );
  lines.push('--------------------------------------------------------------------------------');

  if (s.targetAppId) {
    if (s.targetRank) {
      const star = s.targetAverageRating !== null ? `, ${s.targetAverageRating}★` : '';
      lines.push(
        `Target App (id${s.targetAppId}): ~#${s.targetRank} (API order) | "${s.targetName}" (${s.targetNameChars} chars, titleMatch=${s.targetTermInTitle}, ${s.targetRatingCount} ratings${star}) [${s.targetPrimaryGenre}]`
      );
      lines.push(
        `0-rating apps ranked ahead of target: ${s.zeroRatingAheadOfTarget}${s.zeroRatingAheadOfTargetAvgTitleChars !== null ? ` (avg title: ${s.zeroRatingAheadOfTargetAvgTitleChars} chars)` : ''}`
      );
    } else if (s.targetFoundInStorefront) {
      const star = s.targetAverageRating !== null ? `, ${s.targetAverageRating}★` : '';
      const limitHint = s.limitRequested < 200 ? ' — try --limit 200' : '';
      lines.push(`Target App (id${s.targetAppId}): NOT found in top ${s.totalReturned} results${limitHint}.`);
      lines.push(
        `  Live Store Lookup (${s.country}): "${s.targetName}" (${s.targetNameChars} chars, titleMatch=${s.targetTermInTitle}, ${s.targetRatingCount} ratings${star}) [${s.targetPrimaryGenre}]`
      );
      lines.push(
        `  Listed apps with no more ratings than target: ${s.resultsAtOrBelowTargetRatings}/${s.totalReturned} (0-rating: ${s.zeroRatingInResults})`
      );
    } else if (s.targetLookupError) {
      lines.push(
        `Target App (id${s.targetAppId}): NOT found in top ${s.totalReturned} results; store availability unknown (${s.targetLookupError})`
      );
    } else {
      lines.push(
        `Target App (id${s.targetAppId}): NOT found in search AND NOT found in ${s.country} Lookup API (app may not be available in ${s.country} or ID is wrong).`
      );
    }
  }

  if (s.totalReturned === 0) {
    lines.push(`No search results returned for "${s.term}" in ${s.country}.`);
  } else {
    lines.push(
      `Top ${s.sampleSize} Stats: median ratings = ${s.topSampleMedianRatings}, avg title = ${s.topSampleAvgTitleChars} chars, 0-rating in Top ${s.sampleSize} = ${s.zeroRatingInTopSample}${s.zeroRatingInTopSampleAvgTitleChars !== null ? ` (avg title: ${s.zeroRatingInTopSampleAvgTitleChars} chars)` : ''}`
    );
    lines.push(
      `Top ${s.top10SampleSize} Exact Title Matches: ${s.top10ExactTitleMatches}/${s.top10SampleSize} contain "${s.term}" verbatim`
    );
    lines.push(`\nTop ${s.topCompetitors.length} Results:`);

    for (const c of s.topCompetitors) {
      const star = c.avgRating !== null ? `${c.avgRating}★` : 'N/A';
      const matchTag = c.termInTitle === 'exact' ? 'EXACT' : c.termInTitle === 'partial' ? 'PART ' : 'NONE ';
      lines.push(
        `  #${String(c.rank).padStart(2, ' ')} | ${String(c.chars).padStart(2, ' ')} chars | ${matchTag} | ${String(c.ratings).padStart(7, ' ')} ratings (${star}) | [${c.primaryGenre}] ${c.name}`
      );
    }
  }

  lines.push(
    '\nNote: Apple Search API ordering is approximate (especially past ~#15) and does not expose Subtitle/Keywords. Keep --limit consistent across checks and verify key terms on a real device.'
  );
  return lines.join('\n');
}

function formatBatchSummary(summaries) {
  const lines = [];
  lines.push(`\nMulti-Term Comparison Summary (${summaries[0].country}, limit=${summaries[0].limitRequested})`);
  lines.push('================================================================================');
  lines.push('Term | Rank | Returned | TopN Median Ratings | TopN Avg Title | Top10 Exact | 0-Rating(TopN)');
  lines.push('--- | --- | --- | --- | --- | --- | ---');
  for (const s of summaries) {
    const rankStr = !s.targetAppId
      ? '-'
      : s.targetRank
        ? `~#${s.targetRank}`
        : s.targetFoundInStorefront || s.targetLookupError
          ? `>${s.totalReturned}`
          : 'NOT_IN_STORE';
    lines.push(
      `${s.term} | ${rankStr} | ${s.totalReturned} | ${s.topSampleMedianRatings} | ${s.topSampleAvgTitleChars} chars | ${s.top10ExactTitleMatches}/${s.top10SampleSize} | ${s.zeroRatingInTopSample}`
    );
  }
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp(process.stdout);
    process.exit(0);
  }

  const cachedLookup = { fetched: false, data: null };
  const summaries = [];
  let failure = null;

  for (let i = 0; i < args.terms.length; i++) {
    if (i > 0) await sleep(BATCH_PAUSE_MS);
    try {
      summaries.push(await queryTerm(args.terms[i], args, cachedLookup));
    } catch (err) {
      if (!(err instanceof ApiError) || !summaries.length) throw err;
      // Stop instead of hammering a rate-limited API, but keep what already finished
      failure = { error: err.message, unfinishedTerms: args.terms.slice(i) };
      break;
    }
  }
  if (failure) {
    process.exitCode = 3;
    console.error(
      `Error: ${failure.error}\nFinished ${summaries.length}/${args.terms.length} terms (results kept). Retry later with: --terms "${failure.unfinishedTerms.join(',')}"`
    );
  }

  if (args.json) {
    if (args.terms.length === 1) {
      console.log(JSON.stringify(summaries[0], null, 2));
    } else {
      console.log(
        JSON.stringify(
          {
            country: args.country.toUpperCase(),
            limitRequested: args.limit,
            fetchedAt: new Date().toISOString(),
            targetAppId: args.appId,
            complete: !failure,
            unfinishedTerms: failure ? failure.unfinishedTerms : [],
            error: failure ? failure.error : null,
            results: summaries,
          },
          null,
          2
        )
      );
    }
    return;
  }

  if (summaries.length > 1) {
    console.log(formatBatchSummary(summaries));
  }
  for (const s of summaries) {
    console.log(formatSingleReport(s));
  }
}

main().catch((err) => {
  if (err instanceof CliArgError) {
    console.error(`Error: ${err.message}\n`);
    printHelp(process.stderr);
    process.exit(2);
  }
  if (err instanceof ApiError) {
    console.error(`Error: ${err.message}`);
    process.exit(3);
  }
  console.error(`Unexpected error: ${err && err.message ? err.message : String(err)}`);
  process.exit(3);
});
