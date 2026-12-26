// Entry point: `npm run collect`.
// Reads sources/sources.json and data/items.json, runs the collection,
// writes data/items.json and data/status.json, and prints a summary table.
// A source that fails is reported in status.json; the run itself still succeeds.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { runCollection, KEEP_DAYS } from './lib/pipeline.mjs';
import { fetchText, fetchBytes } from './lib/fetch.mjs';
import { findJudgments } from './lib/finder.mjs';
import { fetchPdfText } from './lib/pdf.mjs';

const SOURCES_FILE = 'sources/sources.json';
const ITEMS_FILE = 'data/items.json';
const STATUS_FILE = 'data/status.json';
const SEEN_FILE = 'data/seen.json'; // links already seen on lists that give no dates

const JUDGMENTS_FILE = 'data/judgments.json'; // every IP judgment found, kept for good

/** Remembers each address asked for in this run, so two readers of one feed share a single request. */
function once(get) {
  const asked = new Map();
  return (url) => {
    if (!asked.has(url)) asked.set(url, get(url));
    return asked.get(url);
  };
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw new Error(`${path} is not valid JSON: ${err.message}`);
  }
}

async function main() {
  const registry = await readJson(SOURCES_FILE, null);
  if (!registry?.sources?.length) throw new Error(`No sources found in ${SOURCES_FILE}`);

  const existing = await readJson(ITEMS_FILE, { items: [] });
  // The made-up sample items (milestone 4) are thrown away on the first real run.
  const isSample = typeof existing._note === 'string' && existing._note.includes('SAMPLE');
  const existingItems = isSample ? [] : existing.items ?? [];
  if (isSample) console.log('Replacing the sample items with real ones.\n');

  const previousStatus = await readJson(STATUS_FILE, null);
  const previousSeen = await readJson(SEEN_FILE, {});
  const getText = once((url) => fetchText(url));

  const { data: judgmentData, results: finderResults } = await findJudgments({
    sources: registry.sources,
    previous: await readJson(JUDGMENTS_FILE, {}),
    getText,
    getPdfText: fetchPdfText,
    getBytes: fetchBytes,
  });

  const { items, status, seen } = await runCollection({
    sources: registry.sources,
    existingItems,
    previousStatus,
    previousSeen,
    finderResults,
    getText,
  });

  await mkdir('data', { recursive: true });
  await writeFile(ITEMS_FILE, JSON.stringify({ generated_at: status.checked_at, items }, null, 2) + '\n');
  await writeFile(JUDGMENTS_FILE, JSON.stringify(judgmentData, null, 2) + '\n');
  await writeFile(STATUS_FILE, JSON.stringify(status, null, 2) + '\n');
  await writeFile(SEEN_FILE, JSON.stringify(seen, null, 1) + '\n');

  printSummary(status, items.length);
}

function printSummary(status, total) {
  const rows = status.sources.map((s) => ({
    source: s.id,
    status: s.status.toUpperCase(),
    'in feed': s.items_in_feed,
    new: s.new_items,
    [`kept (${KEEP_DAYS} days, laws 365)`]: s.items_kept,
    problem: s.error ?? '',
  }));
  console.table(rows);
  const count = (st) => status.sources.filter((s) => s.status === st).length;
  console.log(`\n${total} items saved to ${ITEMS_FILE}. ${count('ok')} sources OK, ${count('error')} failing, ${count('skipped')} switched off.`);
}

main().catch((err) => {
  // Only problems with our own files land here (e.g. broken sources.json); source failures never do.
  console.error(`Collection stopped: ${err.message}`);
  process.exit(1);
});
