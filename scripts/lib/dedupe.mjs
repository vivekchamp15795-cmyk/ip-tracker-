// Removes duplicates: the same story reached twice, or from two sources.
// 1. Same canonical URL (same id) → duplicate.
// 2. Same headline (ignoring case, punctuation and accents) on the same day in India → duplicate.
// The first one seen is kept, so pass items you already had before new ones:
// that keeps the original "fetched_at" time.

const istDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

/** "Court Grants Injunction!" and "court grants injunction" become the same text. */
export function normaliseTitle(title) {
  return String(title)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function dedupe(items) {
  const seenIds = new Set();
  const seenTitleDays = new Set();
  const kept = [];
  for (const item of items) {
    if (seenIds.has(item.id)) continue;
    const titleDay = `${normaliseTitle(item.title)}|${istDay.format(new Date(item.published_at))}`;
    if (seenTitleDays.has(titleDay)) continue;
    seenIds.add(item.id);
    seenTitleDays.add(titleDay);
    kept.push(item);
  }
  return kept;
}
