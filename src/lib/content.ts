// Reads the hand-written content (src/content/) for the pages, sorted and cross-linked.
// The rules each file must follow are in src/content.config.ts.
import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from './site';
import { formatDateIST } from './time';
import type { Right } from './taxonomy';

export type Judgment = CollectionEntry<'judgments'>;
export type Issue = CollectionEntry<'tracking'>;

/** Full court names for headings and breadcrumbs (the badges use the short forms). */
export const COURT_NAMES: Record<Judgment['data']['court'], string> = {
  sc: 'Supreme Court of India',
  'hc-delhi': 'Delhi High Court',
  'hc-bombay': 'Bombay High Court',
  'hc-madras': 'Madras High Court',
  'hc-calcutta': 'Calcutta High Court',
  'hc-other': 'Other High Courts',
  'ip-office': 'IP Office',
  foreign: 'Foreign courts and offices',
};

export const iso = (d: Date) => d.toISOString();
export const dateText = (d: Date) => formatDateIST(d.toISOString());

// Drafts are visible while you run the site on your computer (npm run dev), never on the live site.
const published = <T extends { data: { draft: boolean } }>(e: T) => import.meta.env.DEV || !e.data.draft;

export const judgmentHref = (id: string) => url(`judgments/${id}/`);
export const issueHref = (id: string) => url(`tracking/${id}/`);

/** Judgments, newest decision first. */
export async function getJudgments(): Promise<Judgment[]> {
  return (await getCollection('judgments', published)).sort((a, b) => +b.data.decided_on - +a.data.decided_on);
}

/** The date a tracking issue last moved: its newest entry. */
export const lastMoved = (issue: Issue) => new Date(Math.max(...issue.data.entries.map((e) => +e.date)));

/** Entries newest first. */
export const entriesNewestFirst = (issue: Issue) => [...issue.data.entries].sort((a, b) => +b.date - +a.date);

/** Tracking issues, most recently moved first. */
export async function getIssues(): Promise<Issue[]> {
  return (await getCollection('tracking', published)).sort((a, b) => +lastMoved(b) - +lastMoved(a));
}

// ---- Related items ----

export interface RelatedLink { title: string; href: string; meta?: string }
export interface RelatedGroup { heading: string; links: RelatedLink[] }

const shares = (a: readonly string[], b: readonly string[]) => a.some((x) => b.includes(x));
const judgmentLink = (j: Judgment): RelatedLink => ({
  title: j.data.parties, href: judgmentHref(j.id), meta: `${COURT_NAMES[j.data.court]} · ${dateText(j.data.decided_on)}`,
});
const issueLink = (i: Issue): RelatedLink => ({ title: i.data.question, href: issueHref(i.id), meta: `Last moved ${dateText(lastMoved(i))}` });

/** For a judgment: same section first, then same right; and its tracking issue. */
export async function relatedToJudgment(j: Judgment): Promise<RelatedGroup[]> {
  const others = (await getJudgments()).filter((o) => o.id !== j.id);
  const sameSection = others.filter((o) => shares(o.data.statutes, j.data.statutes));
  const sameRight = others.filter((o) => !sameSection.includes(o) && shares(o.data.rights, j.data.rights));
  const issue = j.data.tracking ? (await getIssues()).find((i) => i.id === j.data.tracking!.id) : undefined;
  return [
    { heading: 'The issue we are tracking', links: issue ? [issueLink(issue)] : [] },
    { heading: 'Same section', links: sameSection.slice(0, 3).map(judgmentLink) },
    { heading: 'Same right', links: sameRight.slice(0, 3).map(judgmentLink) },
  ];
}

/** For a tracking issue: judgments filed under it, then other issues on the same right. */
export async function relatedToIssue(issue: Issue): Promise<RelatedGroup[]> {
  const judgments = (await getJudgments()).filter((j) => j.data.tracking?.id === issue.id);
  const others = (await getIssues()).filter((o) => o.id !== issue.id && shares(o.data.rights, issue.data.rights));
  return [
    { heading: 'Judgments on this issue', links: judgments.map(judgmentLink) },
    { heading: 'Other issues on the same right', links: others.slice(0, 3).map(issueLink) },
  ];
}

export type { Right };
