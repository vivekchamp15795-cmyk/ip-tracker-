import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalUrl, itemId, cleanTitle, detectRights, isAboutIP, normaliseEntry } from '../scripts/lib/normalise.mjs';

const source = {
  id: 'example-blog', url: 'https://blog.example.com/feed', type: 'commentary',
  right: ['other'], detect_right: true, forum: 'media', jurisdiction: 'in',
};
const FETCHED = '2026-12-20T09:00:00.000Z';

test('canonicalUrl removes tracking, fragments and trailing slashes, and sorts parameters', () => {
  assert.equal(
    canonicalUrl('HTTPS://Blog.Example.com/post/?utm_source=rss&b=2&a=1#comments'),
    'https://blog.example.com/post?a=1&b=2',
  );
  assert.equal(canonicalUrl('https://example.com/'), 'https://example.com/');
  assert.equal(canonicalUrl('/relative/link/', 'https://example.com/feed'), 'https://example.com/relative/link');
});

test('the same page always gets the same id, different pages get different ids', () => {
  const a = itemId(canonicalUrl('https://example.com/p/?utm_medium=rss'));
  const b = itemId(canonicalUrl('https://example.com/p'));
  const c = itemId(canonicalUrl('https://example.com/q'));
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[0-9a-f]{16}$/);
});

test('cleanTitle decodes entities (even double-encoded), strips tags and tidies spaces', () => {
  assert.equal(cleanTitle('Court&amp;#8217;s   <em>view</em> on &quot;TM&quot;'), 'Court’s view on "TM"');
  assert.equal(cleanTitle('  A &amp; B\n'), 'A & B');
  assert.equal(cleanTitle('x'.repeat(400)).length, 298);
});

test('detectRights finds rights named in a headline', () => {
  assert.deepEqual(detectRights('Patent and trade mark news'), ['patent', 'trademark']);
  assert.deepEqual(detectRights('Copyright piracy: dynamic injunction'), ['copyright']);
  assert.deepEqual(detectRights('Darjeeling tea GI upheld'), ['gi']);
  assert.deepEqual(detectRights('New design act consultation'), ['design']);
  assert.deepEqual(detectRights('Trade secrets and confidential information'), ['confidential']);
  assert.deepEqual(detectRights('UDRP: domain name dispute'), ['domain']);
  assert.deepEqual(detectRights('Weekly round-up'), []);
  // Ordinary words shouldn't trigger a right.
  assert.deepEqual(detectRights('A beautifully designed website'), []);
});

test('normaliseEntry builds an item with the source defaults and detected rights', () => {
  const item = normaliseEntry(
    { title: 'Trade mark win', link: 'https://blog.example.com/a/?utm_source=x', published: '2026-12-19T10:30:00Z' },
    source,
    FETCHED,
  );
  assert.deepEqual(item, {
    id: itemId('https://blog.example.com/a'),
    title: 'Trade mark win',
    url: 'https://blog.example.com/a',
    source_id: 'example-blog',
    published_at: '2026-12-19T10:30:00.000Z',
    fetched_at: FETCHED,
    right: ['trademark'],
    forum: 'media',
    jurisdiction: 'in',
    type: 'commentary',
  });
  assert.equal('summary' in item, false, 'feed text must never become a summary');
});

test('normaliseEntry falls back to the default right when the headline names none', () => {
  const item = normaliseEntry({ title: 'Weekly round-up', link: 'https://blog.example.com/r' }, source, FETCHED);
  assert.deepEqual(item.right, ['other']);
});

test('normaliseEntry does not guess rights when detect_right is off', () => {
  const item = normaliseEntry({ title: 'Copyright news', link: 'https://x.example/c' }, { ...source, detect_right: false, right: ['patent'] }, FETCHED);
  assert.deepEqual(item.right, ['patent']);
});

test('missing, broken or far-future dates become the fetch time', () => {
  const noDate = normaliseEntry({ title: 'A', link: 'https://x.example/1' }, source, FETCHED);
  const broken = normaliseEntry({ title: 'B', link: 'https://x.example/2', published: 'not a date' }, source, FETCHED);
  const future = normaliseEntry({ title: 'C', link: 'https://x.example/3', published: '2027-06-01T00:00:00Z' }, source, FETCHED);
  for (const item of [noDate, broken, future]) assert.equal(item.published_at, FETCHED);
});

test('entries without a headline or a usable link are skipped', () => {
  assert.equal(normaliseEntry({ title: '', link: 'https://x.example/1' }, source, FETCHED), null);
  assert.equal(normaliseEntry({ title: 'No link', link: '' }, source, FETCHED), null);
  assert.equal(normaliseEntry({ title: 'Mail', link: 'mailto:a@b.c' }, source, FETCHED), null);
});

test('only_ip sources keep IP headlines and drop the rest', () => {
  const court = { ...source, only_ip: true, forum: 'hc-delhi' };
  const entry = (title) => ({ title, link: 'https://court.example/' + encodeURIComponent(title), published: FETCHED });
  assert.equal(normaliseEntry(entry('Notification {Re: Enhancement of attestation fees of Oath Commissioners}'), court, FETCHED), null);
  assert.ok(normaliseEntry(entry('Notification {Re: Delhi High Court Intellectual Property Rights Division Rules, 2022}'), court, FETCHED));
  assert.ok(normaliseEntry(entry('Practice Directions {Re: listing of trade mark rectification petitions}'), court, FETCHED));
  // Without only_ip, nothing is dropped.
  assert.ok(normaliseEntry(entry('Notification {Re: Enhancement of attestation fees}'), source, FETCHED));
});

test('isAboutIP recognises IP in general as well as named rights', () => {
  assert.equal(isAboutIP('Constitution of the IP Division'), true);
  assert.equal(isAboutIP('Appointment of IPR Chair Professors'), true);
  assert.equal(isAboutIP('Patents (Amendment) Rules'), true);
  assert.equal(isAboutIP('Adjournment in execution petitions'), false);
});

test('require_date never invents a date: undated and future entries are left out', () => {
  const strict = { ...source, require_date: true };
  const entry = (published) => ({ title: 'Patent notice', link: 'https://x.example/1', published });
  assert.equal(normaliseEntry(entry(null), strict, FETCHED), null);
  assert.equal(normaliseEntry(entry('2026-12-25T00:00:00Z'), strict, FETCHED), null);
  assert.equal(normaliseEntry(entry('2026-12-18T00:00:00Z'), strict, FETCHED).published_at, '2026-12-18T00:00:00.000Z');
});

test('feed_day_offset keeps the publisher\'s own calendar day; exclude and lang work', () => {
  const s = { ...source, feed_day_offset: 8, exclude: '^boas festas', lang: 'pt' };
  const item = normaliseEntry({ title: 'News', link: 'https://x.example/2', published: '2026-11-12T16:00:00Z' }, s, FETCHED);
  assert.equal(item.published_at, '2026-11-12T18:30:00.000Z'); // 13 Nov in India, as in Singapore
  assert.equal(item.date_only, true);
  assert.equal(item.lang, 'pt');
  assert.equal(normaliseEntry({ title: 'Boas festas!', link: 'https://x.example/3', published: FETCHED }, s, FETCHED), null);
});
