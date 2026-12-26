// The shape of one collected item (one line on the Live wire), as listed in CLAUDE.md "Data rules".
import type { Right, Forum, Jurisdiction, ItemType } from './taxonomy';

export interface Item {
  id: string;              // hash of the canonical URL
  title: string;           // the headline only, never body text
  url: string;             // link to the original (official copy for judgments)
  source_id: string;       // matches an id in sources/sources.json
  published_at: string;    // ISO date-time (UTC); shown in IST
  fetched_at: string;      // when our collector found it
  right: Right[];          // one or more IP rights
  forum: Forum;
  jurisdiction: Jurisdiction;
  type: ItemType;
  summary?: string;        // our own words, 200 characters at most
  lang?: string;           // language of the headline when it isn't English, e.g. "pt"
  first_seen?: boolean;    // the source gives no date: published_at is when we first saw it
  updated?: boolean;       // the source gives only its "last updated" time, not when it was first published
  date_only?: boolean;     // the source gave a date but no time: show the date alone
}
