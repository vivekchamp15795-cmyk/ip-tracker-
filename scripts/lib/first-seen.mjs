// For listings that give no dates at all (e.g. PRS India's list of bills).
// We remember every link on the list. A link that wasn't there last time is new, and is dated by
// when we first saw it (the site says so next to it). We never claim that is the publication date.
import { canonicalUrl, itemId } from './normalise.mjs';

// More new links than this in one run means the site was probably rebuilt, not that much happened.
const TOO_MANY = 25;

/**
 * @param entries   what the page lists now
 * @param seenIds   ids remembered from earlier runs, or undefined the first time
 * @returns { fresh, seen }  the genuinely new entries, and the ids to remember
 */
export function pickFirstSeen(entries, seenIds, pageUrl) {
  const withIds = entries.map((entry) => ({ entry, id: itemId(canonicalUrl(entry.link, pageUrl)) }));
  const before = new Set(seenIds ?? []);
  const added = withIds.filter(({ id }) => !before.has(id));
  const seen = [...new Set([...before, ...withIds.map(({ id }) => id)])];
  // First run: everything is old news, so just remember it.
  const fresh = !seenIds || added.length > TOO_MANY ? [] : added.map(({ entry }) => entry);
  return { fresh, seen };
}
