// Reads the hand-written content (src/content/) for the pages, sorted and cross-linked.
// The rules each file must follow are in src/content.config.ts.
import { getCollection, type CollectionEntry } from 'astro:content';
import { url } from './site';
import { formatDateIST } from './time';
import type { Right } from './taxonomy';

export type Judgment = CollectionEntry<'judgments'>;
export type Issue = CollectionEntry<'tracking'>;
export type Note = CollectionEntry<'analysis'>;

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
export const noteHref = (id: string) => url(`analysis/${id}/`);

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

// Every analysis note must have these four sections, as "## Heading" lines in its text.
export const NOTE_SECTIONS = ['Facts', 'Held', 'Why it matters', 'What would change it'];

/** Analysis notes, newest first. Stops the build if a note is missing one of the four sections. */
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection('analysis', published);
  for (const note of notes) {
    const headings = [...(note.body ?? '').matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1].toLowerCase());
    const missing = NOTE_SECTIONS.filter((s) => !headings.includes(s.toLowerCase()));
    if (missing.length) {
      throw new Error(
        `src/content/analysis/${note.id}.md is missing ${missing.map((m) => `"## ${m}"`).join(', ')}. ` +
          `Every analysis note needs these four sections: ${NOTE_SECTIONS.join(' · ')}.`,
      );
    }
  }
  return notes.sort((a, b) => +b.data.date - +a.data.date);
}

// ---- Related items ----

export interface RelatedLink { title: string; href: string; meta?: string }
export interface RelatedGroup { heading: string; links: RelatedLink[] }

const shares = (a: readonly string[], b: readonly string[]) => a.some((x) => b.includes(x));
const judgmentLink = (j: Judgment): RelatedLink => ({
  title: j.data.parties, href: judgmentHref(j.id), meta: `${COURT_NAMES[j.data.court]} · ${dateText(j.data.decided_on)}`,
});
const issueLink = (i: Issue): RelatedLink => ({ title: i.data.question, href: issueHref(i.id), meta: `Last moved ${dateText(lastMoved(i))}` });
const noteLink = (n: Note): RelatedLink => ({ title: n.data.title, href: noteHref(n.id), meta: dateText(n.data.date) });

/** For a judgment: same section first, then same right; its tracking issue; notes about it. */
export async function relatedToJudgment(j: Judgment): Promise<RelatedGroup[]> {
  const others = (await getJudgments()).filter((o) => o.id !== j.id);
  const sameSection = others.filter((o) => shares(o.data.statutes, j.data.statutes));
  const sameRight = others.filter((o) => !sameSection.includes(o) && shares(o.data.rights, j.data.rights));
  const issue = j.data.tracking ? (await getIssues()).find((i) => i.id === j.data.tracking!.id) : undefined;
  const notes = (await getNotes()).filter((n) => n.data.judgment?.id === j.id);
  return [
    { heading: 'The issue we are tracking', links: issue ? [issueLink(issue)] : [] },
    { heading: 'Our analysis', links: notes.map(noteLink) },
    { heading: 'Same section', links: sameSection.slice(0, 3).map(judgmentLink) },
    { heading: 'Same right', links: sameRight.slice(0, 3).map(judgmentLink) },
  ];
}

/** For a tracking issue: judgments and notes filed under it, then other issues on the same right. */
export async function relatedToIssue(issue: Issue): Promise<RelatedGroup[]> {
  const judgments = (await getJudgments()).filter((j) => j.data.tracking?.id === issue.id);
  const notes = (await getNotes()).filter((n) => n.data.tracking?.id === issue.id);
  const others = (await getIssues()).filter((o) => o.id !== issue.id && shares(o.data.rights, issue.data.rights));
  return [
    { heading: 'Judgments on this issue', links: judgments.map(judgmentLink) },
    { heading: 'Our analysis', links: notes.map(noteLink) },
    { heading: 'Other issues on the same right', links: others.slice(0, 3).map(issueLink) },
  ];
}

/** For an analysis note: its judgment and issue, then other notes on the same right. */
export async function relatedToNote(note: Note): Promise<RelatedGroup[]> {
  const j = note.data.judgment ? (await getJudgments()).find((x) => x.id === note.data.judgment!.id) : undefined;
  const issue = note.data.tracking ? (await getIssues()).find((x) => x.id === note.data.tracking!.id) : undefined;
  const others = (await getNotes()).filter((o) => o.id !== note.id && shares(o.data.rights, note.data.rights));
  return [
    { heading: 'The judgment', links: j ? [judgmentLink(j)] : [] },
    { heading: 'The issue we are tracking', links: issue ? [issueLink(issue)] : [] },
    { heading: 'More analysis on the same right', links: others.slice(0, 3).map(noteLink) },
  ];
}

export type { Right };
