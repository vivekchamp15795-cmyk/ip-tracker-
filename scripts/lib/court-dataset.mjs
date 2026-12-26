// Reads the open "Indian High Court Judgments" dataset (Dattam Labs, licence CC-BY-4.0), which
// publishes the eCourts details of every High Court judgment once a day. We only download its
// published files; we never visit the eCourts portal itself.
// One request per run: the dataset's file list (once a day), then one court's file per run, then one
// new order per run. An order is listed only after we have opened it and seen that it isn't just a
// withdrawal, a settlement or a case nobody pursued.
import { gunzipSync } from 'node:zlib';
import * as cheerio from 'cheerio';
import { checkRobots } from './robots.mjs';
import { BOT_TOKEN } from './fetch.mjs';
import { readableName, partyKey } from './judgment-parse.mjs';
import { toRecord, sameJudgment } from './judgment-store.mjs';

const BASE = 'https://indian-high-court-judgments.s3.ap-south-1.amazonaws.com/';
/** The benches we read: the four High Courts whose IP cases have their own case numbers. */
export const BENCHES = {
  'court=33_10/bench=hc_cis_mas': { forum: 'hc-madras', court: 'Madras High Court' },
  'court=7_26/bench=dhcdb': { forum: 'hc-delhi', court: 'Delhi High Court' },
  'court=19_16/bench=calcutta_original_side': { forum: 'hc-calcutta', court: 'Calcutta High Court' },
  'court=27_1/bench=newos': { forum: 'hc-bombay', court: 'Bombay High Court' },
};
const LOOK_BACK_DAYS = 45;
const DAY = 86_400_000;

// Case types that are only used for IP: "C.A.(COMM.IPD-PAT)", "CMA(PT)", "OP(TM)", "(TM) A", "IP-COM".
// Note: plain "IP/8/2026" in Madras is an INSOLVENCY petition, so "IP" alone never counts.
const IP_TYPE = /IPD|^IP-?COM\b|\((PT|TM|CR)\)/i;
const IP_OFFICE = /\bController\b.{0,20}\b(Patents|Designs)\b|\bRegistrar\b.{0,8}\b(Trade ?-?Marks?|Copyrights?|Protection of Plant Varieties)\b/i;
// Endings that aren't a ruling worth reading.
const NO_RULING = /withdrawn|prosecution|default|transfer|not pressed|infructuous|registry|deregistered|condoned|closed|settled|compromise/i;

// How a court's order says that it decided nothing: checked in the order's own text.
const ENDED = [
  /\b(dismissed|disposed of|closed) as (having (been|become) )?(withdrawn|not pressed|infructuous|settled)\b/i,
  /\bdismissed (for|in) (want of|non-?|default)\s*-?\s*(prosecution|appearance)?/i,
  /\b(disposed of|decreed)\b[^.]{0,80}\b(in terms of|on the basis of) the (said )?(terms of settlement|settlement agreement|consent terms)/i,
  /\border on the basis of the consent terms\b/i,
  /\bis restored to its original file\b/i,
];
/** True when a SHORT order only ends or restores a case. Long judgments may quote such words about other cases. */
export function decidesNothing(text) {
  const t = text.replace(/\s+/g, ' ');
  return t.split(' ').length < 900 && ENDED.some((re) => re.test(t));
}

/** Rights that follow from the case type or the office being sued. Empty when neither says which. */
function rightsOf(type, parties) {
  if (/IPD-PAT|\(PT\)/i.test(type)) return ['patent'];
  if (/IPD-?A?TM|\(TM\)/i.test(type)) return ['trademark'];
  if (/IPD-CR|\(CR\)/i.test(type)) return ['copyright'];
  if (/IPD-PV/i.test(type) || /Plant Varieties/i.test(parties)) return ['plant-varieties'];
  if (/Registrar\b.{0,8}\bTrade ?-?Marks?/i.test(parties)) return ['trademark'];
  if (/Registrar\b.{0,8}\bCopyright/i.test(parties)) return ['copyright'];
  if (/Controller of Patents\s*(&|and)?\s*(Anr\.?|Ors\.?)?$/i.test(parties)) return ['patent'];
  return []; // e.g. "Controller of Patents and Designs": could be either
}

/** "HONOURABLE MR.JUSTICE P.B. BALAJI" → "Justice P.B. Balaji". Empty unless every name is clear. */
export function benchName(raw) {
  const names = String(raw ?? '').split(',').map((part) => {
    if (/CHIEF JUSTICE\s*$/i.test(part)) return 'Chief Justice';
    const m = /JUSTICE\s+(?:SHRI\s+|SMT\.?\s+|DR\.?\s+)?([A-Z][A-Z .'-]+)$/i.exec(part.trim());
    return m && `Justice ${m[1].trim().toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b[A-Z][a-z]\.(?=[A-Z])/g, (i) => i.toUpperCase())}`;
  });
  return names.every(Boolean) ? names.join(', ') : '';
}

// Some entries put a street address after the name ("…, 82 Janpath", "… E-1518, …"): the name is enough.
const partyName = (s) => readableName(s.replace(/,\s*\d+\s.*$|\s+[A-Z]-\d+,.*$/, '').replace(/\s+/g, ' ').replace(/[\s,&]+$/, ''));

/** One dataset entry (JSON) → { type, case_no, parties, decided_on, bench, disposal }, or null if unclear. */
export function readEntry(json) {
  const $ = cheerio.load(json.raw_html ?? '');
  const title = $('button').first().text().replace(/\s+/g, ' ').trim();
  const m = /^(.*?)\/(\d+)\/(\d{4}) of (.+?) Vs (.+)$/.exec(title);
  if (!m) return null;
  const field = (label) => $('span').filter((_, e) => $(e).text().includes(label)).first().next('font').text().trim();
  const d = /^(\d\d)-(\d\d)-(\d{4})$/.exec(field('Decision Date'));
  if (!d) return null;
  return {
    // eCourts labels Delhi's IP writ petitions "W.C.(C)-IPD"; the court's own orders say "W.P.(C)-IPD".
    type: m[1], case_no: m[1] ? `${m[1].replace(/^W\.C\.\(C\)-IPD$/, 'W.P.(C)-IPD')} ${m[2]}/${m[3]}` : '',
    parties: `${partyName(m[4])} v. ${partyName(m[5])}`,
    decided_on: `${d[3]}-${d[2]}-${d[1]}`,
    bench: benchName($('strong').first().text().replace(/^\s*Judge\s*:\s*/, '')),
    disposal: field('Disposal Nature'),
  };
}

/** Files inside a .tar archive, one at a time: [name, bytes]. */
export function* tarFiles(tar) {
  for (let at = 0; at + 512 <= tar.length;) {
    const name = tar.toString('utf8', at, at + 100).replace(/\0[\s\S]*$/, '');
    if (!name) return;
    const size = parseInt(tar.toString('ascii', at + 124, at + 136), 8) || 0;
    yield [name, tar.subarray(at + 512, at + 512 + size)];
    at += 512 + Math.ceil(size / 512) * 512;
  }
}

/**
 * One court's file → its recent IP judgments. `known` are judgments already on our list from other
 * sources: if this file has the same case, it is returned too, to add the case number, date and judge.
 */
export function judgmentsInArchive(gz, folder, { now, known = [] }) {
  const { forum, court } = BENCHES[folder.replace(/^year=\d+\//, '')];
  const since = new Date(now - LOOK_BACK_DAYS * DAY).toISOString().slice(0, 10);
  const ours = known.filter((j) => j.forum === forum && !j.links.some((l) => l.kind === 'dataset'));
  const wanted = new Set(ours.map((j) => partyKey(j.parties)));
  const out = [];
  let count = 0;
  for (const [name, bytes] of tarFiles(gunzipSync(gz, { maxOutputLength: 1_500_000_000 }))) {
    const day = /_(\d{4}-\d\d-\d\d)\.json$/.exec(name)?.[1];
    if (!day) continue;
    count++;
    if (day < since) continue; // most of the year's entries: skip without opening
    let e;
    try {
      const json = JSON.parse(bytes.toString('utf8'));
      if (json.downloaded !== true) continue; // its PDF isn't in the dataset yet: it comes back once it is
      e = readEntry(json);
    } catch { continue; }
    // The file must be the decision itself, not an earlier order in the same case.
    if (!e || e.decided_on !== day || NO_RULING.test(e.disposal)) continue;
    // No case type and simply "ordered": a procedural request in Madras (a changed title, a form accepted).
    if (!e.type && /^ordered$/i.test(e.disposal)) continue;
    const isIP = IP_TYPE.test(e.type) || IP_OFFICE.test(e.parties);
    if (!isIP && !wanted.has(partyKey(e.parties))) continue;
    const pdf = `${BASE}data/pdf/${folder}/${name.split('/').pop().replace(/json$/, 'pdf')}`;
    out.push({ isIP, parties: e.parties, forum, court, decided_on: e.decided_on, case_no: e.case_no, bench: e.bench, rights: rightsOf(e.type, e.parties), link: { kind: 'dataset', url: pdf } });
  }
  // A case we know only from a news report has no decision date. If this file has two decisions
  // between the same parties, we can't tell which one was reported, so neither is used to fill it in.
  const perCase = new Map();
  for (const j of out) perCase.set(partyKey(j.parties), (perCase.get(partyKey(j.parties)) ?? 0) + 1);
  const undated = new Set(ours.filter((j) => !j.decided_on).map((j) => partyKey(j.parties)));
  const found = out
    .filter((j) => !(undated.has(partyKey(j.parties)) && perCase.get(partyKey(j.parties)) > 1))
    .filter((j) => j.isIP || ours.some((k) => partyKey(k.parties) === partyKey(j.parties) && datesFit(k, j)))
    .map(({ isIP, ...j }) => j);
  return { found, count };
}
const datesFit = (k, j) => {
  if (k.decided_on) return k.decided_on === j.decided_on;
  const gap = (Date.parse(k.reported_on) - Date.parse(j.decided_on)) / DAY;
  return gap >= 0 && gap <= 21;
};

const fileOf = (f) => f.link.url.split('/').pop();

/** File list (XML) → { folder: newest file } for the benches we read. */
export function newestFiles(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const newest = {};
  $('Contents > Key').each((_, el) => {
    const m = /^metadata\/tar\/(year=\d+\/(court=[^/]+\/bench=[^/]+))\/part-\d{8}T\d+Z\.tar\.gz$/.exec($(el).text());
    if (m && BENCHES[m[2]] && !(newest[m[1]] > m[0])) newest[m[1]] = m[0];
  });
  return newest;
}

/** One step: open a waiting court file, or read the file list if today's hasn't been read yet. */
export async function datasetStep(source, state, { getText, getBytes, getPdfText, now, known }) {
  const waiting = state.waiting ?? [];
  const read = state.read ?? {};
  const check = state.check ?? [];     // new orders still to be opened
  // Orders opened and left out. Remembered only as long as the dataset can offer them to us again.
  const oldest = new Date(now - (LOOK_BACK_DAYS + 5) * DAY).toISOString().slice(0, 10);
  const skip = (state.skip ?? []).filter((f) => (/_(\d{4}-\d\d-\d\d)\.pdf$/.exec(f)?.[1] ?? '') >= oldest);
  // The dataset is refreshed between about 2 pm and 4:30 pm in India, so our "day" starts at 5 pm IST.
  const day = new Date(now - 11.5 * 3_600_000).toISOString().slice(0, 10);
  if (!waiting.length && state.listed === day && !check.length) return { found: [], count: state.count ?? 0, state };

  const robots = await checkRobots(BASE, BOT_TOKEN, getText);
  if (!robots.allowed) throw new Error(robots.reason);

  if (waiting.length) {
    const [next, ...others] = waiting;
    const folder = next.key.split('/').slice(2, 5).join('/');
    try {
      const { found, count } = judgmentsInArchive(await getBytes(BASE + next.key), folder, { now, known });
      const listed = (f) => known.some((k) => sameJudgment(k, toRecord(f, source.id, '')));
      const seen = new Set([...skip, ...check.map((f) => fileOf(f))]);
      const isNew = found.filter((f) => !listed(f) && !seen.has(fileOf(f)));
      return { found: found.filter(listed), count, state: { ...state, waiting: others, read: { ...read, [folder]: next.key }, check: [...isNew, ...check], skip, count } };
    } catch (err) {
      const tries = (next.tries ?? 0) + 1;
      return { found: [], count: 0, state: { ...state, waiting: tries < 3 ? [...others, { ...next, tries }] : others }, error: `Could not read ${folder}: ${err.message}` };
    }
  }
  if (state.listed === day) {
    const [{ tries = 0, ...next }, ...others] = check;
    try {
      const nothing = decidesNothing(await getPdfText(next.link.url));
      return { found: nothing ? [] : [next], count: state.count ?? 0, state: { ...state, check: others, skip: nothing ? [...skip, fileOf(next)] : skip } };
    } catch (err) {
      // Try again later. After three failures drop it: the next daily file will offer it again.
      return { found: [], count: state.count ?? 0, state: { ...state, check: tries < 2 ? [...others, { ...next, tries: tries + 1 }] : others, skip }, error: `Could not read an order (${next.case_no || next.parties}): ${err.message}` };
    }
  }
  // In January, last year's folder still receives late December decisions: read the two in turn.
  const date = new Date(now);
  const year = date.getUTCFullYear() - (date.getUTCMonth() === 0 && date.getUTCDate() % 2 === 0 ? 1 : 0);
  const files = newestFiles(await getText(`${BASE}?list-type=2&max-keys=1000&prefix=metadata/tar/year=${year}/`));
  if (!Object.keys(files).length && date.getUTCMonth() !== 0) throw new Error('The dataset lists no files we recognise. Its layout may have changed.');
  const fresh = Object.entries(files).filter(([folder, key]) => read[folder] !== key).map(([, key]) => ({ key }));
  return { found: [], count: state.count ?? 0, state: { ...state, listed: day, waiting: fresh } };
}
