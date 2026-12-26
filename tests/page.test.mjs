import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parsePage, parseDate, LayoutChangedError } from '../scripts/lib/page.mjs';

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const PAGE_URL = 'https://office.example.gov/dynamic/news-updates';
// The same selectors as the IP India entry in sources/sources.json.
const config = {
  row: 'table.table tbody tr',
  title: 'td:nth-child(3) a',
  link: 'td:nth-child(3) a',
  date: 'td:nth-child(4)',
  date_format: 'DD-MM-YYYY',
};

test('reads headline, full link and date from each table row', async () => {
  const entries = parsePage(await fixture('listing-table.html'), { ...config, row: 'main table.table tbody tr' }, PAGE_URL);
  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0], {
    title: '\n              Public Notice : Special opportunity for filing replies in trade mark matters\n            ',
    link: 'https://office.example.gov/dynamic/news-details/12',
    published: '2026-12-19T18:30:00.000Z', // midnight 20 Dec in India
    dateOnly: true,
  });
  // Relative links are completed using the page's address; Hindi headlines are kept as they are.
  assert.equal(entries[1].link, 'https://office.example.gov/dynamic/news-details/11');
  assert.equal(entries[1].title, 'परीक्षा परिणाम सूचना');
  // An impossible date (31 February) is treated as "no date".
  assert.equal(entries[2].published, null);
});

test('rows without a headline link are skipped, not counted', async () => {
  const entries = parsePage(await fixture('listing-table.html'), config, PAGE_URL);
  // The nav table's row has no link, the note row has no link: only the 3 real rows remain.
  assert.equal(entries.length, 3);
});

test('a redesigned page with no matching rows is a failure, not "0 new items"', async () => {
  const html = await fixture('listing-changed.html');
  assert.throws(
    () => parsePage(html, config, PAGE_URL),
    (err) => err instanceof LayoutChangedError && /layout may have changed/.test(err.message),
  );
});

test('rows that match but have no headline link are also a layout failure', () => {
  const html = '<table class="table"><tbody><tr><td>1</td><td>x</td><td>No link here</td></tr></tbody></table>';
  assert.throws(() => parsePage(html, config, PAGE_URL), LayoutChangedError);
});

test('missing selectors in sources.json give a clear error', () => {
  assert.throws(() => parsePage('<p></p>', undefined, PAGE_URL), /missing its "page" settings/);
});

test('parseDate reads DD-MM-YYYY with -, / or . as midnight in India', () => {
  assert.deepEqual(parseDate('05-01-2027', 'DD-MM-YYYY'), { iso: '2027-01-04T18:30:00.000Z', dateOnly: true });
  assert.equal(parseDate('05/01/2027', 'DD-MM-YYYY').iso, '2027-01-04T18:30:00.000Z');
  assert.equal(parseDate('05.01.2027', 'DD-MM-YYYY').iso, '2027-01-04T18:30:00.000Z');
  assert.equal(parseDate('13-13-2026', 'DD-MM-YYYY'), null);
  assert.equal(parseDate('', 'DD-MM-YYYY'), null);
});


test('strip_leading_date removes a date written in front of the headline, and the date is still read', () => {
  const html = `<ul class="body"><li><a href="/Documents/n1.pdf">06-07-2026: Public notice on royalties</a></li>
    <li><a href="/Documents/n2.pdf">19.06.2026 Hearing drive</a></li></ul>`;
  const entries = parsePage(html, { row: 'ul.body > li', title: 'a', date: 'a', date_format: 'DD-MM-YYYY', strip_leading_date: true }, 'https://copyright.example.gov/');
  assert.deepEqual(entries.map((e) => e.title), ['Public notice on royalties', 'Hearing drive']);
  assert.equal(entries[0].published, '2026-07-05T18:30:00.000Z');
  assert.equal(entries[0].link, 'https://copyright.example.gov/Documents/n1.pdf');
});

test('dates written as words or year-first are read; impossible or missing ones are not', () => {
  for (const [text, format] of [['10 Dec 2026', 'words'], ['December 10, 2026', 'words'], ['Publish Date：2026/12/10', 'YYYY-MM-DD'], ['/art/2026/12/10/a.html', 'YYYY-MM-DD']]) {
    assert.deepEqual(parseDate(text, format), { iso: '2026-12-09T18:30:00.000Z', dateOnly: true }, text);
  }
  assert.equal(parseDate('soon', 'words'), null);
  assert.equal(parseDate('2026-13-01', 'YYYY-MM-DD'), null);
});

test('":self", attributes and title_remove', () => {
  const html = '<a href="/art/2026/12/4/x.html" title="Full headline here">Full head...</a><li>[0651-1] - New rule [<a href="/FR-2026-11-10/x">TEXT</a>] (10 November 2026)</li>';
  const [a] = parsePage(html, { row: 'a[title]', title: ':self', title_attr: 'title', date: ':self', date_attr: 'href', date_format: 'YYYY-MM-DD' }, PAGE_URL);
  assert.equal(a.title, 'Full headline here');
  assert.equal(a.published, '2026-12-03T18:30:00.000Z');
  const [b] = parsePage(html, { row: 'li', title: ':self', link: 'a', title_remove: '\\[TEXT\\]|\\(\\d+ [a-z]+ \\d+\\)|^\\[[^\\]]*\\] - ' }, PAGE_URL);
  assert.equal(b.title.trim(), 'New rule');
});

test('a section label is replaced by the headline that follows it, and long paragraphs are never copied', () => {
  const html = '<h4><a href="/a">08.12.2026 | Events</a></h4><p>Save the date</p><h4><a href="/b">Events</a></h4><p>' + 'x'.repeat(200) + '</p><h4><a href="/c">Notice No. 7</a></h4><p>detail</p>';
  const entries = parsePage(html, { row: 'h4', title: 'a', title_remove: '^[\\d.]+ \\| ', title_next_if: '^events$' }, PAGE_URL);
  assert.deepEqual(entries.map((e) => e.title), ['Save the date', 'Notice No. 7']);
});
