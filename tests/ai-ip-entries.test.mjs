// The approved entries and questions on the AI & IP page: complete, linked, and consistent with each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { entries, questions } = JSON.parse(await readFile(new URL('../src/content/ai-ip.json', import.meta.url), 'utf8'));

test('every entry has a status, a short text, a review date, secure links, and says if it rests on reports', () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  for (const e of entries) {
    for (const field of ['title', 'kind', 'status', 'jurisdiction']) assert.ok(e[field], `${e.id}: ${field}`);
    assert.match(e.reviewed_on, /^\d{4}-\d{2}-\d{2}$/, e.id);
    assert.equal(typeof e.based_on_reports, 'boolean', e.id);
    assert.ok(e.text.length >= 40 && e.text.length <= 400, `${e.id}: ${e.text.length} characters`);
    assert.ok(!/REPORT ONLY|\*\*/.test(e.status + e.text), `${e.id}: drafting notes left in`);
    assert.ok(e.links.length > 0 && e.links.every((l) => l.url.startsWith('https://')), e.id);
  }
});

test('every question has a position and a timeline, newest first, that points to real entries', () => {
  const ids = new Set(entries.map((e) => e.id));
  for (const q of questions) {
    assert.ok(q.question && q.stands && q.timeline.length > 0, q.id);
    for (const t of q.timeline) assert.ok(ids.has(t.entry), `${q.id}: ${t.entry}`);
    const times = q.timeline.map((t) => Date.parse(/^\d/.test(t.when) ? t.when : `1 ${t.when}`));
    assert.ok(times.every((t) => !Number.isNaN(t)), q.id);
    assert.deepEqual(times, [...times].sort((a, b) => b - a), q.id);
  }
});
