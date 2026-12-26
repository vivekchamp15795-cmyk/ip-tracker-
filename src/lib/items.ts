// Reads data/items.json (written by the collector) and prepares items for pages.
import raw from '../../data/items.json';
import type { Item } from './types';
import { getStatus } from './status';
import { istDayKey } from './time';
import registry from '../../sources/sources.json';
import { isAiIp } from '../../scripts/lib/ai-ip.mjs';

interface ItemsFile {
  generated_at?: string;
  items: Item[];
}

const file = raw as ItemsFile;

/** Everything kept, newest first: 30 days of items, plus 12 months of law changes. */
function getAllKept(): Item[] {
  return [...(file.items ?? [])].sort((a, b) => b.published_at.localeCompare(a.published_at));
}

/** All items from the last 30 days, newest first. */
export function getItems(now = Date.now()): Item[] {
  const cutoff = now - 30 * 86_400_000;
  return getAllKept().filter((i) => new Date(i.published_at).getTime() >= cutoff);
}

/** Items published in the last `hours` hours (the Live wire uses 72). */
export function getRecentItems(hours = 72, now = Date.now()): Item[] {
  const cutoff = now - hours * 3_600_000;
  return getItems().filter((i) => new Date(i.published_at).getTime() >= cutoff);
}

/** Readable name for a source id, taken from the status file; falls back to the id itself. */
export function sourceName(id: string): string {
  return getStatus().sources.find((s) => s.id === id)?.name ?? id;
}

export interface DayGroup {
  day: string;    // "YYYY-MM-DD" in India
  items: Item[];
}

/** Splits items (already newest first) into one group per calendar day in India. */
export function groupByDay(items: Item[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of items) {
    const day = istDayKey(item.published_at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}

// ---- Which items each section page shows (the last 30 days, except law changes: 12 months) ----

/** Indian IP Office and government notices, circulars and journal issues. */
export function getNoticeItems(): Item[] {
  return getItems().filter(
    (i) => i.jurisdiction === 'in' && (i.forum === 'ip-office' || i.type === 'notice' || i.type === 'journal'),
  );
}

/** Acts, rules, amendments and consultations, anywhere, from the last 12 months. */
export function getLawItems(): Item[] {
  return getAllKept().filter((i) => i.type === 'law' || i.type === 'consultation');
}

/** AI and intellectual property together, anywhere: 30 days, plus 12 months of law changes. */
export function getAiIpItems(): Item[] {
  const sources = new Map(registry.sources.map((s) => [s.id, s as { ai_ip_site?: boolean }]));
  return [...new Set([...getItems(), ...getLawItems()])]
    .filter((i) => isAiIp(i.title, sources.get(i.source_id)))
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
}

/** Everything outside India. */
export function getGlobalItems(): Item[] {
  return getItems().filter((i) => i.jurisdiction !== 'in');
}

/** India vs everywhere else, for the home page chips. */
export const isIndia = (i: Item) => i.jurisdiction === 'in';
