// Which official headlines count as a law change or a consultation. All headlines here are real ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typeFor } from '../scripts/lib/law-type.mjs';
import { normaliseEntry } from '../scripts/lib/normalise.mjs';
import { parseFederalRegister } from '../scripts/lib/federal-register.mjs';
import { runCollection } from '../scripts/lib/pipeline.mjs';

const office = { id: 'office', name: 'Office', url: 'https://office.example/feed', method: 'rss', type: 'notice', right: ['other'], forum: 'foreign', jurisdiction: 'other' };
const label = (title, source = office, url = 'https://office.example/1') => typeFor(title, url, source);

test('official headlines about laws and consultations are recognised', () => {
  assert.equal(label('Parliament passes the Patents Amendment Bill'), 'law');
  assert.equal(label('Serbia Joins the Geneva Act of the Lisbon Agreement'), 'law');
  assert.equal(label('Federal Council initiates consultation on Design Law Treaty'), 'consultation');
  assert.equal(label('Feasibility of an IPO-led FRAND Opinion Service', office, 'https://www.gov.uk/government/calls-for-evidence/feasibility-of-an-ipo-led-frand-opinion-service'), 'consultation');
});

test('ordinary notices stay notices', () => {
  for (const title of [
    'PUBLIC NOTICE:Trade Marks Yatra: Reach to the Stakeholders – Celebrating 27 Years of the Enactment of the Trade Marks Act, 1999',
    'Formulário da Tomada Pública de Subsídios sobre registro de jogos eletrônicos está temporariamente indisponível',
    'Public Notice: Invitation of Quotation under Rule 155 of GFR, 2017',
    'free initial consultations for inventors at IENA in Nuremberg',
    'Expanding the list of acceptable telephone amendments',
    'Microsoft Outage: Rule 5 Relief for Madrid and Hague Systems Users',
    'Requests to amend a patent after grant',
    'New WIPO Lex Collection Brings Trade Secrets Case Law into Focus',
  ]) assert.equal(label(title), 'notice', title);
});

test('a news site or blog is never re-labelled', () => {
  assert.equal(label('Parliament passes the Patents Amendment Bill', { ...office, type: 'commentary' }), 'commentary');
});

test('only_links keeps matching addresses; dates_are_updates is recorded', () => {
  const uk = { ...office, only_links: '/government/consultations/', dates_are_updates: true };
  const entry = (path) => ({ title: 'Designs', link: `https://www.gov.uk/government/${path}/x`, published: '2026-12-01T00:00:00Z' });
  assert.equal(normaliseEntry(entry('publications'), uk, '2026-12-20T09:00:00.000Z'), null);
  assert.equal(normaliseEntry(entry('consultations'), uk, '2026-12-20T09:00:00.000Z').updated, true);
});

test('law changes are kept 12 months, other items 30 days, and old labels are corrected', async () => {
  const old = (id, title, published_at) => ({ id, title, url: `https://office.example/${id}`, source_id: 'office', published_at, fetched_at: published_at, right: ['other'], forum: 'foreign', jurisdiction: 'other', type: 'notice' });
  const { items } = await runCollection({
    sources: [office],
    existingItems: [
      old('a', 'Parliament passes the Patents Amendment Bill', '2026-06-02T00:00:00.000Z'),
      old('b', 'Office closed on Friday', '2026-06-02T00:00:00.000Z'),
      old('c', 'Parliament passes the Designs Amendment Bill', '2025-06-02T00:00:00.000Z'),
    ],
    getText: async () => { throw new Error('offline'); },
    now: Date.parse('2026-12-20T09:00:00Z'),
  });
  assert.deepEqual(items.map((i) => [i.id, i.type]), [['a', 'law']]);
});

test('Federal Register: final rules are law, proposed rules are consultations, dates stay the same day', async () => {
  const doc = (type, n) => ({ title: `Patent rule ${n}`, html_url: `https://www.federalregister.gov/documents/${n}`, publication_date: '2026-07-22', type });
  const reply = JSON.stringify({ count: 2, results: [doc('Rule', 1), doc('Proposed Rule', 2)] });
  const source = { ...office, method: 'federal-register', type: 'law' };
  const getText = async (url) => (url.endsWith('robots.txt') ? '' : reply);
  const first = await runCollection({ sources: [source], getText, now: Date.parse('2026-12-20T09:00:00Z') });
  assert.deepEqual(first.items.map((i) => i.type).sort(), ['consultation', 'law']);
  assert.equal(first.items[0].published_at, '2026-07-21T18:30:00.000Z'); // midnight on 22 July in India
  // A later run keeps those labels.
  const second = await runCollection({ sources: [source], existingItems: first.items, getText, now: Date.parse('2026-12-21T09:00:00Z') });
  assert.deepEqual(second.items.map((i) => i.type).sort(), ['consultation', 'law']);
  assert.deepEqual(parseFederalRegister('{"count":0}'), []);
  assert.throws(() => parseFederalRegister('<html>'), /readable data/);
});

test('a Gazette draft is a consultation even when its headline does not say "draft"', async () => {
  const card = (title, purpose) => `<div class="card"><a href="/g/${title.length}">${title}</a><p>${purpose}</p><i>07 Nov 2026</i></div>`;
  const html = card('Trademark amendment rules 2025', 'This notification publishes draft rules to further amend the Trade Marks Rules, 2017.')
    + card('Trade Marks Holding Inquiry and Appeal Rules 2024', 'Notification finalizing the Rules, following the draft published as G.S.R. 35(E).');
  const source = { ...office, method: 'page', type: 'law', page: { row: '.card', title: 'a', hint: 'p', date: 'i', date_format: 'words' } };
  const { items } = await runCollection({ sources: [source], getText: async (u) => (u.endsWith('robots.txt') ? '' : html), now: Date.parse('2026-12-20T09:00:00Z') });
  const types = Object.fromEntries(items.map((i) => [i.title, i.type]));
  assert.deepEqual(types, { 'Trademark amendment rules 2025': 'consultation', 'Trade Marks Holding Inquiry and Appeal Rules 2024': 'law' });
  assert.ok(items.every((i) => !('hint' in i) && !('summary' in i))); // the site's description is never kept
});
