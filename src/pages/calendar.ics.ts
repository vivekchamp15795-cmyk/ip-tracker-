// /calendar.ics: the same deadlines as a calendar subscription (iCalendar, RFC 5545).
// Each deadline is an all-day event; calendar apps re-download this file every few hours.
import type { APIRoute } from 'astro';
import { getAllDeadlines } from '../lib/editorial';
import { SITE_NAME, absoluteUrl } from '../lib/site';

// Text in .ics must escape \ ; , and newlines, and lines are folded at 75 octets.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) { out.push(cur); cur = ' '; }
    cur += ch;
  }
  return [...out, cur].join('\r\n');
}
// Dates arrive as full ISO times at UTC midnight (how the content files' plain dates are read); keep the day part.
const day = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
const nextDay = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
};

export const GET: APIRoute = async () => {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const events = (await getAllDeadlines()).flatMap((d) => [
    'BEGIN:VEVENT',
    `UID:${day(d.date)}-${d.href?.split('/').filter(Boolean).pop()}-${Buffer.from(d.label).toString('base64url').slice(0, 16)}@ipunpacked`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day(d.date)}`,
    `DTEND;VALUE=DATE:${nextDay(d.date)}`,
    `SUMMARY:${esc(d.label)}`,
    `DESCRIPTION:${esc(`${d.issue}\nSource: ${d.source}`)}`,
    `URL:${absoluteUrl((d.href ?? '').replace(/^\/ip-tracker-\//, ''))}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ]);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${SITE_NAME}//Deadlines//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${SITE_NAME} deadlines`, 'X-WR-TIMEZONE:Asia/Kolkata', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    ...events, 'END:VCALENDAR',
  ];
  return new Response(lines.map(fold).join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
