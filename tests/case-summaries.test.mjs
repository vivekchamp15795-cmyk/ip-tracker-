// The short AI-assisted summaries: each must be approved, short, and listed once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const { summaries } = await read('../src/content/case-summaries.json');
const { judgments } = await read('../data/judgments.json');

test('every short summary has a review date and is one or two sentences long', () => {
  for (const s of summaries) {
    assert.match(s.reviewed_on, /^\d{4}-\d{2}-\d{2}$/, s.parties);
    assert.ok(s.text.length >= 40 && s.text.length <= 260, s.parties);
  }
});

test('no judgment has two short summaries, and each belongs to a case we hold the order for', () => {
  assert.equal(new Set(summaries.map((s) => s.id)).size, summaries.length);
  for (const s of summaries) {
    const j = judgments.find((x) => x.id === s.id);
    assert.ok(j, `not in the list: ${s.parties}`);
    assert.ok(j.links.some((l) => ['official', 'dataset'].includes(l.kind)), `no copy of the order: ${s.parties}`);
  }
});
