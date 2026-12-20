import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeXml, rfc822, buildRss } from '../src/lib/feed-xml.mjs';
import { checkFeed } from '../scripts/lib/check-feed.mjs';

const SELF = 'https://example.org/site/feeds/all.xml';
const NOW = Date.parse('2026-12-20T12:00:00Z');
const base = {
  title: 'Test feed',
  description: 'A feed for tests',
  siteUrl: 'https://example.org/site/',
  feedUrl: SELF,
  buildDate: '2026-12-20T11:47:00Z',
};
const item = (n, extra = {}) => ({
  title: `Headline ${n}`,
  link: `https://example.org/news/${n}`,
  guid: `item-${n}`,
  pubDate: '2026-12-19T10:00:00Z',
  description: 'Our one-line summary.',
  categories: ['Trade mark', 'Delhi HC'],
  ...extra,
});

test('escapeXml makes headlines with &, <, > and quotes safe', () => {
  assert.equal(escapeXml(`Tom & Jerry <v.> "Acme" 's`), 'Tom &amp; Jerry &lt;v.&gt; &quot;Acme&quot; &apos;s');
});

test('escapeXml removes control characters that XML forbids', () => {
  assert.equal(escapeXml('Bad\u0000 char\u000B here\u001F'), 'Bad char here');
  assert.equal(escapeXml('Tab\tand newline\nstay'), 'Tab\tand newline\nstay');
});

test('rfc822 gives the date format RSS requires, and rejects nonsense', () => {
  assert.equal(rfc822('2026-12-20T09:00:00Z'), 'Sun, 20 Dec 2026 09:00:00 GMT');
  assert.throws(() => rfc822('not a date'), /Not a valid date/);
});

test('a built feed passes the checker, including awkward headlines', async () => {
  const xml = buildRss({ ...base, items: [item(1), item(2, { title: 'Ram & Shyam <Pvt> Ltd v. "X" — परीक्षा\u0007' })] });
  assert.deepEqual(await checkFeed(xml, SELF, { now: NOW }), []);
});

test('an empty feed is still valid (kept so subscriptions keep working)', async () => {
  assert.deepEqual(await checkFeed(buildRss({ ...base, items: [] }), SELF, { now: NOW }), []);
});

test('the checker catches broken XML', async () => {
  const xml = buildRss({ ...base, items: [item(1)] }).replace('<title>Headline 1</title>', '<title>Headline & 1</title>');
  const problems = await checkFeed(xml, SELF, { now: NOW });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /not well-formed XML/);
});

test('the checker catches repeated guids, relative links, future dates and a wrong self link', async () => {
  const xml = buildRss({
    ...base,
    items: [item(1), item(1, { link: '/relative/path' }), item(3, { pubDate: '2027-06-01T00:00:00Z' })],
  });
  const problems = await checkFeed(xml, 'https://example.org/other.xml', { now: NOW });
  assert.ok(problems.some((p) => /repeats guid item-1/.test(p)));
  assert.ok(problems.some((p) => /no full web link/.test(p)));
  assert.ok(problems.some((p) => /dated in the future/.test(p)));
  assert.ok(problems.some((p) => /atom:link self/.test(p)));
});

test('the checker enforces the entry limit', async () => {
  const items = Array.from({ length: 4 }, (_, n) => item(n));
  const problems = await checkFeed(buildRss({ ...base, items }), SELF, { maxItems: 3, now: NOW });
  assert.ok(problems.some((p) => /more than 3/.test(p)));
});
