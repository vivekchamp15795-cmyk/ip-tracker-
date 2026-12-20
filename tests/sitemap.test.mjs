import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHead, buildSitemap, checkPages } from '../scripts/lib/sitemap.mjs';

const ROOT = 'https://example.org/site/';
const page = (head) => `<!doctype html><html><head>${head}</head><body><link rel="canonical" href="https://wrong.example/"></body></html>`;

test('reads title, description, canonical and noindex from the head only', () => {
  const h = readHead(page('<title>Live wire - IP Unpacked</title><meta name="description" content="Ram &amp; Shyam"><link rel="canonical" href="https://example.org/site/live/">'));
  assert.deepEqual(h, { canonical: 'https://example.org/site/live/', noindex: false, title: 'Live wire - IP Unpacked', description: 'Ram & Shyam' });
  assert.equal(readHead(page('<title>x</title><meta name="robots" content="noindex">')).noindex, true);
});

test('sitemap lists addresses sorted and escaped', () => {
  const xml = buildSitemap(['https://example.org/site/b/', 'https://example.org/site/a/?x=1&y=2']);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.ok(xml.indexOf('/a/?x=1&amp;y=2') < xml.indexOf('/b/'));
  assert.equal((xml.match(/<url>/g) ?? []).length, 2);
});

test('page check flags missing fields, foreign or repeated canonicals, and ignores noindex pages', () => {
  const ok = { file: 'a.html', title: 'A', description: 'd', canonical: ROOT + 'a/', noindex: false };
  assert.deepEqual(checkPages([ok, { file: '404.html', noindex: true }], ROOT), []);
  const problems = checkPages([
    ok,
    { ...ok, file: 'b.html' },
    { file: 'c.html', title: '', description: '', canonical: null, noindex: false },
    { ...ok, file: 'd.html', canonical: 'https://elsewhere.org/d/' },
  ], ROOT);
  assert.ok(problems.some((p) => /b\.html and a\.html share/.test(p)));
  assert.ok(problems.some((p) => /c\.html: no <title>/.test(p)));
  assert.ok(problems.some((p) => /c\.html: no meta description/.test(p)));
  assert.ok(problems.some((p) => /c\.html: no canonical/.test(p)));
  assert.ok(problems.some((p) => /d\.html: canonical .* is outside/.test(p)));
});
