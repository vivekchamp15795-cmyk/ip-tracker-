// Reads data/status.json (written by the collector) and sums it up for the status strip.
import raw from '../../data/status.json';

export interface SourceStatus {
  id: string;
  name: string;
  status: 'ok' | 'error' | 'skipped';
  checked_at: string | null;   // when we last tried this source (ISO, UTC)
  last_item_at: string | null; // newest item we have from it
  error: string | null;        // what went wrong, in plain words
  items_in_feed?: number;      // entries in the feed on the last check
  new_items?: number;          // items first seen on the last check
  items_kept?: number;         // items from this source in data/items.json
}

export interface StatusFile {
  checked_at: string | null;   // when the last collector run finished
  sources: SourceStatus[];
}

const status = raw as StatusFile;

export function getStatus(): StatusFile {
  return status;
}

/** Counts for the strip: "N sources OK · M failing". */
export function getStatusSummary() {
  const sources = status.sources ?? [];
  const failing = sources.filter((s) => s.status === 'error').length;
  return {
    checkedAt: status.checked_at ?? null,
    ok: sources.filter((s) => s.status === 'ok').length,
    failing,
  };
}
