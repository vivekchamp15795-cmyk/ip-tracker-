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

/** How recent an item must be to get the "new" dot (2 hours). */
export const NEW_WITHIN_MS = 2 * 60 * 60 * 1000;

/** True if `iso` is within the last 2 hours of `now` (and not in the future by more than a minute). */
export function isNew(iso: string | null | undefined, now: number = Date.now()): boolean {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(t)) return false;
  const age = now - t;
  return age >= -60_000 && age <= NEW_WITHIN_MS;
}

// Calendar date in India as "YYYY-MM-DD" (en-CA happens to format dates that way).
const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' });
function istDayNumber(date: Date): number {
  const [y, m, d] = dayKeyFormat.format(date).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/**
 * Whole calendar days from today (in India) until `iso`: 0 = today, 1 = tomorrow, -1 = yesterday.
 * Counts calendar days, not 24-hour blocks, so a deadline "tomorrow at 10am" is always 1.
 */
export function daysUntilIST(iso: string, now: number = Date.now()): number {
  return istDayNumber(new Date(iso)) - istDayNumber(new Date(now));
}

/** "Today", "Tomorrow", "4 days left", "Closed". */
export function daysLeftLabel(days: number): string {
  if (days < 0) return 'Closed';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `${days} days left`;
}

/** Calendar date in India as "YYYY-MM-DD", e.g. for grouping items by day. */
export function istDayKey(iso: string | number | Date): string {
  return dayKeyFormat.format(new Date(iso));
}

const weekdayFormat = new Intl.DateTimeFormat('en-GB', { timeZone: IST, weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

/** Day heading for a "YYYY-MM-DD" key: "Today", "Yesterday", or e.g. "Friday 18 Dec 2026". */
export function dayHeading(dayKey: string, now: number = Date.now()): string {
  // Noon UTC on that date is the same calendar date in India, so it's a safe point to format.
  const noon = new Date(`${dayKey}T12:00:00Z`);
  const diff = istDayNumber(new Date(now)) - istDayNumber(noon);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return weekdayFormat.format(noon).replace(',', '');
}

/** Full date for a "YYYY-MM-DD" key, e.g. "20 Dec 2026" (shown next to "Today"). */
export function dayKeyDate(dayKey: string): string {
  return dateFormat.format(new Date(`${dayKey}T12:00:00Z`));
}
