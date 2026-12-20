// Reads data/items.json (written by the collector) and prepares items for pages.
import raw from '../../data/items.json';
import type { Item } from './types';
import { getStatus } from './status';
import { istDayKey } from './time';

interface ItemsFile {
  generated_at?: string;
  items: Item[];
}

const file = raw as ItemsFile;

/** All items, newest first. */
export function getItems(): Item[] {
  return [...(file.items ?? [])].sort((a, b) => b.published_at.localeCompare(a.published_at));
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
