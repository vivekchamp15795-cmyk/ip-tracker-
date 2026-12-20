// Hand-written content for the home page: judgments to read, analysis, tracking issues and deadlines.
// These come from Markdown files you write (Astro content collections), which arrive in
// milestones 8 and 9. Until then each function returns an empty list, and the home page
// shows a plain "nothing yet" message for that block instead of inventing anything.
import type { Right, Forum, Status } from './taxonomy';

export interface JudgmentSummary {
  title: string;
  href: string;
  forum: Forum;
  rights: Right[];
  decided: string;   // ISO date
  holding: string;   // one sentence, our words
  bench?: string;
  caseNumber?: string;
  status?: Status;
}

export interface NoteLink {
  title: string;
  href: string;
  date: string;      // ISO date of the latest entry
}

export interface Deadline {
  date: string;      // ISO date
  label: string;
  href?: string;
}

/** The week's significant judgments, newest first (milestone 8). */
export function getJudgmentsToRead(): JudgmentSummary[] {
  return [];
}

/** Our case notes and explainers, newest first (milestone 9). */
export function getAnalysis(): NoteLink[] {
  return [];
}

/** Tracking issues with a new entry in the last 7 days, newest first (milestone 9). */
export function getTrackingMoved(): NoteLink[] {
  return [];
}

/** Deadlines in the next 7 days (milestone 9, from tracking entries). */
export function getDeadlinesThisWeek(): Deadline[] {
  return [];
}
