import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCollection } from '../scripts/lib/pipeline.mjs';

const source = { id: 'bills', name: 'Bills', url: 'https://bills.example.com/list', method: 'page', page: { row: 'li', title: 'a' }, type: 'law', right: ['other'], detect_right: true, only_ip: true, include: 'jan vishwas', first_seen: true, forum: 'government', jurisdiction: 'in' };
const page = (titles) => '<ul>' + titles.map((t) => `<li><a href="/${encodeURIComponent(t)}">${t}</a></li>`).join('') + '</ul>';
const run = (titles, previousSeen, existingItems = [], now = '2026-12-26T09:00:00Z') =>
  runCollection({ sources: [source], existingItems, previousSeen, now: Date.parse(now), getText: async (u) => {
    if (u.endsWith('robots.txt')) return '';
    if (!titles) throw new Error('down');
    return page(titles);
  } });

test('first run only remembers; a later new entry is dated by when we saw it, and flagged', async () => {
  const first = await run(['The Patents Bill, 2005'], {});
  assert.equal(first.items.length, 0);
  const second = await run(['The Trade Marks Bill, 2026', 'The Jan Vishwas Bill, 2026', 'The Ports Bill, 2026', 'The Patents Bill, 2005'], first.seen);
  assert.deepEqual(second.items.map((i) => i.title).sort(), ['The Jan Vishwas Bill, 2026', 'The Trade Marks Bill, 2026']);
  assert.ok(second.items.every((i) => i.first_seen && i.published_at === '2026-12-26T09:00:00.000Z'));
  const third = await run(['The Trade Marks Bill, 2026'], second.seen, second.items, '2026-12-27T09:00:00Z');
  assert.equal(third.items.length, 2);
  assert.ok(third.items.every((i) => i.published_at === '2026-12-26T09:00:00.000Z'));
});

test('a failed visit keeps the memory, and a rebuilt list does not flood the site', async () => {
  const { seen } = await run(['The Patents Bill, 2005'], {});
  assert.deepEqual((await run(null, seen)).seen, seen);
  const many = Array.from({ length: 30 }, (_, i) => `Patent Bill ${i}`);
  assert.equal((await run(many, seen)).items.length, 0);
});
