// The open High Court dataset reader, with made-up cases and no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { benchName, judgmentsInArchive, newestFiles, datasetStep, decidesNothing } from '../scripts/lib/court-dataset.mjs';
import { toRecord, addJudgments } from '../scripts/lib/judgment-store.mjs';

const NOW = Date.parse('2026-12-26T12:00:00Z');
const FOLDER = 'year=2026/court=33_10/bench=hc_cis_mas';
const entry = (title, date, disposal = 'ALLOWED', judge = 'HONOURABLE MR.JUSTICE A.B. RAO') => ({ downloaded: true, raw_html: `<button><font size='3'>${title}</button></font><br><strong>Judge : ${judge}</strong><br><strong><span> CNR :</span><font> X</font><span> | Decision Date :</span><font color='green'> ${date.split('-').reverse().join('-')}</font><span> | Disposal Nature :</span><font color='green'> ${disposal}</font></strong>` });
function archive(files) {
  const parts = files.flatMap(([name, data]) => {
    const body = Buffer.from(JSON.stringify(data));
    const head = Buffer.alloc(512);
    head.write(name, 0);
    head.write(body.length.toString(8).padStart(11, '0'), 124);
    return [head, body, Buffer.alloc((512 - (body.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...parts, Buffer.alloc(1024)]));
}
const file = (n, date, ...rest) => [`X${n}_1_${date}.json`, entry(...rest.slice(0, 1), rest[1] ?? date, ...rest.slice(2))];

test('keeps clear IP rulings and leaves out everything else', () => {
  const gz = archive([
    file(1, '2026-12-15', 'CMA(PT)/55/2024 of ACME PTY LTD Vs THE CONTROLLER OF PATENTS AND DESIGNS'),
    file(2, '2026-12-15', 'IP/8/2026 of RAVI Vs MOHAN'), // insolvency petition, not intellectual property
    file(3, '2026-12-15', 'CMA(TM)/4/2026 of NOVA Vs ORION', '2026-12-15', 'DISMISSED AS WITHDRAWN'),
    file(4, '2026-12-01', 'CMA(TM)/5/2026 of NOVA Vs ZEN', '2026-12-15'), // an earlier order, not the decision
    file(5, '2026-01-15', 'CMA(TM)/6/2026 of OLD Vs CASE'),
    file(6, '2026-12-16', '/50/2024 of ZENITH LIMITED Vs The Registrar of Trade Marks'),
    file(7, '2026-12-16', 'WP/9/2026 of RAVI Vs THE REGISTRAR OF TRADE UNION'),
    file(9, '2026-12-16', '/9/2026 of ACME Vs The Registrar of Trade Marks', '2026-12-16', 'ORDERED'),
    ['X8_1_2026-12-16.json', { ...entry('CMA(PT)/8/2026 of NO Vs FILE', '2026-12-16'), downloaded: false }],
  ]);
  const { found, count } = judgmentsInArchive(gz, FOLDER, { now: NOW });
  assert.equal(count, 9);
  assert.deepEqual(found.map((f) => [f.case_no, f.parties, f.rights.join()]), [
    ['CMA(PT) 55/2024', 'Acme Pty Ltd v. The Controller of Patents and Designs', 'patent'],
    ['', 'Zenith Limited v. The Registrar of Trade Marks', 'trademark'],
  ]);
  assert.equal(found[0].bench, 'Justice A.B. Rao');
  assert.ok(found[0].link.url.endsWith(`data/pdf/${FOLDER}/X1_1_2026-12-15.pdf`));
});

test('fills in a case known only from a news report, but not when two decisions could match', () => {
  const known = [toRecord({ parties: 'Acme Ltd v. Zenith', court: 'Madras High Court', forum: 'hc-madras', reported_on: '2026-12-20', report: 'https://thebarbulletin.com/a/', rights: ['copyright'] }, 'bb', 'T')];
  const one = [file(1, '2026-12-15', 'OSA(CAD)/1/2022 of ACME LIMITED Vs ZENITH')];
  const { found } = judgmentsInArchive(archive(one), FOLDER, { now: NOW, known });
  const list = addJudgments(known, found.map((f) => toRecord(f, 'ds', 'T')));
  assert.equal(list.length, 1);
  assert.equal(list[0].decided_on, '2026-12-15');
  assert.equal(list[0].case_no, 'OSA(CAD) 1/2022');
  assert.deepEqual(list[0].rights, ['copyright']);
  const two = [...one, file(2, '2026-12-17', 'OSA(CAD)/2/2022 of ACME LIMITED Vs ZENITH')];
  assert.equal(judgmentsInArchive(archive(two), FOLDER, { now: NOW, known }).found.length, 0);
});

test('judges: named only when every name is clear', () => {
  assert.equal(benchName("HON'BLE THE CHIEF JUSTICE,HON'BLE JUSTICE ASHA M. RAO"), 'Chief Justice, Justice Asha M. Rao');
  assert.equal(benchName('CASES PERTAINING TO SPECIAL BENCHES'), '');
});

test('one request per run: the list once a day, then one court at a time', async () => {
  const key = (s, t) => `metadata/tar/${s}/part-${t}.tar.gz`;
  const xml = `<ListBucketResult>${[key(FOLDER, '20261224T100000Z'), key(FOLDER, '20261225T100000Z'), key('year=2026/court=7_26/bench=dhcdb', '20261225T090000Z'), key('year=2026/court=1_1/bench=other', '20261225T090000Z')].map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`;
  assert.equal(Object.keys(newestFiles(xml)).length, 2);
  assert.match(newestFiles(xml)[FOLDER], /20261225/);
  let asked = [];
  const deps = { now: NOW, known: [], getBytes: async (u) => { asked.push(u); return archive([]); }, getText: async (u) => { if (u.endsWith('robots.txt')) throw Object.assign(new Error('404'), { status: 404 }); asked.push(u); return xml; } };
  let state = {};
  const counts = [];
  for (let i = 0; i < 5; i++) { asked = []; ({ state } = await datasetStep({}, state, deps)); counts.push(asked.length); }
  assert.deepEqual(counts, [1, 1, 1, 0, 0]);
  ({ state } = await datasetStep({}, state, { ...deps, now: NOW + 86_400_000 }));
  assert.deepEqual(state.waiting, [], 'files already read are not downloaded again');
});

test('an order that decides nothing is recognised, a ruling is not', () => {
  for (const t of ['The appeal is dismissed as withdrawn.', 'Petition stands dismissed for want of prosecution.', 'dismissed as having become\ninfructuous', 'The present Appeal is disposed of in terms of the Settlement Agreement.', 'the Writ Petition 1 (906).doc is restored to its original file']) assert.ok(decidesNothing(t), t);
  for (const t of ['The appeal is allowed and the matter remitted.', 'The petition fails and is hereby dismissed.', `${'word '.repeat(1000)} an earlier suit was dismissed as withdrawn`]) assert.ok(!decidesNothing(t), t);
});

test('new orders are opened one per run; empty ones are left out and not opened again', async () => {
  const xml = `<R><Contents><Key>metadata/tar/${FOLDER}/part-20261226T100000Z.tar.gz</Key></Contents></R>`;
  const gz = archive([file(1, '2026-12-15', 'CMA(TM)/1/2026 of ACME Vs NOVA'), file(2, '2026-12-16', 'CMA(TM)/2/2026 of ORION Vs ZEN'), file(3, '2026-12-17', 'CMA(TM)/3/2026 of BADGER Vs FILE')]);
  let opened = [];
  const deps = { now: NOW, known: [], getBytes: async () => gz, getText: async (u) => { if (u.endsWith('robots.txt')) throw Object.assign(new Error('404'), { status: 404 }); return xml; },
    getPdfText: async (u) => { opened.push(u); if (u.includes('X3_')) throw new Error('broken'); return u.includes('X2_') ? 'dismissed as withdrawn' : 'The appeal is allowed.'; } };
  let state = {}; const got = []; let r;
  for (let i = 0; i < 9; i++) { const before = opened.length; r = await datasetStep({ id: 'ds' }, state, deps); state = r.state; got.push(...r.found); assert.ok(opened.length - before <= 1); }
  assert.deepEqual(got.map((g) => g.parties), ['Acme v. Nova']);
  assert.deepEqual(state.skip, ['X2_1_2026-12-16.pdf']);
  assert.equal(opened.length, 5, 'the broken file is tried three times');
  opened = [];
  state = { ...state, read: {}, listed: null };
  const known = got.map((g) => toRecord(g, 'ds', 'T'));
  for (let i = 0; i < 2; i++) ({ state } = await datasetStep({ id: 'ds' }, state, { ...deps, known }));
  assert.deepEqual(state.check.map((c) => c.parties), ['Badger v. File'], 'known and skipped orders are not queued again');
});
