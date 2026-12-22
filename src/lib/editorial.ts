// Hand-written content for the home page, shaped for its blocks:
// judgments to read, analysis, tracking issues that moved, and deadlines this week.
// The content itself lives in src/content/ (see the README there).
import { getJudgments, getNotes, getIssues, judgmentHref, noteHref, issueHref, lastMoved, iso } from './content';
import { daysUntilIST } from './time';
import type { Right, Forum, Status } from './taxonomy';

export interface JudgmentSummary {
  title: string; href: string; forum: Forum; rights: Right[]; decided: string;
  holding: string; bench?: string; caseNumber?: string; status?: Status;
}
export interface NoteLink { title: string; href: string; date: string }
export interface Deadline { date: string; label: string; href?: string }

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Judgment summaries added in the last 7 days, newest decision first (all of them if fewer). */
export async function getJudgmentsToRead(now = Date.now()): Promise<JudgmentSummary[]> {
  return (await getJudgments())
    .filter((j) => now - +j.data.added_on <= WEEK_MS)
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

/** Deadlines from tracking entries falling today or in the next 7 days, soonest first. */
export async function getDeadlinesThisWeek(now = Date.now()): Promise<Deadline[]> {
  const out: Deadline[] = [];
  for (const issue of await getIssues()) {
    for (const e of issue.data.entries) {
      if (!e.deadline) continue;
      const days = daysUntilIST(iso(e.deadline), now);
      if (days >= 0 && days <= 7) out.push({ date: iso(e.deadline), label: e.text, href: issueHref(issue.id) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface DeadlineEntry extends Deadline { issue: string; source: string; days: number }

/** Every deadline in the tracking issues, soonest first, with the days left counted in IST. */
export async function getAllDeadlines(now = Date.now()): Promise<DeadlineEntry[]> {
  const out: DeadlineEntry[] = [];
  for (const issue of await getIssues()) {
    for (const e of issue.data.entries) {
      if (!e.deadline) continue;
      const date = iso(e.deadline);
      out.push({ date, label: e.text, href: issueHref(issue.id), issue: issue.data.question, source: e.url, days: daysUntilIST(date, now) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
