// Reads a listing page (for sites without a feed) and returns its entries: headline, link and date.
// Where to look on the page is set per source in sources.json, under "page":
//   "row":   CSS selector for one entry (e.g. a table row)
//   "title": selector inside the row for the headline   (its text is used)
//   "link":  selector inside the row for the link       (its href is used; defaults to "title")
//   "date":  selector inside the row for the date        (optional; its text is used)
//   "date_format": "DD-MM-YYYY" (also accepts / and . separators), or leave out to let JavaScript guess
//   "strip_leading_date": true removes a date written in front of the headline ("06-07-2026: Notice…"),
//                         for pages that put the date inside the headline link
// Like rss.mjs, nothing else from the page is kept.
import * as cheerio from 'cheerio';

/** A page that used to list entries now lists none: almost always a layout change, so treat it as a failure. */
export class LayoutChangedError extends Error {}

/**
 * Page HTML → [{ title, link, published, dateOnly }].
 * Throws LayoutChangedError if no usable entries are found, so the source shows as failing.
 */
export function parsePage(html, config, pageUrl) {
  if (!config?.row || !config?.title) {
    throw new Error('Source is missing its "page" settings (row and title selectors) in sources.json');
  }
  const $ = cheerio.load(html);
  const rows = $(config.row);
  if (rows.length === 0) {
    throw new LayoutChangedError(`Found no entries on the page (nothing matched "${config.row}"). The page layout may have changed.`);
  }

  const entries = [];
  rows.each((_, row) => {
    const $row = $(row);
    let title = $row.find(config.title).first().text();
    if (config.strip_leading_date) title = title.replace(/^\s*\d{1,2}[-/.]\d{1,2}[-/.]\d{4}\s*:?\s*/, '');
    const href = $row.find(config.link ?? config.title).first().attr('href');
    if (!title.trim() || !href) return; // e.g. a header or "no records" row
    let link;
    try {
      link = new URL(href, pageUrl).toString();
    } catch {
      return;
    }
    const dateText = config.date ? $row.find(config.date).first().text().trim() : '';
    const parsed = parseDate(dateText, config.date_format);
    entries.push({ title, link, published: parsed?.iso ?? null, dateOnly: parsed?.dateOnly ?? false });
  });

  if (entries.length === 0) {
    throw new LayoutChangedError(
      `Found ${rows.length} rows but none had a headline and a link (checked "${config.title}"). The page layout may have changed.`,
    );
  }
  return entries;
}

/**
 * Turns a date as written on the page into ISO text.
 * "DD-MM-YYYY" style dates have no time: they're read as midnight in India and flagged dateOnly,
 * so the site can show just the date instead of a made-up time.
 */
export function parseDate(text, format) {
  if (!text) return null;
  if (format === 'DD-MM-YYYY') {
    const m = text.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (!m) return null;
    const [, d, mo, y] = m.map(Number);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    // Midnight in India is 18:30 UTC the day before.
    const ms = Date.UTC(y, mo - 1, d) - 5.5 * 3_600_000;
    const check = new Date(ms + 5.5 * 3_600_000);
    if (check.getUTCDate() !== d) return null; // e.g. 31-02-2026
    return { iso: new Date(ms).toISOString(), dateOnly: true };
  }
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : { iso: new Date(ms).toISOString(), dateOnly: false };
}
