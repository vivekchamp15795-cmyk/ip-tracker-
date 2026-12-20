import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseFeed } from '../scripts/lib/rss.mjs';

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

test('reads headline, link and date from an RSS 2.0 feed, and nothing else', async () => {
  const entries = await parseFeed(await fixture('rss2-sample.xml'));
  assert.equal(entries.length, 5);
  assert.deepEqual(Object.keys(entries[0]).sort(), ['link', 'published', 'title']);
  assert.match(entries[0].title, /look-alike/);
  assert.equal(entries[0].published, '2026-12-19T10:30:00.000Z');
  assert.equal(entries[2].published, null); // no date in the feed
  assert.equal(entries[3].link, ''); // no link in the feed
});

test('reads an Atom feed and picks the article link (rel="alternate"), not comment or edit links', async () => {
  const entries = await parseFeed(await fixture('atom-sample.xml'));
  assert.equal(entries.length, 2);
  assert.equal(entries[0].link, 'https://kat.example.com/2026/12/copyright-ai-training.html');
  assert.equal(entries[0].published, '2026-12-19T12:00:00.000Z');
});

test('something that is not a feed gives a readable error', async () => {
  await assert.rejects(parseFeed(await fixture('not-a-feed.html')), /Not a readable RSS\/Atom feed/);
});
