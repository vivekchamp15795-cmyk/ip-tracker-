// The judgment finder, with made-up cases and no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, rightsFromJudgment, looksLikeIP, courtIn, readableName, partyKey, benchFromJudgment, parseDelhiList, mayBeIP, parseKanoonFeed, parseSpicyWeekly, parseBarBulletin } from '../scripts/lib/judgment-parse.mjs';
import { toRecord, addJudgments } from '../scripts/lib/judgment-store.mjs';
import { findJudgments, KANOON_ROUND } from '../scripts/lib/finder.mjs';

const row = (no, date, a, b, file) => `<tr><td>1</td><td>${no}</td><td>${date}</td><td>${a}</td><td>${b}</td><td><a href="https://delhihighcourt.nic.in/app/showFileJudgment/${file}">Download</a></td></tr>`;
const table = (...rows) => `<table><tr><td>Sr</td><td>Case</td></tr>${rows.join('')}</table>`;
const IP_TEXT = `CORAM:\n   HON'BLE MS. JUSTICE ASHA RAO\n\n JUDGMENT\n Trade Marks Act, 1999. ${'The trademark was copied. '.repeat(12)}`;

test('dates are read as the day in India', () => {
  assert.equal(dayOf('21 December, 2026'), '2026-12-21');
  assert.equal(dayOf('24 Dec 2026'), '2026-12-24');
  assert.equal(dayOf('soon'), null);
});

test('an IP judgment is told apart from other cases that use the same words', () => {
  assert.deepEqual(rightsFromJudgment(IP_TEXT), ['trademark']);
  assert.deepEqual(rightsFromJudgment(`Arbitration Act. ${'patent illegality '.repeat(30)}`), []);
  assert.deepEqual(rightsFromJudgment('A loan secured on a trademark under the Trade Marks Act.'), [], 'one mention is not enough');
  assert.equal(looksLikeIP('appeal under Section 117A of the Patents Act, 1970'), true);
  assert.equal(looksLikeIP('the patent error in the order'), false);
  assert.equal(looksLikeIP('Acme vs Assistant Controller Of Patents And Designs'), true);
});

test('courts, judges and party names', () => {
  assert.equal(courtIn('Madras HC revokes patent').forum, 'hc-madras');
  assert.deepEqual(courtIn('Karnataka High Court holds'), { forum: 'hc-other', name: 'Karnataka High Court' });
  assert.equal(courtIn('A court in Texas'), null);
  assert.equal(benchFromJudgment(IP_TEXT), 'Justice Asha Rao');
  assert.equal(benchFromJudgment('no judge named'), '');
  assert.equal(readableName('FDC LIMITED'), 'FDC Limited');
  assert.equal(readableName('JOHNSON AND JOHNSON PTE. LTD. AND ANR'), 'Johnson and Johnson Pte. Ltd. and Anr');
  assert.equal(partyKey('M/S The Acme Co vs HTTPS//ZENITH.COM'), 'acme|zenith');
});

test('Delhi list: only cases that may be about IP are opened', () => {
  const rows = parseDelhiList(table(
    row('CS(COMM) - 1/2026', '24 Dec 2026', 'ACME', 'ZENITH', 'a.pdf'), row('BAIL APPLN. - 2/2026', '24 Dec 2026', 'X', 'STATE', 'b.pdf'),
    row('C.A.(COMM.IPD-PAT) - 3/2026', '23 Dec 2026', 'ORION', 'CONTROLLER', 'c.pdf'), row('W.P.(C) - 4/2026', '23 Dec 2026', 'NOVA', 'REGISTRAR OF TRADE MARKS', 'd.pdf')));
  assert.deepEqual(rows.filter(mayBeIP).map((r) => r.file), ['a.pdf', 'c.pdf', 'd.pdf']);
  assert.throws(() => parseDelhiList('<p>Under maintenance</p>'), /layout may have changed/);
});

test('Indian Kanoon: keeps IP cases only', () => {
  const item = (t, d, n) => `<item><title>${t}</title><link>https://indiankanoon.org/doc/${n}/</link><description>&lt;p&gt;${d}&lt;/p&gt;</description></item>`;
  const { found, count } = parseKanoonFeed(`<rss><channel>${item('Acme B V Through ... vs Assistant Controller Of Patents on 22 December, 2026', 'appeal under the Patents Act', 1)}${item('Ravi vs State on 22 December, 2026', 'bail', 2)}</channel></rss>`, { forum: 'hc-delhi', name: 'Delhi High Court' });
  assert.equal(count, 2);
  assert.equal(found.length, 1);
  assert.equal(found[0].parties, 'Acme B V Through… v. Assistant Controller Of Patents');
  assert.deepEqual(found[0].rights, ['patent']);
});

const weekly = `<rss xmlns:content="x"><channel><item><title>SpicyIP Weekly Review (December 14-December 20)</title><link>https://spicyip.com/w.html</link><pubDate>Mon, 21 Dec 2026 06:54:32 +0000</pubDate><content:encoded><![CDATA[
<p><a href="https://indiankanoon.org/doc/11/">Acme Ltd vs Zenith Pvt Ltd on 9 December, 2026 (Delhi High Court)</a></p><p>About a trademark.</p>
<p><a href="https://indiankanoon.org/doc/12/">Orion vs Nova on 8 December, 2026 (Madras High Court)</a></p><p>About a patent. See <a href="https://indiankanoon.org/doc/99/">an old case</a>.</p><h3>Other</h3><p>copyright</p>]]></content:encoded></item></channel></rss>`;
const bulletin = `<rss xmlns:content="x"><channel><item><title>Delhi HC Restrains Zenith</title><link>https://thebarbulletin.com/acme/</link><pubDate>Fri, 11 Dec 2026 06:00:00 +0000</pubDate><category>Trademark</category><content:encoded><![CDATA[<p>Text.</p><div><em>Acme Limited vs Zenith Private Limited</em></div>]]></content:encoded></item>
<item><title>Delhi High Court news without a case name</title><link>https://thebarbulletin.com/x/</link><pubDate>Fri, 11 Dec 2026 06:00:00 +0000</pubDate><content:encoded>None</content:encoded></item></channel></rss>`;

test('SpicyIP and The Bar Bulletin: case facts only, and the same case is listed once', () => {
  const a = parseSpicyWeekly(weekly);
  assert.deepEqual(a.map((x) => [x.decided_on, x.forum, x.rights.join()]), [['2026-12-09', 'hc-delhi', 'trademark'], ['2026-12-08', 'hc-madras', 'patent']]);
  const b = parseBarBulletin(bulletin);
  assert.equal(b.length, 1);
  assert.equal(b[0].decided_on, null, 'the decision date is never guessed from the report date');
  const list = addJudgments([], [...b.map((x) => toRecord(x, 'bb', '2026-12-26T00:00:00Z')), ...a.map((x) => toRecord(x, 'sp', '2026-12-26T00:00:00Z'))]);
  assert.equal(list.length, 2);
  assert.equal(list[0].decided_on, '2026-12-09');
  assert.deepEqual(list[0].links.map((l) => l.kind), ['indiankanoon', 'report', 'report']);
});

test('different cases are never merged', () => {
  const rec = (o) => toRecord({ parties: 'Acme v. Zenith', court: 'Delhi High Court', forum: 'hc-delhi', link: { kind: 'official', url: `https://x.in/${Math.random()}` }, ...o }, 's', '2026-12-26T00:00:00Z');
  assert.equal(addJudgments([], [rec({ decided_on: '2026-12-09' }), rec({ decided_on: '2026-12-10' })]).length, 2);
  assert.equal(addJudgments([], [rec({ decided_on: '2026-12-09' }), rec({ decided_on: '2026-12-09', court: 'Madras High Court' })]).length, 2);
  assert.equal(addJudgments([], [rec({ decided_on: '2026-12-09' }), rec({ decided_on: '2026-12-09', parties: 'Acme v. Nova' })]).length, 2);
  assert.equal(addJudgments([], [rec({ decided_on: '2026-12-09', case_no: 'WP(IPD) 38/2026' }), rec({ decided_on: '2026-12-09', case_no: 'WP(IPD) 39/2026' })]).length, 2);
});

test('Delhi: list and judgments on alternate runs, one request each, each judgment opened once', async () => {
  const sources = [{ id: 'd', finder: 'delhi', url: 'https://delhihighcourt.nic.in/list' }];
  const html = table(row('CS(COMM) - 1/2026', '24 Dec 2026', 'ACME', 'ZENITH', 'a.pdf'), row('CS(COMM) - 2/2026', '24 Dec 2026', 'LOAN CO', 'BORROWER', 'b.pdf'));
  let asked = [];
  const getText = async (u) => { if (u.endsWith('robots.txt')) { const e = new Error('404'); e.status = 404; throw e; } asked.push(u); return html; };
  const getPdfText = async (u) => { asked.push(u); return u.endsWith('a.pdf') ? IP_TEXT : 'A loan agreement.'; };
  let data = {};
  const log = [];
  for (let i = 0; i < 6; i++) {
    asked = [];
    ({ data } = await findJudgments({ sources, previous: data, getText, getPdfText, now: Date.parse('2026-12-26T00:00:00Z') }));
    assert.equal(asked.length, 1, 'one request per run');
    log.push(asked[0].split('/').pop());
  }
  assert.deepEqual(log, ['list', 'a.pdf', 'list', 'b.pdf', 'list', 'list']);
  assert.equal(data.judgments.length, 1);
  assert.equal(data.judgments[0].bench, 'Justice Asha Rao');
  assert.equal(data.judgments[0].links[0].kind, 'official');
});

test('a failing source is reported, keeps old judgments, and never throws', async () => {
  const sources = [{ id: 'd', finder: 'delhi', url: 'https://delhihighcourt.nic.in/list' }, { id: 'k', finder: 'kanoon', url: 'https://indiankanoon.org/feeds/' }];
  const old = toRecord({ parties: 'A v. B', court: 'Delhi High Court', forum: 'hc-delhi', decided_on: '2020-01-01', link: { kind: 'official', url: 'https://x.in/1' } }, 'd', '2020-01-02T00:00:00Z');
  const { data, results } = await findJudgments({ sources, previous: { judgments: [old] }, getText: async () => { throw new Error('Timed out'); }, getPdfText: async () => '' });
  assert.deepEqual(data.judgments, [old]);
  assert.ok(results.d.error && results.k.error);
  assert.ok(KANOON_ROUND.length > 10);
});
