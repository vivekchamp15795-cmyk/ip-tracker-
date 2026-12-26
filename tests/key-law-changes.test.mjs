// The approved "Key law changes" list: complete, short, linked, and India first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { changes } = JSON.parse(await readFile(new URL('../src/content/key-law-changes.json', import.meta.url), 'utf8'));

test('every key law change has a status, a short text, a review date and at least one secure link', () => {
  for (const c of changes) {
    for (const field of ['id', 'title', 'kind', 'status', 'jurisdiction']) assert.ok(c[field], `${c.id}: ${field}`);
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/, c.id);
    assert.match(c.reviewed_on, /^\d{4}-\d{2}-\d{2}$/, c.id);
    assert.ok(c.text.length >= 40 && c.text.length <= 400, `${c.id}: ${c.text.length} characters`);
    assert.ok(c.rights.length > 0 && c.links.length > 0, c.id);
    for (const l of c.links) assert.match(l.url, /^https:\/\//, c.id);
  }
});

test('no entry is listed twice, India comes first, and each group is newest first', () => {
  assert.equal(new Set(changes.map((c) => c.id)).size, changes.length);
  const key = (c) => (c.jurisdiction === 'in' ? '1' : '0') + c.date;
  assert.deepEqual(changes.map(key), changes.map(key).sort().reverse());
});
