// Time helpers. Every time on the site is shown in Indian Standard Time, with the date,
// e.g. "20 Dec 2026, 14:30 IST" (a CLAUDE.md rule). Data files store times in ISO format (UTC).

const IST = 'Asia/Kolkata';

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: IST,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: IST,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "20 Dec 2026, 14:30 IST". Returns "unknown time" if the input isn't a valid date. */
export function formatIST(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return 'unknown time';
  // en-GB gives "20 Dec 2026, 14:30"; we add the zone so readers abroad aren't misled.
  return `${dateTimeFormat.format(d)} IST`;
}

/** "20 Dec 2026" in IST. */
export function formatDateIST(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return 'unknown date';
  return dateFormat.format(d);
}

/** How long data can go unchecked before we warn readers (2 hours, from CLAUDE.md). */
export const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

/** True if `iso` is missing or more than 2 hours before `now`. */
export function isStale(iso: string | null | undefined, now: number = Date.now()): boolean {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(t) || now - t > STALE_AFTER_MS;
}
