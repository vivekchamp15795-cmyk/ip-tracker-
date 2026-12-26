// Decides whether the owner should be told that sources have been failing for a long time.
// One failed check is normal (a site is briefly down); a day of failures needs a human.

export const ALERT_AFTER_HOURS = 24;

/** Sources failing continuously for at least `hours`, longest first. */
export function longFailures(status, now = Date.now(), hours = ALERT_AFTER_HOURS) {
  return (status?.sources ?? [])
    .filter((s) => s.status === 'error' && s.failing_since && now - Date.parse(s.failing_since) >= hours * 3_600_000)
    .sort((a, b) => a.failing_since.localeCompare(b.failing_since));
}

const ist = (iso) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST';

/** The text of the GitHub issue that reports them. */
export function alertBody(failing, now = Date.now(), siteUrl = '') {
  const lines = [
    `These sources have been failing for more than ${ALERT_AFTER_HOURS} hours. The rest of the site keeps working; only these stop adding items.`,
    '',
    '| Source | Failing since | Problem |',
    '|---|---|---|',
    ...failing.map((s) => `| ${s.name} | ${ist(s.failing_since)} (${Math.floor((now - Date.parse(s.failing_since)) / 86_400_000)} days) | ${(s.error ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ')} |`),
    '',
    '**What to do:** open the source\'s page in a browser. If it moved or changed its layout, update its entry in `sources/sources.json` (or ask Claude to). If it is gone for good, set `"enabled": false` there.',
    '',
    `This issue updates itself about once an hour and closes itself once every source works again.${siteUrl ? ` Live status: ${siteUrl}sources/` : ''}`,
  ];
  return lines.join('\n') + '\n';
}
