#!/usr/bin/env node
/**
 * Zero-dependency App Store live keyword rank & competitor diagnostic CLI.
 * Queries Apple's public iTunes Search API (read-only, no credentials required).
 *
 * Usage:
 *   node scripts/check-rank.mjs --term "timer" --country us --app-id 123456789 --limit 100
 */

function parseArgs(argv) {
  const args = { country: 'cn', limit: 100, top: 10, json: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--term' || k === '-t') args.term = argv[++i];
    else if (k === '--country' || k === '-c') args.country = (argv[++i] || 'cn').toLowerCase();
    else if (k === '--app-id' || k === '-a') args.appId = String(argv[++i] || '').replace(/^id/i, '');
    else if (k === '--limit' || k === '-l') args.limit = Math.min(200, Math.max(1, Number(argv[++i]) || 100));
    else if (k === '--top') args.top = Math.min(50, Math.max(1, Number(argv[++i]) || 10));
    else if (k === '--json') args.json = true;
    else if (k === '--help' || k === '-h') args.help = true;
  }
  return args;
}

function charLen(str) {
  return Array.from(str || '').length;
}

function median(nums) {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.term) {
    console.log(`Usage:
  node scripts/check-rank.mjs --term "<keyword>" [--country cn|us|tw|hk|gb] [--app-id <id>] [--limit 100] [--top 10] [--json]`);
    process.exit(args.help ? 0 : 1);
  }

  const params = new URLSearchParams({
    term: args.term,
    country: args.country,
    entity: 'software',
    limit: String(args.limit),
  });
  const url = `https://itunes.apple.com/search?${params.toString()}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'app-store-aso-skill/1.0' } });
  if (!res.ok) {
    console.error(`Apple Search API returned HTTP ${res.status}`);
    process.exit(1);
  }
  const data = await res.json();
  const results = Array.isArray(data.results) ? data.results : [];

  const targetIdx = args.appId ? results.findIndex(r => String(r.trackId) === args.appId) : -1;
  const target = targetIdx >= 0 ? results[targetIdx] : null;
  const ahead = targetIdx >= 0 ? results.slice(0, targetIdx) : results.slice(0, Math.min(20, results.length));
  const zeroRatingAhead = ahead.filter(r => (r.userRatingCount || 0) === 0);
  const top20 = results.slice(0, 20);

  const summary = {
    term: args.term,
    country: args.country.toUpperCase(),
    totalReturned: results.length,
    targetAppId: args.appId || null,
    targetRank: targetIdx >= 0 ? targetIdx + 1 : null,
    targetName: target ? target.trackName : null,
    targetNameChars: target ? charLen(target.trackName) : null,
    targetRatingCount: target ? (target.userRatingCount || 0) : null,
    targetAverageRating: target && target.averageUserRating ? Number(target.averageUserRating.toFixed(2)) : null,
    top20MedianRatings: median(top20.map(r => r.userRatingCount || 0)),
    top20AvgTitleChars: top20.length ? Number((top20.reduce((s, r) => s + charLen(r.trackName), 0) / top20.length).toFixed(1)) : 0,
    zeroRatingCountAhead: zeroRatingAhead.length,
    zeroRatingAvgTitleChars: zeroRatingAhead.length
      ? Number((zeroRatingAhead.reduce((s, r) => s + charLen(r.trackName), 0) / zeroRatingAhead.length).toFixed(1))
      : null,
    topCompetitors: results.slice(0, args.top).map((r, i) => ({
      rank: i + 1,
      appId: String(r.trackId),
      name: r.trackName,
      chars: charLen(r.trackName),
      ratings: r.userRatingCount || 0,
      avgRating: r.averageUserRating ? Number(r.averageUserRating.toFixed(2)) : null,
      primaryGenre: r.primaryGenreName || '',
    })),
  };

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log(`\nApp Store Search Snapshot (${summary.country}) | Term: "${summary.term}" | Results: ${summary.totalReturned}`);
  console.log('------------------------------------------------------------------------');
  if (args.appId) {
    if (summary.targetRank) {
      console.log(`Target App (id${args.appId}): #${summary.targetRank} | "${summary.targetName}" (${summary.targetNameChars} chars, ${summary.targetRatingCount} ratings${summary.targetAverageRating ? `, ${summary.targetAverageRating}★` : ''})`);
      console.log(`0-rating apps ranked ahead: ${summary.zeroRatingCountAhead}${summary.zeroRatingAvgTitleChars ? ` (avg title length: ${summary.zeroRatingAvgTitleChars} chars)` : ''}`);
    } else {
      console.log(`Target App (id${args.appId}): NOT found in top ${summary.totalReturned} results.`);
    }
  }
  console.log(`Top 20 Stats: median ratings = ${summary.top20MedianRatings}, avg title length = ${summary.top20AvgTitleChars} chars\n`);
  console.log(`Top ${summary.topCompetitors.length} Results:`);
  for (const c of summary.topCompetitors) {
    const star = c.avgRating ? `${c.avgRating}★` : 'N/A';
    console.log(`  #${String(c.rank).padStart(2, ' ')} | ${String(c.chars).padStart(2, ' ')} chars | ${String(c.ratings).padStart(7, ' ')} ratings (${star}) | [${c.primaryGenre}] ${c.name}`);
  }
  console.log('\nNote: Apple Search API reflects text relevance + storefront data; live on-device App Store rankings also factor in personalization and recent velocity.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
