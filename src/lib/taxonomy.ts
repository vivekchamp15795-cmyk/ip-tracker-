// The four tags every item gets (right, forum, jurisdiction, type), with their display labels.
// Codes (left) are what the data files store; labels (right) are what readers see.
// Also: the status values used on judgments and law changes.

export const RIGHTS = {
  patent: 'Patent',
  trademark: 'Trade mark',
  copyright: 'Copyright',
  design: 'Design',
  gi: 'GI',
  'plant-varieties': 'Plant varieties',
  confidential: 'Confidential information',
  domain: 'Domain names',
  other: 'Other',
} as const;
export type Right = keyof typeof RIGHTS;

/** Which colour token a right uses. Rights without their own colour share --other. */
export function rightColour(right: Right): 'patent' | 'trademark' | 'copyright' | 'design' | 'gi' | 'other' {
  switch (right) {
    case 'patent':
    case 'trademark':
    case 'copyright':
    case 'design':
    case 'gi':
      return right;
    default:
      return 'other';
  }
}

export const FORUMS = {
  sc: 'Supreme Court',
  'hc-delhi': 'Delhi HC',
  'hc-bombay': 'Bombay HC',
  'hc-madras': 'Madras HC',
  'hc-calcutta': 'Calcutta HC',
  'hc-other': 'High Court',
  'ip-office': 'IP Office',
  government: 'Government',
  foreign: 'Foreign office or court',
  treaty: 'Treaty body',
  media: 'News and blogs', // commentary sites: not a court or office, but where much IP news first appears
} as const;
export type Forum = keyof typeof FORUMS;

export const JURISDICTIONS = {
  in: 'India',
  eu: 'EU',
  us: 'US',
  uk: 'UK',
  cn: 'China',
  jp: 'Japan',
  intl: 'International',
  other: 'Other',
} as const;
export type Jurisdiction = keyof typeof JURISDICTIONS;

export const TYPES = {
  judgment: 'Judgment or order',
  notice: 'Notice or circular',
  law: 'Act, rules or amendment',
  journal: 'Journal publication',
  consultation: 'Consultation',
  commentary: 'Commentary',
} as const;
export type ItemType = keyof typeof TYPES;

/** Shorter type labels for tight spaces like badges. */
export const TYPE_SHORT: Record<ItemType, string> = {
  judgment: 'Judgment',
  notice: 'Notice',
  law: 'Law',
  journal: 'Journal',
  consultation: 'Consultation',
  commentary: 'Commentary',
};

export const STATUSES = {
  pending: 'Pending',
  decided: 'Decided',
  stayed: 'Stayed',
  appealed: 'Appealed',
  'in-force': 'In force',
  'consultation-open': 'Consultation open',
  // For tracking issues
  open: 'Open',
  moving: 'Moving',
  settled: 'Settled',
} as const;
export type Status = keyof typeof STATUSES;
