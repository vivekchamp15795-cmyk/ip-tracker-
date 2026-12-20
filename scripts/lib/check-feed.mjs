// Checks one RSS feed file: that it is well-formed XML and that every entry has what
// feed readers need. Returns a list of problems in plain words (empty = the feed is fine).
import Parser from 'rss-parser';

const parser = new Parser({ customFields: { feed: [['atom:link', 'selfLink', { keepArray: false }]] } });
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;
const RFC822 = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} GMT$/;

/**
 * @param {string} xml          the feed's text
 * @param {string} expectedSelf the feed's own full address
 * @param {{ maxItems?: number, now?: number }} [opts]
 */
export async function checkFeed(xml, expectedSelf, { maxItems = 100, now = Date.now() } = {}) {
  const problems = [];
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) problems.push('does not start with the XML declaration');
  if (INVALID_XML_CHARS.test(xml)) problems.push('contains characters that XML does not allow');
  if (!/<rss version="2\.0"/.test(xml)) problems.push('is not marked as RSS 2.0');

  let feed;
  try {
    feed = await parser.parseString(xml); // strict XML parser: fails on any malformed markup
  } catch (err) {
    return [...problems, `is not well-formed XML: ${err.message.split('\n')[0]}`];
  }

  for (const f of ['title', 'link', 'description']) if (!feed[f]) problems.push(`channel has no <${f}>`);
  const selfHref = feed.selfLink?.$?.href;
  if (selfHref !== expectedSelf) problems.push(`atom:link self is "${selfHref}", expected "${expectedSelf}"`);
  if (feed.items.length > maxItems) problems.push(`has ${feed.items.length} entries, more than ${maxItems}`);

  const guids = new Set();
  feed.items.forEach((item, n) => {
    const where = `entry ${n + 1} ("${(item.title ?? '').slice(0, 40)}")`;
    if (!item.title) problems.push(`${where} has no title`);
    if (!/^https?:\/\//.test(item.link ?? '')) problems.push(`${where} has no full web link`);
    if (!item.guid) problems.push(`${where} has no guid`);
    else if (guids.has(item.guid)) problems.push(`${where} repeats guid ${item.guid}`);
    guids.add(item.guid);
    if (!RFC822.test(item.pubDate ?? '')) problems.push(`${where} has a badly formatted date: "${item.pubDate}"`);
    else if (Date.parse(item.pubDate) > now + 60 * 60 * 1000) problems.push(`${where} is dated in the future`);
  });
  return problems;
}
