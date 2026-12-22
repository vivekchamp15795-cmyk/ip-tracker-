// The collection run, without any file reading or writing (so tests can run it with fake feeds).
// For each source: check robots.txt → fetch the feed → read entries → turn them into items.
// Then merge with the items we already had, remove duplicates, keep the last 30 days,
// and build the status record for every source. A failing source is recorded, never fatal.
import { checkRobots } from './robots.mjs';
import { parseFeed } from './rss.mjs';
import { parsePage } from './page.mjs';
import { normaliseEntry } from './normalise.mjs';
import { dedupe } from './dedupe.mjs';
import { BOT_TOKEN } from './fetch.mjs';

export const KEEP_DAYS = 30;

/** Collects one source. Always resolves (never throws): { items, error, skipped }. */
async function collectSource(source, getText, fetchedAt) {
  try {
    if (source.enabled === false) {
      return { items: [], skipped: 'Turned off in sources.json' + (source.note ? `: ${source.note}` : '') };
    }
    if (source.method !== 'rss' && source.method !== 'page') {
      return { items: [], skipped: `Method "${source.method}" isn't supported yet` };
    }
    const robots = await checkRobots(source.url, BOT_TOKEN, getText);
    if (!robots.allowed) return { items: [], error: robots.reason };

    const text = await getText(source.url);
    // A feed is read as RSS/Atom; a listing page with the CSS selectors from sources.json.
    // Both give the same simple entries: { title, link, published }.
    const entries = source.method === 'rss' ? await parseFeed(text) : parsePage(text, source.page, source.url);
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
 * @returns { items, status, results }
 */
export async function runCollection({ sources, existingItems = [], getText, now = Date.now(), previousStatus = null }) {
  const fetchedAt = new Date(now).toISOString();
  const cutoff = now - KEEP_DAYS * 86_400_000;

  // Sources run side by side; each one makes its own requests (robots.txt, then the feed).
  const results = await Promise.all(sources.map((s) => collectSource(s, getText, fetchedAt)));

  // Old items first so dedupe keeps them (and their original fetched_at).
  // Items from sources no longer in the registry are dropped.
  const known = new Set(sources.map((s) => s.id));
  const oldItems = existingItems.filter((i) => known.has(i.source_id));
  const oldIds = new Set(oldItems.map((i) => i.id));
  const freshItems = results.flatMap((r) => r.items);

  const items = dedupe([...oldItems, ...freshItems])
    .filter((i) => new Date(i.published_at).getTime() >= cutoff)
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
        last_item_at: mine[0]?.published_at ?? null,
        items_in_feed: r.entryCount ?? 0,
        new_items: mine.filter((i) => !oldIds.has(i.id)).length,
        items_kept: mine.length,
        error: r.error ?? r.skipped ?? null,
        failing_since,
      };
    }),
  };

  return { items, status, results };
}
