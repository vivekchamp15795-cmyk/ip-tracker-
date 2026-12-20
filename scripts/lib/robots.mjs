// robots.txt: the file where a website says which pages automated tools may fetch.
// We read it before fetching anything from a site, and skip the source if we're not allowed.
// Follows the standard (RFC 9309): pick the rules for our bot name, else the "*" rules;
// the most specific (longest) matching rule wins; on a tie, Allow wins.

/** Splits robots.txt into groups: { agents: ['*'], rules: [{ allow: false, path: '/private' }] }. */
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === 'user-agent') {
      // Several User-agent lines in a row share one group.
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((field === 'allow' || field === 'disallow') && current) {
      lastWasAgent = false;
      if (value === '') continue; // "Disallow:" with nothing after it means "allow everything"
      current.rules.push({ allow: field === 'allow', path: value });
    } else {
      lastWasAgent = false;
    }
  }
  return groups;
}

/** Turns a robots path pattern into a test: "*" matches anything, "$" means "ends here". */
function patternMatches(pattern, path) {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const regex = new RegExp('^' + body.split('*').map(escapeRegex).join('.*') + (anchored ? '$' : ''));
  return regex.test(path);
}
const escapeRegex = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

/** True if robots.txt `text` lets bot `botToken` fetch `path` (path + query, e.g. "/feed?x=1"). */
export function isAllowed(text, botToken, path) {
  const groups = parseRobots(text);
  const token = botToken.toLowerCase();
  // Rules written for our bot by name (matched exactly, ignoring case) win over the "*" rules;
  // several matching groups are combined.
  let chosen = groups.filter((g) => g.agents.some((a) => a === token));
  if (!chosen.length) chosen = groups.filter((g) => g.agents.includes('*'));
  const rules = chosen.flatMap((g) => g.rules);

  let best = null;
  for (const rule of rules) {
    if (!patternMatches(rule.path, path)) continue;
    const longer = !best || rule.path.length > best.path.length;
    const tieAllow = best && rule.path.length === best.path.length && rule.allow;
    if (longer || tieAllow) best = rule;
  }
  return best ? best.allow : true;
}

/**
 * Checks whether we may fetch `url`. Returns { allowed: true } or { allowed: false, reason }.
 * - robots.txt missing (any 4xx answer): allowed, as the standard says.
 * - robots.txt unreachable (5xx, timeout, network): not allowed, to be safe; we try again next run.
 * `getText(url)` is the fetcher (fetchText in real runs, a fake in tests).
 */
export async function checkRobots(url, botToken, getText) {
  const target = new URL(url);
  const robotsUrl = `${target.origin}/robots.txt`;
  let text;
  try {
    text = await getText(robotsUrl);
  } catch (err) {
    if (err.status >= 400 && err.status < 500) return { allowed: true };
    return { allowed: false, reason: `Could not read robots.txt (${err.message}), so we did not fetch the feed` };
  }
  return isAllowed(text, botToken, target.pathname + target.search)
    ? { allowed: true }
    : { allowed: false, reason: 'robots.txt does not allow us to fetch this feed' };
}
