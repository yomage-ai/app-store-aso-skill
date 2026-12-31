import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/lint-metadata.mjs', import.meta.url));
const raw = (input, args = ['--stdin', '--json']) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', input });
const lint = (locale, data, root = {}) => {
  const r = raw(JSON.stringify({ hasAutoRenewableSubscription: false, ...root, locales: { [locale]: data } }));
  return { status: r.status, ...JSON.parse(r.stdout) };
};
const name = (text, root) => lint('en-US', { name: text }, root);

test('misspelled or unknown fields fail instead of being skipped', () => {
  const r = lint('zh-Hans', { name: '计时器', Subtitle: 'x', promotional_text: 'y', title: 'z' });
  assert.equal(r.status, 1);
  assert.equal(r.errorCount, 3);
  assert.match(r.errors.join(), /Did you mean "subtitle"/);
  assert.match(r.errors.join(), /Did you mean "promotionalText"/);
  assert.equal(lint('en-US', { name: 'Timer', iap: [{ name: 'Pro' }] }).status, 1);
  assert.equal(lint('en-US', { name: 'Timer', iap: { displayName: 'Pro' } }).status, 1);
  assert.equal(name('Timer', { hasSubscription: true }).status, 1);
});

test('empty input fails', () => {
  assert.equal(lint('en-US', {}).status, 1);
  assert.equal(name('').status, 1);
  assert.equal(lint('en-US', { keywords: '' }).status, 1);
});

test('character limits', () => {
  for (const [field, max] of [['name', 30], ['subtitle', 30], ['keywords', 100], ['promotionalText', 170], ['description', 4000], ['whatsNew', 4000]]) {
    assert.equal(lint('en-US', { [field]: 'a'.repeat(max) }).status, 0, `${field} at limit`);
    assert.equal(lint('en-US', { [field]: 'a'.repeat(max + 1) }).status, 1, `${field} over limit`);
  }
  for (const [field, safe, max] of [['displayName', 30, 35], ['description', 45, 55]]) {
    const at = (n) => lint('en-US', { iap: [{ [field]: 'a'.repeat(n) }] });
    assert.equal(at(safe).warningCount, 0);
    assert.equal(at(safe + 1).warningCount, 1);
    assert.equal(at(max).status, 0);
    assert.equal(at(max + 1).status, 1);
  }
  assert.equal(lint('en-US', { inAppEvents: [{ shortDescription: 'a'.repeat(51) }] }).status, 1);
});

test('price and promo claims fail in name and subtitle', () => {
  for (const t of ['Free Timer', 'Free-Timer', 'Timer 50% OFF', 'Timer $9', 'Timer 9.9 USD', '限时免费计时器', '半价计时器', '早鸟特惠计时器', '计时器五折', '计时器9元', '計時器￥9', '無料タイマー', 'Timer Grátis']) {
    assert.equal(name(t).status, 1, t);
    assert.equal(lint('en-US', { subtitle: t }).status, 1, `subtitle: ${t}`);
  }
});

test('screenshots: amounts fail, free claims warn', () => {
  for (const t of ['每月9元', 'Only $4.99', '50% OFF', '年费五折']) {
    assert.equal(lint('en-US', { screenshotTexts: [t] }).status, 1, t);
  }
  for (const t of ['永久免费', 'Free forever']) {
    const r = lint('en-US', { screenshotTexts: ['Focus', t] });
    assert.equal(r.status, 0, t);
    assert.equal(r.warningCount, 1, t);
  }
});

test('en-GB keywords that repeat zh-Hans are flagged', () => {
  const r = JSON.parse(raw(JSON.stringify({ locales: { 'zh-Hans': { keywords: '倒计时,秒表' }, 'en-GB': { keywords: 'clock,秒表' } } })).stdout);
  assert.match(r.warnings.join(), /秒表/);
  assert.doesNotMatch(r.warnings.join(), /倒计时/);
});

test('a pass still says what was not checked', () => {
  assert.match(name('Timer').notChecked.join(), /trademarks/);
});

test('words that only look like prices pass', () => {
  for (const t of ['Gluten Free Recipes', 'Ad-Free Focus', 'Hands Free Cue', 'Free Weights Log', 'Freehand Sketch', '8块腹肌训练', '三折叠桌面', '118元素周期表', '3元一次方程']) {
    const r = name(t);
    assert.equal(r.status, 0, `${t}: ${r.errors}`);
  }
});

test('ambiguous promo words warn, confirmed phrases are allowed and noted', () => {
  const r = name('折扣计算器');
  assert.equal(r.status, 0);
  assert.equal(r.warningCount, 1);
  assert.equal(name('Free Fall Game').status, 0);
  assert.equal(name('Free Runner').status, 1);
  const ok = name('Free Runner', { priceTermExceptions: ['free runner'] });
  assert.equal(ok.status, 0);
  assert.match(ok.notes.join(), /free runner/);
  assert.equal(name('Free Runner Free', { priceTermExceptions: ['Free Runner'] }).status, 1);
});

test('keyword formatting', () => {
  assert.equal(lint('zh-Hans', { keywords: '倒计时，秒表' }).status, 1);
  const r = lint('zh-Hans', { name: '番茄钟', keywords: '番茄, 秒表,秒表,app,免费' });
  assert.equal(r.status, 0);
  assert.equal(r.warningCount, 4);
  assert.match(r.notes.join(), /2\.3\.7/);
});

const sub = (locale, description, privacyPolicyUrl = 'https://a.com/p1') =>
  lint(locale, { name: 'Timer', description, privacyPolicyUrl }, { hasAutoRenewableSubscription: true });

test('subscription links are recognized by label or URL', () => {
  for (const [locale, text] of [
    ['zh-Hans', '隐私政策：https://a.com/p1\n服务条款：https://a.com/p2'],
    ['zh-Hans', '隐私政策：https://a.com/p1。用户协议：https://a.com/p2。'],
    ['zh-Hant', '隱私權政策：https://a.com/p1\n服務條款：https://a.com/p2'],
    ['ja', 'プライバシーポリシー：https://a.com/p1\n利用規約：https://a.com/p2'],
    ['en-US', 'Privacy: https://a.com/p1 Terms: https://a.com/p2'],
  ]) {
    const r = sub(locale, text);
    assert.equal(r.status, 0, `${text}: ${r.errors}`);
    assert.equal(r.warningCount, 0, `${text}: ${r.warnings}`);
  }
});

test('unclear link purpose warns, missing link fails', () => {
  const unclear = sub('de-DE', 'Datenschutz: https://a.com/p1\nNutzungsbedingungen: https://a.com/p2');
  assert.equal(unclear.status, 0);
  assert.equal(unclear.warningCount, 1);
  assert.equal(sub('en-US', 'Privacy: https://a.com/p1').status, 1);
  assert.equal(sub('en-US', 'Privacy: https://a.com/p1 Terms: https://a.com/p1').status, 1);
  assert.equal(sub('en-US', 'No links').status, 1);
  assert.equal(sub('en-US', 'Privacy: https://a.com/p1 Terms: https://a.com/p2', '').status, 1);
  assert.equal(lint('en-US', { name: 'Timer' }, { hasAutoRenewableSubscription: true }).status, 1);
});

test('omitted subscription flag is reported', () => {
  const r = JSON.parse(raw('{"locales":{"en-US":{"name":"Timer"}}}').stdout);
  assert.match(r.notes.join(), /subscription checks were skipped/);
});

test('en-GB visible fields warn on Chinese text', () => {
  assert.equal(lint('en-GB', { name: '计时器' }).warningCount, 1);
});

test('input errors exit 2 and a BOM is accepted', () => {
  assert.equal(raw('not json').status, 2);
  assert.equal(raw('[]').status, 2);
  assert.equal(raw('{"locales":[]}').status, 2);
  assert.equal(raw('{"hasAutoRenewableSubscription":"yes","locales":{"en-US":{"name":"Timer"}}}').status, 2);
  assert.equal(raw('\uFEFF{"locales":{"en-US":{"name":"Timer"}}}').status, 0);
  assert.equal(raw('', ['--name', 'Timer', '--json']).status, 0);
});
