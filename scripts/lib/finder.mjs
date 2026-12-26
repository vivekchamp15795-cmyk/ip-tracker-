// The judgment finder: looks for new Indian IP judgments in five places, once per run.
// It keeps to one request per source per run:
//  - Delhi High Court: one run reads the list of latest judgments, the next opens ONE judgment
//    from it that might be about IP, and so on. Each judgment is opened only once.
//  - Indian Kanoon: one court's feed per run, taking the courts in turn.
//  - The open High Court dataset: its file list once a day, then one court's file per run (court-dataset.mjs).
//  - SpicyIP and The Bar Bulletin: their feeds are already read by the collector; the same copy is used.
// A source that fails is reported and never stops the run.
import { checkRobots } from './robots.mjs';
import { BOT_TOKEN } from './fetch.mjs';
import { parseDelhiList, mayBeIP, parseKanoonFeed, parseSpicyWeekly, parseBarBulletin, rightsFromJudgment, benchFromJudgment } from './judgment-parse.mjs';
import { datasetStep } from './court-dataset.mjs';
import { toRecord, addJudgments } from './judgment-store.mjs';

const hc = (forum, name) => ({ forum, name: `${name} High Court` });
const SC = { forum: 'sc', name: 'Supreme Court of India' };
/** Indian Kanoon feeds, in the order we visit them. The courts with most IP work come round more often. */
export const KANOON_ROUND = [
  ['delhi', hc('hc-delhi', 'Delhi')], ['bombay', hc('hc-bombay', 'Bombay')], ['supremecourt', SC],
  ['chennai', hc('hc-madras', 'Madras')], ['delhiorders', hc('hc-delhi', 'Delhi')], ['kolkata', hc('hc-calcutta', 'Calcutta')],
  ['karnataka', hc('hc-other', 'Karnataka')], ['delhi', hc('hc-delhi', 'Delhi')], ['bombay', hc('hc-bombay', 'Bombay')],
  ['gujarat', hc('hc-other', 'Gujarat')], ['kerala', hc('hc-other', 'Kerala')], ['scorders', SC],
  ['kolkata_app', hc('hc-calcutta', 'Calcutta')], ['punjab', hc('hc-other', 'Punjab and Haryana')],
  ['telangana', hc('hc-other', 'Telangana')], ['allahabad', hc('hc-other', 'Allahabad')],
];
const MAX_TRIES = 3;

async function allowed(url, getText) {
  const robots = await checkRobots(url, BOT_TOKEN, getText);
  if (!robots.allowed) throw new Error(robots.reason);
}

/** One step for Delhi: read the list, or open one waiting judgment. */
export async function delhiStep(source, state, { getText, getPdfText }) {
  const waiting = state.waiting ?? [];
  const checked = state.checked ?? [];
  if (waiting.length && state.last === 'list') {
    const [row, ...others] = waiting;
    await allowed(row.url, getText);
    let text;
    try {
      text = await getPdfText(row.url);
    } catch (err) {
      const tries = (row.tries ?? 0) + 1;
      // Try again later, at the back of the queue; give up on this one after three failures.
      const next = tries < MAX_TRIES ? { waiting: [...others, { ...row, tries }], checked } : { waiting: others, checked: [...checked, row.file] };
      return { found: [], count: 1, state: { ...next, last: 'judgment' }, error: `Could not read a judgment (${row.case_no}): ${err.message}` };
    }
    const rights = rightsFromJudgment(text);
    const found = rights.length
      ? [{ ...row, forum: 'hc-delhi', court: 'Delhi High Court', rights, bench: benchFromJudgment(text), link: { kind: 'official', url: row.url } }]
      : [];
    return { found, count: 1, state: { waiting: others, checked: [...checked, row.file], last: 'judgment' } };
  }
  await allowed(source.url, getText);
  const rows = parseDelhiList(await getText(source.url));
  const known = new Set([...checked, ...waiting.map((r) => r.file)]);
  const listed = new Set(rows.map((r) => r.file));
  const fresh = rows.filter((r) => mayBeIP(r) && !known.has(r.file));
  return {
    found: [], count: rows.length,
    // Newest first. Files no longer on the court's list can be forgotten: they can't come up again.
    state: { waiting: [...fresh, ...waiting], checked: checked.filter((f) => listed.has(f)), last: 'list' },
  };
}

/** One step for Indian Kanoon. The clock decides whose turn it is (a new court every 30 minutes),
 *  so nothing has to be saved between runs just to remember the place. */
export async function kanoonStep(source, state, { getText, now }) {
  const turn = Math.floor(now / (30 * 60_000)) % KANOON_ROUND.length;
  const [slug, court] = KANOON_ROUND[turn];
  const url = `https://indiankanoon.org/feeds/latest/${slug}/`;
  try {
    await allowed(url, getText);
    const { found, count } = parseKanoonFeed(await getText(url), court);
    return { found, count, state };
  } catch (err) {
    return { found: [], count: 0, state, error: `${court.name} feed: ${err.message}` };
  }
}

/** Reads the case names in a feed the collector also uses. */
const feedStep = (parse) => async (source, state, { getText }) => {
  await allowed(source.url, getText);
  const found = parse(await getText(source.url));
  return { found, count: found.length, state };
};

const STEPS = { delhi: delhiStep, kanoon: kanoonStep, dataset: datasetStep, 'spicyip-weekly': feedStep(parseSpicyWeekly), 'bar-bulletin': feedStep(parseBarBulletin) };

/**
 * Runs the finder. `previous` is data/judgments.json from the last run.
 * Returns { data, results }: the new file, and per source { count, found, error } for data/status.json.
 */
export async function findJudgments({ sources, previous = {}, getText, getPdfText, getBytes, now = Date.now() }) {
  const foundAt = new Date(now).toISOString();
  const tomorrow = new Date(now + 5.5 * 3_600_000 + 86_400_000).toISOString().slice(0, 10);
  const state = { ...(previous.state ?? {}) };
  const results = {};
  const fresh = [];
  await Promise.all(sources.filter((s) => s.finder && s.enabled !== false).map(async (source) => {
    try {
      const step = STEPS[source.finder];
      if (!step) throw new Error(`Unknown finder "${source.finder}" in sources.json`);
      const r = await step(source, state[source.id] ?? {}, { getText, getPdfText, getBytes, now, known: previous.judgments ?? [] });
      state[source.id] = r.state;
      // A decision dated in the future is a typing slip at the source: leave it out rather than show it.
      const usable = r.found.filter((f) => (f.decided_on ?? f.reported_on) < tomorrow);
      fresh.push(...usable.map((f) => toRecord(f, source.id, foundAt)));
      results[source.id] = { count: r.count, found: usable.length, error: r.error ?? null };
    } catch (err) {
      results[source.id] = { count: 0, found: 0, error: err?.message || String(err) };
    }
  }));
  const judgments = addJudgments(previous.judgments ?? [], fresh.sort((a, b) => a.id.localeCompare(b.id)));
  for (const [id, r] of Object.entries(results)) {
    r.last_item_at = judgments.filter((j) => j.found_by.includes(id)).map((j) => `${j.decided_on ?? j.reported_on}T00:00:00+05:30`)[0] ?? null;
  }
  return { data: { judgments, state }, results };
}
