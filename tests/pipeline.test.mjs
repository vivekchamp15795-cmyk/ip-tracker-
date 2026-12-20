// The whole run with fake websites: no network is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runCollection } from '../scripts/lib/pipeline.mjs';

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-20T09:00:00Z');

const sources = [
  { id: 'rss-blog', name: 'RSS blog', url: 'https://blog.example.com/feed', method: 'rss', type: 'commentary', right: ['other'], detect_right: true, forum: 'media', jurisdiction: 'in' },
  { id: 'atom-blog', name: 'Atom blog', url: 'https://kat.example.com/feeds/posts/default', method: 'rss', type: 'commentary', right: ['other'], detect_right: true, forum: 'media', jurisdiction: 'uk' },
  { id: 'down', name: 'Broken site', url: 'https://down.example.com/feed', method: 'rss', type: 'notice', right: ['patent'], forum: 'ip-office', jurisdiction: 'in' },
  { id: 'blocked', name: 'Blocked by robots', url: 'https://blocked.example.com/feed', method: 'rss', type: 'notice', right: ['patent'], forum: 'ip-office', jurisdiction: 'in' },
  { id: 'switched-off', name: 'Switched off', url: 'https://off.example.com/feed', method: 'rss', enabled: false, type: 'notice', right: ['patent'], forum: 'ip-office', jurisdiction: 'in' },
  { id: 'html-page', name: 'Page source', url: 'https://page.example.com/list', method: 'page', page: { row: 'table.table tbody tr', title: 'td:nth-child(3) a', date: 'td:nth-child(4)', date_format: 'DD-MM-YYYY' }, type: 'notice', right: ['other'], detect_right: true, forum: 'ip-office', jurisdiction: 'in' },
  { id: 'redesigned', name: 'Redesigned page', url: 'https://redesign.example.com/list', method: 'page', page: { row: 'table.table tbody tr', title: 'td:nth-child(3) a' }, type: 'notice', right: ['other'], forum: 'ip-office', jurisdiction: 'in' },
];

/** A fake internet built from the fixture files. */
async function fakeWeb() {
  const pages = {
    'https://blog.example.com/robots.txt': 'User-agent: *\nDisallow: /wp-admin/\n',
    'https://blog.example.com/feed': await fixture('rss2-sample.xml'),
    'https://kat.example.com/feeds/posts/default': await fixture('atom-sample.xml'),
    'https://blocked.example.com/robots.txt': 'User-agent: *\nDisallow: /\n',
    'https://page.example.com/list': await fixture('listing-table.html'),
    'https://redesign.example.com/list': await fixture('listing-changed.html'),
  };
  const requested = [];
  const getText = async (url) => {
    requested.push(url);
    if (url.startsWith('https://down.example.com/')) throw new Error('Timed out after 20 seconds');
    if (url in pages) return pages[url];
    const err = new Error('Server answered 404');
    err.status = 404;
    throw err;
  };
  return { getText, requested };
}

test('collects good sources, records failures, and never throws', async () => {
  const { getText } = await fakeWeb();
  const { items, status } = await runCollection({ sources, getText, now: NOW });

  const byId = Object.fromEntries(status.sources.map((s) => [s.id, s]));
  assert.equal(byId['rss-blog'].status, 'ok');
  assert.equal(byId['atom-blog'].status, 'ok');
  assert.equal(byId.down.status, 'error');
  assert.match(byId.down.error, /robots\.txt|Timed out/);
  assert.equal(byId.blocked.status, 'error');
  assert.match(byId.blocked.error, /robots\.txt does not allow/);
  assert.equal(byId['html-page'].status, 'ok');
  assert.equal(byId.redesigned.status, 'error');
  assert.match(byId.redesigned.error, /layout may have changed/);
  assert.equal(byId['switched-off'].status, 'skipped');

  // RSS feed: 5 entries; one has no link (skipped), one is older than 30 days (dropped) → 3 kept.
  assert.equal(byId['rss-blog'].items_in_feed, 5);
  assert.equal(byId['rss-blog'].items_kept, 3);
  assert.equal(byId['atom-blog'].items_kept, 2);
  // Page: 3 rows with links (the nav table's row has none).
  assert.equal(byId['html-page'].items_kept, 3);
  assert.equal(items.length, 8);

  // Newest first, tracking stripped, tags applied.
  assert.ok(items.every((it, i) => i === 0 || items[i - 1].published_at >= it.published_at));
  const pack = items.find((i) => i.title.includes('look-alike'));
  assert.equal(pack.url, 'https://blog.example.com/2026/12/look-alike-packs');
  assert.deepEqual(pack.right, ['trademark']);
  assert.equal(pack.jurisdiction, 'in');
  const upc = items.find((i) => i.title.includes('UPC'));
  assert.deepEqual(upc.right, ['other']);
  assert.equal(upc.url, 'https://kat.example.com/2026/12/upc-year.html');
  assert.ok(items.every((i) => !('summary' in i)));

  // Page items: date-only, today's notice uses the time we first saw it, rights read from the headline.
  const today = items.find((i) => i.title.startsWith('Public Notice'));
  assert.equal(today.published_at, new Date(NOW).toISOString());
  assert.equal(today.date_only, true);
  assert.deepEqual(today.right, ['trademark']);
  const older = items.find((i) => i.title === 'परीक्षा परिणाम सूचना');
  assert.equal(older.published_at, '2026-12-14T18:30:00.000Z');
  assert.equal(older.date_only, true);
});

test('only one feed request per source per run, after its robots.txt', async () => {
  const { getText, requested } = await fakeWeb();
  await runCollection({ sources, getText, now: NOW });
  const feedRequests = requested.filter((u) => !u.endsWith('/robots.txt'));
  assert.deepEqual(feedRequests.sort(), [
    'https://blog.example.com/feed',
    'https://kat.example.com/feeds/posts/default',
    'https://page.example.com/list',
    'https://redesign.example.com/list',
  ]);
});

test('a second run adds no duplicates, keeps the first fetch time and counts 0 new', async () => {
  const web = await fakeWeb();
  const first = await runCollection({ sources, getText: web.getText, now: NOW });
  const second = await runCollection({ sources, existingItems: first.items, getText: web.getText, now: NOW + 30 * 60_000 });
  assert.equal(second.items.length, first.items.length);
  assert.ok(second.status.sources.every((s) => s.new_items === 0));
  assert.deepEqual(second.items.map((i) => i.fetched_at), first.items.map((i) => i.fetched_at));
});

test('items from a failing source are kept from the last run; removed sources are dropped', async () => {
  const kept = { id: 'k1', title: 'Old notice', url: 'https://down.example.com/n1', source_id: 'down', published_at: '2026-12-15T00:00:00.000Z', fetched_at: '2026-12-15T00:10:00.000Z', right: ['patent'], forum: 'ip-office', jurisdiction: 'in', type: 'notice' };
  const orphan = { ...kept, id: 'o1', title: 'From a deleted source', url: 'https://gone.example.com/x', source_id: 'gone' };
  const { getText } = await fakeWeb();
  const { items, status } = await runCollection({ sources, existingItems: [kept, orphan], getText, now: NOW });
  assert.ok(items.some((i) => i.id === 'k1'));
  assert.ok(!items.some((i) => i.id === 'o1'));
  assert.equal(status.sources.find((s) => s.id === 'down').last_item_at, '2026-12-15T00:00:00.000Z');
});

test('items older than 30 days are dropped', async () => {
  const ancient = { id: 'x', title: 'Ancient', url: 'https://blog.example.com/x', source_id: 'rss-blog', published_at: '2026-11-01T00:00:00.000Z', fetched_at: '2026-11-01T00:00:00.000Z', right: ['other'], forum: 'media', jurisdiction: 'in', type: 'commentary' };
  const { getText } = await fakeWeb();
  const { items } = await runCollection({ sources, existingItems: [ancient], getText, now: NOW });
  assert.ok(!items.some((i) => i.id === 'x'));
});
