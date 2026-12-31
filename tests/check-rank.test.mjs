import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/check-rank.mjs', import.meta.url));
const mock = new URL('./fixtures/mock-fetch.mjs', import.meta.url).href;
const run = (args, plan = 'ok') =>
  spawnSync(process.execPath, ['--import', mock, script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, MOCK_PLAN: plan },
  });

test('invalid arguments exit 2', () => {
  for (const args of [
    [],
    ['--term', ''],
    ['--term', 'a', '--terms', 'b,c'],
    ['--term', 'a', '--limit', '1.5'],
    ['--term', 'a', '--limit', '201'],
    ['--term', 'a', '--country', 'china'],
    ['--term', 'a', '--app-id', 'abc'],
    ['--term', 'a', '--nope'],
  ]) {
    assert.equal(run(args).status, 2, args.join(' '));
  }
});

test('reports the target rank and accepts a store URL', () => {
  const r = run(['--term', 'timer', '--app-id', 'https://apps.apple.com/us/app/x/id2?mt=8', '--json']);
  const out = JSON.parse(r.stdout);
  assert.equal(r.status, 0);
  assert.equal(out.targetRank, 2);
  assert.equal(out.topCompetitors[0].termInTitle, 'exact');
});

test('unranked target falls back to store lookup', () => {
  const out = JSON.parse(run(['--term', 'timer', '--app-id', '999', '--json']).stdout);
  assert.equal(out.targetRank, null);
  assert.equal(out.targetFoundInStorefront, true);
  assert.equal(out.targetName, 'Target App');
  assert.equal(out.resultsAtOrBelowTargetRatings, 1);
  assert.equal(out.zeroRatingInResults, 1);
});

test('failed lookup keeps the search results and does not claim the app is missing', () => {
  const r = run(['--term', 'timer', '--app-id', '999', '--json'], 'ok,500');
  const out = JSON.parse(r.stdout);
  assert.equal(r.status, 0);
  assert.equal(out.totalReturned, 2);
  assert.equal(out.targetFoundInStorefront, null);
  assert.match(out.targetLookupError, /500/);
});

test('one 403 is retried', () => {
  assert.equal(run(['--term', 'timer'], '403,ok').status, 0);
});

test('rate limit mid-batch keeps finished terms and lists the rest', () => {
  const r = run(['--terms', 'a,b,c,d', '--json'], 'ok,ok,403');
  const out = JSON.parse(r.stdout);
  assert.equal(r.status, 3);
  assert.equal(out.complete, false);
  assert.deepEqual(out.results.map((s) => s.term), ['a', 'b']);
  assert.deepEqual(out.unfinishedTerms, ['c', 'd']);
  assert.match(r.stderr, /--terms "c,d"/);
});

test('batch keeps its JSON shape when only one term finished', () => {
  const out = JSON.parse(run(['--terms', 'a,b', '--json'], 'ok,403').stdout);
  assert.equal(out.results.length, 1);
});

test('nothing finished exits 3 without output', () => {
  const r = run(['--terms', 'a,b'], '403');
  assert.equal(r.status, 3);
  assert.equal(r.stdout, '');
});
