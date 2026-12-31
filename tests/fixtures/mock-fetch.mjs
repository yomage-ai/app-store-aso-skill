// Preloaded with `node --import` so the CLI tests never touch the network.
// MOCK_PLAN is a comma-separated list of HTTP results, one per request; the last one repeats.
const plan = (process.env.MOCK_PLAN || 'ok').split(',');
let calls = 0;
const app = (id, name, ratings) => ({ trackId: id, trackName: name, userRatingCount: ratings, primaryGenreName: 'Utilities' });

globalThis.fetch = async (url) => {
  const step = plan[Math.min(calls++, plan.length - 1)];
  if (step !== 'ok') return new Response('mock failure', { status: Number(step) });
  const isLookup = String(url).includes('/lookup');
  const results = isLookup ? [app(999, 'Target App', 7)] : [app(1, 'Focus Timer', 100), app(2, 'Clock', 0)];
  return new Response(JSON.stringify({ results }), { status: 200 });
};
// Skip the real retry and batch pauses
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => realSetTimeout(fn, ms > 100 && ms < 10000 ? 0 : ms, ...rest);
