// Reads data/status.json (written by the collector) and sums it up for the status strip.
import raw from '../../data/status.json';

export interface SourceStatus {
  id: string;
  name: string;
  status: 'ok' | 'error';
  checked_at: string | null;   // when we last tried this source (ISO, UTC)
  last_item_at: string | null; // newest item we have from it
  error: string | null;        // what went wrong, in plain words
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
  const failing = sources.filter((s) => s.status !== 'ok').length;
  return {
    checkedAt: status.checked_at ?? null,
    ok: sources.length - failing,
    failing,
  };
}
