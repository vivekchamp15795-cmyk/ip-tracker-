import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupe, normaliseTitle } from '../scripts/lib/dedupe.mjs';

const item = (id, title, published_at, extra = {}) => ({ id, title, published_at, ...extra });

test('normaliseTitle ignores case, punctuation and accents', () => {
  assert.equal(normaliseTitle('Café: Court Grants Injunction!'), 'cafe court grants injunction');
});

test('same id: only the first copy is kept', () => {
  const out = dedupe([item('a', 'One', '2026-12-19T10:00:00Z', { fetched_at: 'old' }), item('a', 'One', '2026-12-19T10:00:00Z', { fetched_at: 'new' })]);
  assert.equal(out.length, 1);
  assert.equal(out[0].fetched_at, 'old');
});

test('same headline on the same day in India from different links: one is kept', () => {
  const out = dedupe([
    item('a', 'Court grants injunction', '2026-12-19T05:00:00Z'),
    item('b', 'Court Grants Injunction!', '2026-12-19T15:00:00Z'), // 20:30 IST, still 19 Dec
  ]);
  assert.deepEqual(out.map((i) => i.id), ['a']);
});

test('same headline on different days in India: both kept', () => {
  const out = dedupe([
    item('a', 'Weekly round-up', '2026-12-12T06:00:00Z'),
    item('b', 'Weekly round-up', '2026-12-19T06:00:00Z'),
  ]);
  assert.equal(out.length, 2);
});

test('day boundary is India time: 19:00 UTC on 19 Dec is already 20 Dec in India', () => {
  const out = dedupe([
    item('a', 'Same title', '2026-12-19T17:00:00Z'), // 22:30 IST, 19 Dec
    item('b', 'Same title', '2026-12-19T19:00:00Z'), // 00:30 IST, 20 Dec
  ]);
  assert.equal(out.length, 2);
});
