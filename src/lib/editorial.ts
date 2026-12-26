// Hand-written content for the home page, shaped for its blocks:
// analysis and tracking issues that moved.
// (Judgments are in found.ts.) The content itself lives in src/content/ (see the README there).
import { getNotes, getIssues, noteHref, issueHref, lastMoved, iso } from './content';

export interface NoteLink { title: string; href: string; date: string }

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Analysis notes, newest first. */
export async function getAnalysis(): Promise<NoteLink[]> {
  return (await getNotes()).map((n) => ({ title: n.data.title, href: noteHref(n.id), date: iso(n.data.date) }));
}

/** Tracking issues with a new entry in the last 7 days, most recent first. */
export async function getTrackingMoved(now = Date.now()): Promise<NoteLink[]> {
  return (await getIssues())
    .filter((i) => now - +lastMoved(i) <= WEEK_MS)
    .map((i) => ({ title: i.data.question, href: issueHref(i.id), date: iso(lastMoved(i)) }));
}
