// Reads an RSS or Atom feed and returns the bare facts we need from each entry:
// headline, link and date. We deliberately ignore the entry's text/description:
// we only ever store a headline and our own summary (CLAUDE.md data rule).
import Parser from 'rss-parser';

const parser = new Parser();

/** Feed XML → [{ title, link, published }]. Throws a readable Error if the XML isn't a feed. */
export async function parseFeed(xml) {
  let feed;
  try {
    feed = await parser.parseString(xml);
  } catch (err) {
    throw new Error(`Not a readable RSS/Atom feed (${String(err.message).split('\n')[0]})`);
  }
  return (feed.items ?? []).map((entry) => ({
    title: entry.title ?? '',
    link: entry.link ?? '',
    published: entry.isoDate ?? entry.pubDate ?? null,
  }));
}
