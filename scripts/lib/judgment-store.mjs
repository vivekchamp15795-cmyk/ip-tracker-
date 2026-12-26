// The permanent list of judgments found (data/judgments.json). Judgments are never dropped by age.
// The same judgment often reaches us from several places, so entries are matched and merged.
import { createHash } from 'node:crypto';
import { partyKey } from './judgment-parse.mjs';

const DAY = 86_400_000;
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;

/** Same judgment? Same court and same parties, and dates that fit. When in doubt: no (two entries, never a wrong merge). */
export function sameJudgment(a, b) {
  if (a.links.some((l) => b.links.some((m) => m.url === l.url && l.kind !== 'report'))) return true;
  if (a.court !== b.court || partyKey(a.parties) !== partyKey(b.parties)) return false;
  // Two cases between the same parties are often decided together: different numbers, different entries.
  const [na, nb] = [a, b].map((j) => /(\d+)\/(\d{4})$/.exec(j.case_no ?? '')?.[0]);
  if (na && nb && na !== nb) return false;
  if (a.decided_on && b.decided_on) return a.decided_on === b.decided_on;
  // One source gives only the day it reported the case: it must be within 3 weeks after the decision.
  const [decided, reported] = a.decided_on ? [a.decided_on, b.reported_on] : [b.decided_on, a.reported_on];
  if (decided) return daysBetween(decided, reported) >= 0 && daysBetween(decided, reported) <= 21;
  return Math.abs(daysBetween(a.reported_on, b.reported_on)) <= 7;
}

const KIND_ORDER = ['official', 'dataset', 'indiankanoon', 'report'];
const SOURCE_OF = { report: { 'spicyip.com': 'SpicyIP', 'thebarbulletin.com': 'The Bar Bulletin' } };
const reportName = (url) => SOURCE_OF.report[new URL(url).hostname.replace(/^www\./, '')] ?? new URL(url).hostname;

/** A parsed entry → the stored shape. */
export function toRecord(entry, sourceId, foundAt) {
  const links = [
    ...(entry.link ? [entry.link] : []),
    ...(entry.report ? [{ kind: 'report', url: entry.report, name: reportName(entry.report) }] : []),
  ];
  return {
    id: createHash('sha256').update(links[0].url).digest('hex').slice(0, 16),
    parties: entry.parties, court: entry.court, forum: entry.forum,
    decided_on: entry.decided_on ?? null, reported_on: entry.reported_on ?? null,
    case_no: entry.case_no ?? '', bench: entry.bench ?? '',
    rights: entry.rights?.length ? entry.rights : ['other'],
    links, found_by: [sourceId], found_at: foundAt,
  };
}

/** Adds what `b` knows to `a`, keeping a's id and the time we first found it. */
function merge(a, b) {
  const official = (r) => r.links.some((l) => l.kind === 'official');
  const better = (official(b) && !official(a)) || (a.parties.includes('…') && !b.parties.includes('…'));
  const rights = [...new Set([...a.rights, ...b.rights])];
  return {
    ...a,
    parties: better ? b.parties : a.parties,
    decided_on: a.decided_on ?? b.decided_on,
    reported_on: [a.reported_on, b.reported_on].filter(Boolean).sort()[0] ?? null,
    case_no: a.case_no || b.case_no,
    bench: a.bench || b.bench,
    rights: rights.length > 1 ? rights.filter((r) => r !== 'other') : rights,
    links: [...a.links, ...b.links.filter((l) => !a.links.some((m) => m.url === l.url))]
      .sort((x, y) => KIND_ORDER.indexOf(x.kind) - KIND_ORDER.indexOf(y.kind)),
    found_by: [...new Set([...a.found_by, ...b.found_by])],
  };
}

/** Existing list + new records → one list, newest first. */
export function addJudgments(existing, fresh) {
  const list = [...existing];
  for (const record of fresh) {
    const i = list.findIndex((j) => sameJudgment(j, record));
    if (i === -1) list.push(record);
    else list[i] = merge(list[i], record);
  }
  const when = (j) => j.decided_on ?? j.reported_on;
  return list.sort((a, b) => when(b).localeCompare(when(a)) || b.found_at.localeCompare(a.found_at) || a.id.localeCompare(b.id));
}
