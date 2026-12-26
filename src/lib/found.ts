// Recent IP judgments for the Judgments page and the home page: the automatic list
// (data/judgments.json, written by the judgment finder) joined with our own reviewed summaries.
import raw from '../../data/judgments.json';
import briefs from '../content/case-summaries.json';
import registry from '../../sources/sources.json';
import { partyKey } from '../../scripts/lib/judgment-parse.mjs';
import { getJudgments, judgmentHref, COURT_NAMES, iso } from './content';
import { getItems, sourceName } from './items';
import { getStatus } from './status';
import { istDayKey } from './time';
import type { Item } from './types';
import type { Right, Forum } from './taxonomy';

export interface JudgmentLink { kind: 'official' | 'dataset' | 'indiankanoon' | 'report'; url: string; name?: string }
export interface RecentJudgment {
  parties: string; court: string; forum: Forum; rights: Right[];
  decidedOn: string | null;   // "YYYY-MM-DD"; null when only the report's date is known
  reportedOn: string | null;
  caseNo: string; bench: string; links: JudgmentLink[];
  foundAt: string | null;     // when the finder first saw it; null for hand-added summaries
  summary?: { href: string; held: string };       // our longer, hand-reviewed page about it
  brief?: { text: string; reviewedOn: string };   // one or two AI-assisted sentences, approved by the owner
}
interface Stored {
  id: string; parties: string; court: string; forum: string; rights: string[]; decided_on: string | null; reported_on: string | null;
  case_no: string; bench: string; links: JudgmentLink[]; found_at: string;
}

const BRIEFS = new Map(briefs.summaries.map((s) => [s.id, { text: s.text, reviewedOn: s.reviewed_on }]));

/** Every IP judgment we know of, newest first. */
export async function getRecentJudgments(): Promise<RecentJudgment[]> {
  const list: RecentJudgment[] = (raw.judgments as Stored[]).map((j) => ({
    parties: j.parties, court: j.court, forum: j.forum as Forum, rights: j.rights as Right[],
    decidedOn: j.decided_on, reportedOn: j.reported_on, caseNo: j.case_no, bench: j.bench, links: j.links, foundAt: j.found_at, brief: BRIEFS.get(j.id),
  }));
  for (const s of await getJudgments()) {
    const d = s.data;
    const decidedOn = istDayKey(iso(d.decided_on));
    const summary = { href: judgmentHref(s.id), held: d.held };
    // If the finder has the same judgment, add our summary to it instead of listing it twice.
    const same = list.find((j) => j.decidedOn === decidedOn && j.forum === d.court && partyKey(j.parties) === partyKey(d.parties));
    if (same) {
      same.summary = summary;
      if (!same.links.some((l) => l.kind === 'official')) same.links.unshift({ kind: 'official', url: d.official_url });
      continue;
    }
    list.push({
      parties: d.parties, court: COURT_NAMES[d.court], forum: d.court, rights: d.rights as Right[], decidedOn, reportedOn: null,
      caseNo: d.case_no, bench: d.bench, links: [{ kind: 'official', url: d.official_url }], foundAt: null, summary,
    });
  }
  return list.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
}
export const dateOf = (j: RecentJudgment) => (j.decidedOn ?? j.reportedOn)!;

// Headlines about a court's ruling, from the legal news sites. They don't name the case, so they
// are shown separately as leads, and never turned into an entry in the list.
const COURT = /\b(Supreme Court|High Court|HC|SC)\b/;
const RULING = /\b(grants?|granted|restrains?|refus(es|ed)|reject(s|ed)?|upholds?|upheld|dismiss(es|ed)|sets? aside|quash(es|ed)|allows?|allowed|rules?|ruled|holds|held|orders?|ordered|directs?|bars?|barred|revokes?|protects?|den(y|ies|ied)|declines?|stays?|injuncts?|clarif(y|ies|ied)|appoints?|cancels?|affirms?|can'?t|cannot)\b|: [A-Z][\w ]*(High Court|HC|Supreme Court)$/i;

export function getPressLeads(judgments: RecentJudgment[], limit = 12): (Item & { source: string })[] {
  const listed = new Set(judgments.flatMap((j) => j.links.map((l) => l.url.replace(/\/$/, ''))));
  return getItems()
    .filter((i) => i.forum === 'media' && i.jurisdiction === 'in' && COURT.test(i.title) && RULING.test(i.title) && !listed.has(i.url.replace(/\/$/, '')))
    .slice(0, limit)
    .map((i) => ({ ...i, source: sourceName(i.source_id).replace(/[:(].*$/, '').trim() }));
}

export interface FinderCheck { name: string; ok: boolean; checkedAt: string | null }
/** The places the finder reads, and how the last check went. */
export function getFinderChecks(): FinderCheck[] {
  const statuses = getStatus().sources ?? [];
  return (registry.sources as { id: string; name: string; finder?: string }[]).filter((s) => s.finder).map((s) => {
    const st = statuses.find((x) => x.id === s.id);
    return { name: s.name, ok: st?.status === 'ok', checkedAt: st?.checked_at ?? null };
  });
}
