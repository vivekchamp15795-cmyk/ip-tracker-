// Reads a listing page (for sites without a feed) and returns its entries: headline, link and date.
// Where to look on the page is set per source in sources.json, under "page":
//   "row":   CSS selector for one entry (e.g. a table row)
//   "title": selector inside the row for the headline   (its text is used)
//   "link":  selector inside the row for the link       (its href is used; defaults to "title")
//   "date":  selector inside the row for the date        (optional; its text is used)
//   "date_format": "DD-MM-YYYY" (also accepts / and . separators), or leave out to let JavaScript guess
//   "strip_leading_date": true removes a date written in front of the headline ("06-07-2026: Notice…"),
//                         for pages that put the date inside the headline link
//   Any selector can be ":self", meaning the row itself.
//   "title_attr", "link_attr", "date_attr": read that HTML attribute instead (e.g. "title", "data-url", "href")
//   "title_remove": a pattern (regular expression); text matching it is cut out of the headline
//   "title_next_if": a pattern; when the headline is only a section label matching it ("Press release"),
//                    the text right after the row is the real headline. Skipped if it's a long paragraph.
//   "title_prefix": words put before a headline that means little alone ("Monthly Policy Review: ")
//   "hint": selector for a description used only to tell drafts from final rules; it is never stored or shown
//   Other date formats: "YYYY-MM-DD" (also / and .), and "words" ("10 Dec 2026", "December 24, 2026")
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
  const pick = ($row, selector) => (selector === ':self' ? $row : $row.find(selector).first());
  const read = ($el, attr) => (attr ? $el.attr(attr) ?? '' : $el.text());
  rows.each((_, row) => {
    const $row = $(row);
    let title = read(pick($row, config.title), config.title_attr);
    if (config.strip_leading_date) title = title.replace(/^\s*\d{1,2}[-/.]\d{1,2}[-/.]\d{4}\s*:?\s*/, '');
    if (config.title_remove) title = title.replace(new RegExp(config.title_remove, 'gi'), ' ');
    if (config.title_next_if && new RegExp(config.title_next_if, 'i').test(title.trim())) {
      title = $row.next().text().replace(/\s+/g, ' ').trim();
      if (title.length > 160) return;
    }
    if (config.title_prefix) title = config.title_prefix + title.trim();
    const href = pick($row, config.link ?? config.title).attr(config.link_attr ?? 'href');
    if (!title.trim() || !href) return; // e.g. a header or "no records" row
    let link;
    try {
      link = new URL(href, pageUrl).toString();
    } catch {
      return;
    }
    const dateText = config.date ? read(pick($row, config.date), config.date_attr).trim() : '';
    const parsed = parseDate(dateText, config.date_format);
    const hint = config.hint ? pick($row, config.hint).text().replace(/\s+/g, ' ').trim() : '';
    entries.push({ title, link, published: parsed?.iso ?? null, dateOnly: parsed?.dateOnly ?? false, ...(hint ? { hint } : {}) });
  });

  if (entries.length === 0) {
    throw new LayoutChangedError(
      `Found ${rows.length} rows but none had a headline and a link (checked "${config.title}"). The page layout may have changed.`,
    );
  }
  return entries;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const month = (word) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;
const MONTH_WORD = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';

// Each reader returns [day, month, year], or null if the text has no such date.
const DATE_READERS = {
  'DD-MM-YYYY': (t) => {
    const m = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    return m && [+m[1], +m[2], +m[3]];
  },
  'YYYY-MM-DD': (t) => {
    const m = t.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
    return m && [+m[3], +m[2], +m[1]];
  },
  words: (t) => {
    const dayFirst = t.match(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_WORD},?\\s+(\\d{4})`, 'i'));
    if (dayFirst) return [+dayFirst[1], month(dayFirst[2]), +dayFirst[3]];
    const monthFirst = t.match(new RegExp(`${MONTH_WORD}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, 'i'));
    return monthFirst && [+monthFirst[2], month(monthFirst[1]), +monthFirst[3]];
  },
};

/**
 * Turns a date as written on the page into ISO text.
 * "DD-MM-YYYY" style dates have no time: they're read as midnight in India and flagged dateOnly,
 * so the site can show just the date instead of a made-up time.
 */
export function parseDate(text, format) {
  if (!text) return null;
  if (DATE_READERS[format]) {
    const parts = DATE_READERS[format](text);
    if (!parts) return null;
    const [d, mo, y] = parts;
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
