// Site-wide settings: name, menu links and footer details, kept in one place.

export const SITE_NAME = 'IP Unpacked';
export const SITE_TITLE = 'IP Unpacked: the updates from IP law';

// Corrections email. Leave empty until you have one; the footer then shows a placeholder.
export const CORRECTIONS_EMAIL = '';

// Who writes the judgment summaries, tracking issues and analysis, shown in each page's provenance line.
// Replace with your name if you want it shown, e.g. 'Your Name'.
export const EDITOR = 'the editor';

/** Turns a site path like "live/" into a full link that includes the /ip-tracker-/ prefix. */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return base + path.replace(/^\//, '');
}

export interface NavLink {
  label: string;
  path: string; // without the site prefix, e.g. "live/"
}

// Main menu, in the order from the blueprint.
export const mainNav: NavLink[] = [
  { label: 'Live', path: 'live/' },
  { label: 'Judgments', path: 'judgments/' },
  { label: 'Notices', path: 'notices/' },
  { label: 'Law changes', path: 'legislation/' },
  { label: 'Global', path: 'global/' },
  { label: 'Tracking', path: 'tracking/' },
  { label: 'Analysis', path: 'analysis/' },
];

export const footerNav: NavLink[] = [
  { label: 'Sources', path: 'sources/' },
  { label: 'About', path: 'about/' },
  { label: 'Disclaimer', path: 'disclaimer/' },
  { label: 'RSS feeds', path: 'feeds/' },
];
