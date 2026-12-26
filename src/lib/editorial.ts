// Hand-written content for the home page, shaped for its blocks:
// judgments to read, analysis and tracking issues that moved.
// The content itself lives in src/content/ (see the README there).
import { getJudgments, getNotes, getIssues, judgmentHref, noteHref, issueHref, lastMoved, iso } from './content';
import type { Right, Forum, Status } from './taxonomy';

export interface JudgmentSummary {
  title: string; href: string; forum: Forum; rights: Right[]; decided: string;
  holding: string; bench?: string; caseNumber?: string; status?: Status;
}
export interface NoteLink { title: string; href: string; date: string }

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** All published judgment summaries, newest decision first. The home page shows the first five,
 *  so its box never goes blank just because nothing was added this week. */
export async function getJudgmentsToRead(): Promise<JudgmentSummary[]> {
  return (await getJudgments())
    .map((j) => ({
      title: j.data.parties, href: judgmentHref(j.id), forum: j.data.court, rights: j.data.rights as Right[],
      decided: iso(j.data.decided_on), holding: j.data.held, bench: j.data.bench, caseNumber: j.data.case_no, status: j.data.status,
    }));
}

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
