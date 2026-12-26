// Reads judgment details (parties, court, date, IP right) out of court lists and legal news feeds.
// Everything returned is a fact printed by the source. Nothing is guessed: a detail the source
// doesn't give is left empty, and no article or judgment text is ever kept.
import * as cheerio from 'cheerio';
import { cleanTitle } from './normalise.mjs';
import { parseDate, LayoutChangedError } from './page.mjs';

const tidy = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** "21 December, 2026" → "2026-12-21" (the calendar date in India), or null. */
export function dayOf(text) {
  const iso = parseDate(String(text ?? '').replace(/(\d)(st|nd|rd|th)\b/g, '$1'), 'words')?.iso;
  return iso ? istDay(iso) : null;
}
export const istDay = (iso) => new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);

// ---- Which IP right? ----

// "Patent" is also an ordinary legal word ("patent illegality" in arbitration), so those uses are skipped.
const RIGHT_WORDS = [
  ['patent', /\bpatent(s|ee|ees|ed|able|ability)?\b(?! (illegal|error|defect|mistake|lack|perver|infirm|on the face))/gi],
  ['trademark', /\btrade ?-?marks?\b|\bpassing[- ]off\b/gi],
  ['copyright', /\bcopyright(s|ed)?\b/gi],
  ['design', /\bdesigns act\b|\bregistered designs?\b|\bdesign (infringement|protection|registration|piracy)\b/gi],
  ['gi', /\bgeographical indications?\b/gi],
  ['plant-varieties', /\bplant variet(y|ies)\b/gi],
  ['confidential', /\btrade secrets?\b/gi],
];
const countWords = (text) => RIGHT_WORDS.map(([right, re]) => [right, (text.match(re) ?? []).length]).filter(([, n]) => n > 0);

/** Rights named in a short text (a headline, an opening paragraph). Empty if none. */
export const rightsNamed = (text) => countWords(text).map(([right]) => right);

// Signs that a short extract really is from an IP case: an IP statute, passing off, or an IP office as a party.
const IP_STATUTE = /\b(Trade ?-?Marks?|Patents?|Copyrights?|Designs) Act\b|\bGeographical Indications of Goods\b|\bProtection of Plant Varieties\b|\bpassing[- ]off\b/i;
const IP_OFFICE = /\bController(s)? (General )?of (Patents|Designs)\b|\bRegistrar of (Trade ?-?Marks?|Copyrights?|Geographical)/i;
export const looksLikeIP = (text) => IP_STATUTE.test(text) || IP_OFFICE.test(text);

/**
 * Decides from a judgment's full text whether it is an IP case, and on which rights.
 * It must cite an IP statute (or passing off) AND keep talking about an IP right:
 * one passing mention in a contract dispute isn't enough. Returns [] if it isn't an IP case.
 */
export function rightsFromJudgment(text) {
  if (!IP_STATUTE.test(text)) return [];
  const counts = countWords(text);
  const top = Math.max(0, ...counts.map(([, n]) => n));
  if (top < 8) return [];
  return counts.filter(([, n]) => n >= 5 && n >= top * 0.2).map(([right]) => right);
}

/** Judges named under "CORAM" on the first pages, e.g. "Justice Jyoti Singh". Empty if not clear. */
export function benchFromJudgment(text) {
  const start = text.search(/\bCORAM\b/);
  if (start === -1) return '';
  const names = [...text.slice(start, start + 600).matchAll(/JUSTICE[ \t]+([A-Z][A-Z .'-]+?)[ \t]*(?=\r?\n|$)/g)].map((m) => tidy(m[1]));
  return names.map((n) => `Justice ${n.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, a, b) => a + b.toUpperCase())}`).join(', ');
}

// ---- Courts ----

const HIGH_COURTS = { delhi: 'hc-delhi', bombay: 'hc-bombay', madras: 'hc-madras', calcutta: 'hc-calcutta' };
const OTHER_HC = 'Allahabad|Andhra Pradesh|Chhattisgarh|Gauhati|Gujarat|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Manipur|Meghalaya|Orissa|Patna|Punjab (?:and|&) Haryana|Rajasthan|Sikkim|Telangana|Tripura|Uttarakhand';
const COURT_RE = new RegExp(`\\b(Supreme Court|(?:(Delhi|Bombay|Madras|Calcutta)|(${OTHER_HC})) (?:High Court|HC))\\b`, 'i');

/** The first Indian court named in a text: { forum, name }, or null. */
export function courtIn(text) {
  const m = COURT_RE.exec(text);
  if (!m) return null;
  if (m[2]) return { forum: HIGH_COURTS[m[2].toLowerCase()], name: `${cap(m[2])} High Court` };
  if (m[3]) return { forum: 'hc-other', name: `${m[3].split(' ').map((w) => (w === 'and' ? w : cap(w))).join(' ')} High Court` };
  return { forum: 'sc', name: 'Supreme Court of India' };
}
const cap = (w) => w[0].toUpperCase() + w.slice(1).toLowerCase();

// ---- Party names ----

const KEEP_LOWER = new Set(['and', 'of', 'the', 'through', 'its', 'as', 'by', 'for', 'trading']);
const NOT_ACRONYM = new Set(['LTD', 'PVT', 'PTE', 'PTY', 'INC', 'ORS', 'ANR', 'CO', 'MR', 'MS', 'DR', 'SHRI', 'SMT', 'NEW', 'SONS', 'BROS', 'DAS', 'DEV', 'DE', 'DEY', 'LAL', 'RAM', 'RAI', 'ROY', 'SEN', 'SON', 'SRI', 'TOY', 'AND']);
/** Court lists print names in capitals: "JOHNSON AND JOHNSON PTE. LTD." → "Johnson and Johnson Pte. Ltd." */
export function readableName(name) {
  const t = tidy(name).replace(/\.\.+$/, '.').replace(/(& ORS\.?)( & ORS\.?)+/i, '$1');
  if (/[a-z]/.test(t.replace(/m\/s\.?/gi, ''))) return t;
  return t.split(' ').map((word, i) => {
    const bare = word.replace(/[^A-Z0-9]/g, '');
    if (i && KEEP_LOWER.has(word.toLowerCase())) return word.toLowerCase();
    // Short words are usually initials or acronyms (FDC, JSW): keep them as the court printed them.
    if (bare.length <= 3 && !NOT_ACRONYM.has(bare) && !KEEP_LOWER.has(word.toLowerCase())) return word;
    return word.toLowerCase().replace(/(^|[-(/.,])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/^M\/S/, 'M/s');
  }).join(' ');
}

// "vs" first; a plain "v" only in small letters, because "B V" and "N V" are part of Dutch company names.
const VS = /\s+(?:vs\.?|versus)\s+/i;
const V = /\s+v\.?\s+/;
const splitParties = (t) => (VS.test(t) ? tidy(t).split(VS) : tidy(t).split(V));
const FILLER = /^(the|m\/?s|mr|mrs|ms|dr|shri|smt|sh|assistant|asst|deputy|joint|and|of|https?|www)$/;
/** The word that identifies a party: "M/s The Akasaa Group" → "akasaa". */
const keyWord = (party) =>
  tidy(party).toLowerCase().replace(/m\/s\.?/g, ' ').split(/[^a-z0-9]+/).find((w) => w.length > 1 && !FILLER.test(w)) ?? '';
export const partyKey = (parties) => splitParties(parties).slice(0, 2).map(keyWord).join('|');

// ---- The four kinds of source ----

const VS_DATE = /^(.+?\s+(?:[Vv][Ss]\.?|v\.?|versus)\s+.+?)\s+on\s+(\d{1,2}\s+\w+,?\s+\d{4})(?:\s*\((.+?)\))?$/;

/** Delhi High Court's "Latest Judgments" table → [{ file, case_no, decided_on, parties, url }]. */
export function parseDelhiList(html) {
  const $ = cheerio.load(html);
  const rows = $('table tr').map((_, tr) => {
    const td = $(tr).find('td');
    const url = $(tr).find('a[href*="showFileJudgment"]').attr('href');
    const cell = (n) => tidy(td.eq(n).text());
    if (td.length < 6 || !url || !dayOf(cell(2))) return null;
    return {
      file: url.split('/').pop(), url, case_no: cell(1).replace(' - ', ' '), decided_on: dayOf(cell(2)),
      parties: `${readableName(cell(3))} v. ${readableName(cell(4))}`,
    };
  }).get();
  if (!rows.length) throw new LayoutChangedError('Found no judgments in the table. The page layout may have changed.');
  return rows;
}

/** Could this Delhi case be about IP? Commercial suits and appeals, the IP Division, or an IP office as a party. */
export const mayBeIP = (row) =>
  /IPD/i.test(row.case_no) || /^(CS|FAO|RFA)\s?(\(OS\))?\s?\(COMM\)|^CS\(OS\)/i.test(row.case_no) || IP_OFFICE.test(row.parties);

/** One Indian Kanoon court feed → the entries whose opening lines show an IP case. */
export function parseKanoonFeed(xml, court) {
  const $ = cheerio.load(xml, { xmlMode: true });
  if (!$('channel').length) throw new Error('Not a readable feed');
  const entries = $('item');
  const found = entries.map((_, item) => {
    const m = VS_DATE.exec(cleanTitle($(item).find('title').first().text()));
    const opening = cleanText($(item).find('description').first().text());
    const url = tidy($(item).find('link').first().text());
    if (!m || !isKanoonDoc(url) || !looksLikeIP(`${m[1]} ${opening}`)) return null;
    return {
      parties: tidyVs(m[1]), decided_on: dayOf(m[2]), forum: court.forum, court: court.name,
      rights: rightsNamed(`${m[1]} ${opening}`), link: { kind: 'indiankanoon', url },
    };
  }).get();
  return { count: entries.length, found };
}
const isKanoonDoc = (u) => /^https:\/\/indiankanoon\.org\/doc\/\d+\/?$/.test(u ?? '');
const tidyVs = (t) => tidy(t).replace(VS.test(t) ? VS : V, ' v. ').replace(/ \.\.\.(?= |$)/g, '…');
const cleanText = (html) => tidy(cheerio.load(String(html ?? '')).root().text());
const encoded = ($, item) => $(item).children().filter((_, x) => x.name === 'content:encoded').text();

/** SpicyIP feed → the cases listed in its Weekly Review ("A vs B on 9 December, 2026 (Delhi High Court)"). */
export function parseSpicyWeekly(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const out = [];
  $('item').each((_, item) => {
    if (!/weekly review/i.test($(item).find('title').first().text())) return;
    const post = tidy($(item).find('link').first().text());
    const reported_on = istDay($(item).find('pubDate').first().text());
    const html = encoded($, item);
    const q = cheerio.load(html);
    const cases = q('a[href*="indiankanoon.org/doc/"]').map((_, a) => ({ a, m: VS_DATE.exec(tidy(q(a).text())) })).get().filter((c) => c.m);
    for (const { a, m } of cases) {
      const court = courtIn(m[3] ?? '');
      const decided_on = dayOf(m[2]);
      if (!court || !decided_on || !isKanoonDoc(q(a).attr('href'))) continue;
      // The paragraphs up to the next case are read only to name the right; none of the text is kept.
      let text = m[1];
      for (let p = q(a).closest('p').next(); p.length && !p.find('a[href*="indiankanoon.org/doc/"]').filter((_, x) => VS_DATE.test(tidy(q(x).text()))).length && !/^h\d$/.test(p[0].name); p = p.next()) text += ` ${p.text()}`;
      out.push({
        parties: tidyVs(m[1]), decided_on, reported_on, forum: court.forum, court: court.name,
        rights: rightsNamed(text), link: { kind: 'indiankanoon', url: q(a).attr('href') }, report: post,
      });
    }
  });
  return out;
}

/** The Bar Bulletin's IP feed → posts that carry a case name. The decision date isn't given, only the report's. */
export function parseBarBulletin(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  return $('item').map((_, item) => {
    const title = cleanTitle($(item).find('title').first().text());
    const q = cheerio.load(encoded($, item));
    const name = q('em').map((_, e) => tidy(q(e).text())).get().filter((t) => splitParties(t).length === 2 && t.length < 200).pop();
    const url = tidy($(item).find('link').first().text());
    const published = Date.parse($(item).find('pubDate').first().text());
    const text = tidy(q.root().text()).slice(0, 700);
    const court = courtIn(title) ?? courtIn(text);
    if (!name || !court || !url.startsWith('https://thebarbulletin.com/') || Number.isNaN(published)) return null;
    const tags = $(item).find('category').map((_, c) => $(c).text()).get().join(' . ');
    return {
      parties: tidyVs(name), decided_on: null, reported_on: istDay(new Date(published).toISOString()),
      forum: court.forum, court: court.name, rights: rightsNamed(`${title} . ${tags} . ${text}`), report: url,
    };
  }).get();
}
