import { test } from 'node:test';
import assert from 'node:assert/strict';
import { longFailures, alertBody } from '../scripts/lib/health.mjs';
import { runCollection } from '../scripts/lib/pipeline.mjs';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const hoursAgo = (h) => new Date(NOW - h * 3_600_000).toISOString();

test('only sources failing for 24 hours or more are reported, longest first', () => {
  const status = { sources: [
    { id: 'a', name: 'A', status: 'error', failing_since: hoursAgo(3), error: 'timeout' },
    { id: 'b', name: 'B', status: 'error', failing_since: hoursAgo(50), error: 'HTTP 404' },
    { id: 'c', name: 'C', status: 'ok', failing_since: null },
    { id: 'd', name: 'D', status: 'error', failing_since: hoursAgo(24), error: 'x | y' },
  ] };
  assert.deepEqual(longFailures(status, NOW).map((s) => s.id), ['b', 'd']);
  const body = alertBody(longFailures(status, NOW), NOW);
  assert.match(body, /\| B \| .* \(2 days\) \| HTTP 404 \|/);
  assert.match(body, /x \/ y/); // a | in the error can't break the table
});

test('"failing since" is kept from the last run while a source keeps failing, and cleared when it recovers', async () => {
  const sources = [{ id: 's', name: 'S', url: 'https://s.example/feed', method: 'rss', right: ['other'], forum: 'media', jurisdiction: 'in', type: 'commentary' }];
  const fail = async () => { throw new Error('HTTP 500'); };
  const first = await runCollection({ sources, getText: fail, now: NOW });
  assert.equal(first.status.sources[0].failing_since, new Date(NOW).toISOString());
  const later = await runCollection({ sources, getText: fail, now: NOW + 3_600_000, previousStatus: first.status });
  assert.equal(later.status.sources[0].failing_since, new Date(NOW).toISOString());
  const rss = '<?xml version="1.0"?><rss version="2.0"><channel><title>t</title><item><title>Patent news</title><link>https://s.example/1</link></item></channel></rss>';
  const ok = async (url) => (url.endsWith('robots.txt') ? '' : rss);
  const recovered = await runCollection({ sources, getText: ok, now: NOW + 7_200_000, previousStatus: later.status });
  assert.equal(recovered.status.sources[0].failing_since, null);
});
