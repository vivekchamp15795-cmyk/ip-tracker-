// Writes an RSS 2.0 feed as text. Plain JavaScript (not TypeScript) so the unit tests in
// tests/ can load it directly. No package needed: RSS is a small, fixed XML format.

// Characters XML forbids outright (most control characters). Feeds containing them are rejected
// by feed readers, so they are removed rather than escaped.
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

/** Makes text safe to place inside an XML element or attribute. */
export function escapeXml(text) {
  return String(text ?? '')
    .replace(INVALID_XML_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** RSS dates use the RFC 822 format, e.g. "Sun, 20 Dec 2026 09:00:00 GMT". */
export function rfc822(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(+d)) throw new Error(`Not a valid date for the feed: ${date}`);
  return d.toUTCString();
}

const tag = (name, value) => (value === undefined || value === null || value === '' ? '' : `<${name}>${escapeXml(value)}</${name}>`);

/**
 * @param {object} feed
 * @param {string} feed.title
 * @param {string} feed.description
 * @param {string} feed.siteUrl     absolute address of the site's home page
 * @param {string} feed.feedUrl     absolute address of this feed (feed readers use it to identify the feed)
 * @param {Date|string} feed.buildDate
 * @param {{title: string, link: string, guid: string, pubDate: Date|string, description?: string, categories?: string[], sourceName?: string, sourceUrl?: string}[]} feed.items
 */
export function buildRss({ title, description, siteUrl, feedUrl, buildDate, items }) {
  const entries = items.map((i) =>
    [
      '<item>',
      tag('title', i.title),
      tag('link', i.link),
      `<guid isPermaLink="false">${escapeXml(i.guid)}</guid>`,
      tag('pubDate', rfc822(i.pubDate)),
      tag('description', i.description),
      ...(i.categories ?? []).map((c) => tag('category', c)),
      i.sourceName && i.sourceUrl ? `<source url="${escapeXml(i.sourceUrl)}">${escapeXml(i.sourceName)}</source>` : '',
      '</item>',
    ].filter(Boolean).join(''),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    tag('title', title),
    tag('link', siteUrl),
    tag('description', description),
    '<language>en-IN</language>',
    tag('lastBuildDate', rfc822(buildDate)),
    '<ttl>30</ttl>',
    `<atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>`,
    ...entries,
    '</channel>',
    '</rss>',
    '',
  ].join('\n');
}
