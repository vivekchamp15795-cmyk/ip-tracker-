// Reads the source registry (sources/sources.json) and pairs each source with its latest health
// record from data/status.json, for the Sources page.
import registry from '../../sources/sources.json';
import { getStatus, type SourceStatus } from './status';
import type { Right, Forum, Jurisdiction, ItemType } from './taxonomy';

export interface Source {
  id: string;
  name: string;
  homepage?: string;
  url: string;
  method: 'rss' | 'page' | string;
  type: ItemType;
  right: Right[];
  forum: Forum;
  jurisdiction: Jurisdiction;
  enabled?: boolean;
  note?: string;
}

export type Health = 'ok' | 'failing' | 'off' | 'unchecked';

export interface SourceRow {
  source: Source;
  status: SourceStatus | null;
  health: Health;
}

export function getSourceRows(): SourceRow[] {
  const statuses = getStatus().sources ?? [];
  return (registry.sources as Source[]).map((source) => {
    const status = statuses.find((s) => s.id === source.id) ?? null;
    let health: Health = 'unchecked';
    if (source.enabled === false || status?.status === 'skipped') health = 'off';
    else if (status?.status === 'error') health = 'failing';
    else if (status?.status === 'ok') health = 'ok';
    return { source, status, health };
  });
}
