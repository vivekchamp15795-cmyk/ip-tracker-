// Turns a raw feed entry into an item in the shape CLAUDE.md lists:
// id, title, url, source_id, published_at, fetched_at, right[], forum, jurisdiction, type.
// No summary: feeds' own text is never stored. Summaries are written by us, later.
import { createHash } from 'node:crypto';
import { isDraft, typeFor } from './law-type.mjs';
import { isAiIp } from './ai-ip.mjs';

/** Query parameters that only track clicks; removing them makes the same page compare equal. */
const TRACKING_PARAM = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|_ga|igshid)$/i;

/**
 * The "canonical" form of a link, so the same page always gives the same id:
 * lower-case host, no #fragment, no tracking parameters, remaining parameters sorted,
 * no trailing slash (except the bare domain).
 */
export function canonicalUrl(href, base) {
  const u = new URL(href, base);
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_PARAM.test(key)) u.searchParams.delete(key);
  }
  u.searchParams.sort();
  if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '');
  return u.toString();
}

/** Item id: a short fingerprint (hash) of the canonical URL. */
export function itemId(canonical) {
  return createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…' };

/** Cleans a headline: removes HTML tags, decodes entities like &amp; and &#8217;, tidies spaces. */
export function cleanTitle(raw) {
  let t = String(raw ?? '');
  t = t.replace(/<[^>]*>/g, ' ');
  // Some feeds encode twice (&amp;#8217;), so decode until nothing changes (at most 3 times).
  for (let i = 0; i < 3; i++) {
    const next = t
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
    if (next === t) break;
    t = next;
  }
  t = t.replace(/\s+/g, ' ').trim();
  // A headline, not an article: cap very long titles.
  return t.length > 300 ? `${t.slice(0, 297).trimEnd()}…` : t;
}

/** Words in a headline that point to a type of IP right. */
const RIGHT_PATTERNS = [
  ['patent', /\bpatent/i],
  ['trademark', /\btrade ?marks?\b|\btrade-marks?\b|\bpassing off\b|\bbrand names?\b/i],
  ['copyright', /\bcopyright|\bpiracy\b|\bpirated\b/i],
  ['design', /\b(industrial|registered|community) designs?\b|\bdesigns? (right|act|registration|law|framework)s?\b/i],
  ['gi', /\bgeographical indications?\b|\bGIs?\b/],
  ['plant-varieties', /\bplant variet(y|ies)\b|\bplant breeders?\b/i],
  ['confidential', /\btrade secrets?\b|\bconfidential information\b/i],
  ['domain', /\bdomain names?\b|\bUDRP\b|\bcybersquat/i],
];

// Words that show a headline is about IP in general, without naming one right.
const GENERAL_IP = /\bintellectual property\b|\bIPRs?\b|\bIP (Division|Office|Appellate)\b|\bIPD\b/i;

/** True if a headline is about IP: it names a right or IP in general. Used for "only_ip" sources. */
export function isAboutIP(title) {
  return detectRights(title).length > 0 || GENERAL_IP.test(title);
}

/** Rights mentioned in a headline, in a fixed order. Empty if none. */
export function detectRights(title) {
  return RIGHT_PATTERNS.filter(([, re]) => re.test(title)).map(([right]) => right);
}

const HOUR = 3_600_000;

/**
 * One feed entry → one item, or null if it has no usable headline or link.
 * `source` gives the default tags; `fetchedAt` is the time of this run (ISO).
 */
export function normaliseEntry(entry, source, fetchedAt) {
  const title = cleanTitle(entry.title);
  if (!title || !entry.link) return null;
  // Sources that publish on every subject (e.g. a High Court's notices) keep only the IP ones.
  // "include" is a pattern for others worth keeping, checked against the headline and the link.
  const included = Boolean(source.include) && new RegExp(source.include, 'iu').test(`${title} ${entry.link}`);
  if (source.only_ip && !included && !isAboutIP(title)) return null;

  // "only_ai_ip": sources read for the AI & IP page keep only headlines about both.
  if (source.only_ai_ip && !isAiIp(title, source)) return null;

  // "only_links": keep only entries whose web address matches (e.g. GOV.UK consultations, not reports).
  if (source.only_links && !new RegExp(source.only_links, 'u').test(entry.link)) return null;

  // Seasonal greetings and the like, listed per source as a pattern in "exclude".
  if (source.exclude && new RegExp(source.exclude, 'iu').test(title)) return null;

  let url;
  try {
    url = canonicalUrl(String(entry.link).trim(), source.url);
  } catch {
    return null; // not a real link
  }
  if (!/^https?:/.test(url)) return null;

  // Some feeds give a day as midnight in their own country ("feed_day_offset", hours ahead of UTC).
  // Keep that calendar day, and don't show a time the publisher never gave.
  if (source.feed_day_offset !== undefined && entry.published) {
    const day = new Date(Date.parse(entry.published) + source.feed_day_offset * HOUR).toISOString().slice(0, 10);
    entry = { ...entry, published: new Date(`${day}T00:00:00+05:30`).toISOString(), dateOnly: true };
  }

  // "require_date" sources: never guess. An undated entry would otherwise look brand new, so it is
  // left out; one dated in the future (time zones) is picked up once that day arrives in India.
  if (source.require_date) {
    const ms = Date.parse(entry.published ?? '');
    if (Number.isNaN(ms) || ms > Date.parse(fetchedAt) + HOUR) return null;
  }

  // Use the feed's date; if it's missing, broken or more than an hour in the future, use the time we found it.
  const fetchedMs = new Date(fetchedAt).getTime();
  const publishedMs = entry.published ? new Date(entry.published).getTime() : NaN;
  let published_at =
    Number.isNaN(publishedMs) || publishedMs > fetchedMs + HOUR ? fetchedAt : new Date(publishedMs).toISOString();

  // Pages that give only a date (no time): if it's today's date in India, use the moment we first
  // saw it, so today's notices sort sensibly and get the "new" dot. The site shows only the date.
  const dateOnly = Boolean(entry.dateOnly) && published_at !== fetchedAt;
  if (dateOnly && istDay(published_at) === istDay(fetchedAt)) published_at = fetchedAt;

  const detected = source.detect_right ? detectRights(title) : [];

  return {
    id: itemId(url),
    title,
    url,
    source_id: source.id,
    published_at,
    fetched_at: fetchedAt,
    right: detected.length ? detected : [...source.right],
    forum: source.forum,
    jurisdiction: source.jurisdiction,
    type: entry.type ?? (isDraft(title, entry.hint) ? 'consultation' : typeFor(title, url, source)),
    ...(dateOnly ? { date_only: true } : {}),
    ...(source.dates_are_updates ? { updated: true } : {}),
    ...(source.first_seen ? { first_seen: true } : {}),
    ...(source.lang ? { lang: source.lang } : {}),
  };
}

const istDayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const istDay = (iso) => istDayFormat.format(new Date(iso));
