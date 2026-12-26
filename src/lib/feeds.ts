// Decides what goes into the RSS feeds: collected headlines (with our one-line summary, if any)
// plus our own judgment summaries, analysis notes and tracking updates, each tagged with
// right, forum and jurisdiction so the per-topic feeds can pick them out.
import { buildRss, rfc822 } from './feed-xml.mjs';
import { getItems, sourceName } from './items';
import { getJudgments, getNotes, getIssues, judgmentHref, noteHref, issueHref, lastMoved, entriesNewestFirst, COURT_NAMES } from './content';
import { getStatus } from './status';
import { SITE_NAME, url } from './site';
import { RIGHTS, FORUMS, JURISDICTIONS, TYPES, type Right, type Forum, type Jurisdiction } from './taxonomy';

export const MAX_FEED_ITEMS = 100;

/** Full web address, e.g. https://…github.io/ip-tracker-/judgments/x/ (feed readers need absolute links). */
export const absolute = (path: string) => new URL(url(path), import.meta.env.SITE).href;

export interface FeedEntry {
  title: string;
  link: string;
  guid: string;
  pubDate: string;
  description?: string;
  categories: string[];
  sourceName?: string;
  sourceUrl?: string;
  rights: string[];
  forum?: string;
  jurisdiction: string;
}

export async function getFeedEntries(): Promise<FeedEntry[]> {
  const entries: FeedEntry[] = [];

  // Collected items: headline and link to the original, plus our own summary when we wrote one.
  for (const i of getItems()) {
    entries.push({
      title: i.title,
      link: i.url,
      guid: `item-${i.id}`,
      pubDate: i.published_at,
      description: i.summary ? `${i.summary} (our summary)` : `${TYPES[i.type]} from ${sourceName(i.source_id)}.${i.first_seen ? ' Dated by when we first saw it.' : ''}`,
      categories: [...i.right.map((r) => RIGHTS[r]), FORUMS[i.forum], JURISDICTIONS[i.jurisdiction]],
      sourceName: sourceName(i.source_id),
      sourceUrl: absolute('sources/'),
      rights: i.right, forum: i.forum, jurisdiction: i.jurisdiction,
    });
  }

  for (const j of await getJudgments()) {
    const d = j.data;
    entries.push({
      title: `${d.parties} (${COURT_NAMES[d.court]})`,
      link: absolute(judgmentHref(j.id).replace(url(''), '')),
      guid: `judgment-${j.id}`,
      pubDate: d.added_on.toISOString(),
      description: `Held: ${d.held}`,
      categories: [...d.rights.map((r) => RIGHTS[r as Right]), FORUMS[d.court], 'Judgment summary'],
      rights: d.rights, forum: d.court, jurisdiction: d.court === 'foreign' ? 'other' : 'in',
    });
  }

  for (const n of await getNotes()) {
    entries.push({
      title: `Analysis: ${n.data.title}`,
      link: absolute(noteHref(n.id).replace(url(''), '')),
      guid: `analysis-${n.id}`,
      pubDate: n.data.date.toISOString(),
      description: n.data.summary,
      categories: [...n.data.rights.map((r) => RIGHTS[r as Right]), 'Analysis'],
      rights: n.data.rights, jurisdiction: 'in',
    });
  }

  // A tracking issue reappears in feeds each time it gets a new entry (the guid includes the date).
  for (const t of await getIssues()) {
    const moved = lastMoved(t);
    entries.push({
      title: `Tracking: ${t.data.question}`,
      link: absolute(issueHref(t.id).replace(url(''), '')),
      guid: `tracking-${t.id}-${moved.toISOString().slice(0, 10)}`,
      pubDate: moved.toISOString(),
      description: `Latest: ${entriesNewestFirst(t)[0].text}`,
      categories: [...t.data.rights.map((r) => RIGHTS[r as Right]), 'Tracking'],
      rights: t.data.rights, jurisdiction: 'in',
    });
  }

  return entries.sort((a, b) => b.pubDate.localeCompare(a.pubDate));
}

export interface FeedDef { path: string; title: string; description: string; filter: (e: FeedEntry) => boolean }

export const allFeed: FeedDef = {
  path: 'feeds/all.xml',
  title: `${SITE_NAME}: everything`,
  description: 'Every new IP law item, judgment summary, analysis note and tracking update.',
  filter: () => true,
};
export const rightFeeds: FeedDef[] = (Object.keys(RIGHTS) as Right[]).map((r) => ({
  path: `feeds/right/${r}.xml`,
  title: `${SITE_NAME}: ${RIGHTS[r]}`,
  description: `New IP law developments on ${RIGHTS[r].toLowerCase()}.`,
  filter: (e) => e.rights.includes(r),
}));
export const forumFeeds: FeedDef[] = (Object.keys(FORUMS) as Forum[]).map((f) => ({
  path: `feeds/forum/${f}.xml`,
  title: `${SITE_NAME}: ${FORUMS[f]}`,
  description: `New IP law developments from ${FORUMS[f]}.`,
  filter: (e) => e.forum === f,
}));
export const jurisdictionFeeds: FeedDef[] = (Object.keys(JURISDICTIONS) as Jurisdiction[]).map((j) => ({
  path: `feeds/jurisdiction/${j}.xml`,
  title: `${SITE_NAME}: ${JURISDICTIONS[j]}`,
  description: `New IP law developments: ${JURISDICTIONS[j]}.`,
  filter: (e) => e.jurisdiction === j,
}));

/** Builds one feed as an HTTP response (Astro writes it to a file at build time). */
export async function feedResponse(def: FeedDef): Promise<Response> {
  const items = (await getFeedEntries()).filter(def.filter).slice(0, MAX_FEED_ITEMS);
  const xml = buildRss({
    title: def.title,
    description: def.description,
    siteUrl: absolute(''),
    feedUrl: absolute(def.path),
    buildDate: getStatus().checked_at ?? new Date().toISOString(),
    items,
  });
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}

/** How many entries each feed holds, for the /feeds/ page. */
export async function feedCounts(defs: FeedDef[]): Promise<Map<string, number>> {
  const all = await getFeedEntries();
  return new Map(defs.map((d) => [d.path, Math.min(all.filter(d.filter).length, MAX_FEED_ITEMS)]));
}

export { rfc822 };
