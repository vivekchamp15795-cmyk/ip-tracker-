// The collection run, without any file reading or writing (so tests can run it with fake feeds).
// For each source: check robots.txt → fetch the feed → read entries → turn them into items.
// Then merge with the items we already had, remove duplicates, keep the last 30 days
// (12 months for law changes and consultations, which are rare),
// and build the status record for every source. A failing source is recorded, never fatal.
import { checkRobots } from './robots.mjs';
import { parseFeed } from './rss.mjs';
import { parsePage } from './page.mjs';
import { parseFederalRegister } from './federal-register.mjs';
import { normaliseEntry } from './normalise.mjs';
import { pickFirstSeen } from './first-seen.mjs';
import { dedupe } from './dedupe.mjs';
import { typeFor } from './law-type.mjs';
import { BOT_TOKEN } from './fetch.mjs';

export const KEEP_DAYS = 30;
export const KEEP_LAW_DAYS = 365; // Acts, rules and consultations stay on the Law changes page for a year

const DAY = 86_400_000;
const keepDays = (item) => (item.type === 'law' || item.type === 'consultation' ? KEEP_LAW_DAYS : KEEP_DAYS);

// How each kind of source is read.
const READERS = {
  rss: (text) => parseFeed(text),
  page: (text, source) => parsePage(text, source.page, source.url),
  'federal-register': (text) => parseFederalRegister(text),
};

/** Collects one source. Always resolves (never throws): { items, error, skipped }. */
async function collectSource(source, getText, fetchedAt, seenIds, finderResult) {
  try {
    if (source.enabled === false) {
      return { items: [], skipped: 'Turned off in sources.json' + (source.note ? `: ${source.note}` : '') };
    }
    // Judgment-only sources are read by finder.mjs; here we only record how that went.
    if (source.method === 'finder') return { items: [], entryCount: finderResult?.count ?? 0, error: finderResult?.error ?? null };
    if (!(source.method in READERS)) {
      return { items: [], skipped: `Method "${source.method}" isn't supported yet` };
    }
    const robots = await checkRobots(source.url, BOT_TOKEN, getText);
    if (!robots.allowed) return { items: [], error: robots.reason };

    const text = await getText(source.url);
    // A feed is read as RSS/Atom; a listing page with the CSS selectors from sources.json.
    // Both give the same simple entries: { title, link, published }.
    const entries = await READERS[source.method](text, source);
    if (source.first_seen) {
      const { fresh, seen } = pickFirstSeen(entries, seenIds, source.url);
      const items = fresh.map((e) => normaliseEntry({ ...e, published: null }, source, fetchedAt)).filter(Boolean);
      return { items, entryCount: entries.length, seen };
    }
    const items = entries.map((e) => normaliseEntry(e, source, fetchedAt)).filter(Boolean);
    return { items, entryCount: entries.length };
  } catch (err) {
    return { items: [], error: err?.message || String(err) };
  }
}

/**
 * Runs a whole collection.
 * @param sources        entries from sources/sources.json
 * @param existingItems  items from the last run (data/items.json)
 * @param getText        async (url) => text; throws on failure
 * @param now            time of this run (ms), for tests
 * @param previousStatus status from the last run (data/status.json), to carry "failing since" forward
 * @param previousSeen   links already seen on undated lists (data/seen.json): { source id: [ids] }
 * @param finderResults what the judgment finder reported: { source id: { count, error } }
 * @returns { items, status, seen, results }
 */
export async function runCollection({ sources, existingItems = [], getText, now = Date.now(), previousStatus = null, previousSeen = {}, finderResults = {} }) {
  const fetchedAt = new Date(now).toISOString();

  // Sources run side by side; each one makes its own requests (robots.txt, then the feed).
  const results = await Promise.all(sources.map((s) => collectSource(s, getText, fetchedAt, previousSeen[s.id], finderResults[s.id])));

  // Old items first so dedupe keeps them (and their original fetched_at).
  // Items from sources no longer in the registry are dropped.
  // Their type and date label are worked out again, so an improved rule also corrects what we already have.
  const known = new Map(sources.map((s) => [s.id, s]));
  const oldItems = existingItems
    .filter((i) => known.has(i.source_id))
    .map((i) => {
      const source = known.get(i.source_id);
      return { ...i, type: source.type === 'notice' ? typeFor(i.title, i.url, source) : i.type, ...(source.dates_are_updates ? { updated: true } : {}) };
    });
  const oldIds = new Set(oldItems.map((i) => i.id));
  const freshItems = results.flatMap((r) => r.items);

  const items = dedupe([...oldItems, ...freshItems])
    .filter((i) => new Date(i.published_at).getTime() >= now - keepDays(i) * DAY)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  const before = new Map((previousStatus?.sources ?? []).map((s) => [s.id, s]));
  const status = {
    checked_at: fetchedAt,
    sources: sources.map((source, idx) => {
      const r = results[idx];
      // When a source first failed, kept across runs, so a long failure can be reported (scripts/health-alert.mjs).
      const failing_since = r.error ? (before.get(source.id)?.failing_since ?? fetchedAt) : null;
      const mine = items.filter((i) => i.source_id === source.id);
      return {
        id: source.id,
        name: source.name,
        status: r.error ? 'error' : r.skipped ? 'skipped' : 'ok',
        checked_at: fetchedAt,
        last_item_at: mine[0]?.published_at ?? (source.method === 'finder' ? finderResults[source.id]?.last_item_at : null) ?? null,
        items_in_feed: r.entryCount ?? 0,
        new_items: mine.filter((i) => !oldIds.has(i.id)).length,
        items_kept: mine.length,
        error: r.error ?? r.skipped ?? null,
        failing_since,
      };
    }),
  };

  // A source that failed this time keeps its old memory.
  const seen = {};
  sources.forEach((s, idx) => {
    const ids = results[idx].seen ?? previousSeen[s.id];
    if (s.first_seen && ids) seen[s.id] = ids;
  });

  return { items, status, seen, results };
}
