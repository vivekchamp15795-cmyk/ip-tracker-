// Site-wide settings: name, menu links and footer details, kept in one place.

export const SITE_NAME = 'IP Unpacked';
export const SITE_TITLE = 'IP Unpacked: the updates from IP law';

// Corrections email. Leave empty until you have one; the footer then shows a placeholder.
export const CORRECTIONS_EMAIL = 'svivek0909@gmail.com';

// Who writes the judgment summaries, tracking issues and analysis, shown in each page's provenance line.
// Replace with your name if you want it shown, e.g. 'Your Name'.
export const EDITOR = 'Vivek Singh';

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
  { label: 'Deadlines', path: 'calendar/' },
  { label: 'Sources', path: 'sources/' },
  { label: 'About', path: 'about/' },
  { label: 'Disclaimer', path: 'disclaimer/' },
  { label: 'RSS feeds', path: 'feeds/' },
];

/** Full web address of a site path, e.g. https://…github.io/ip-tracker-/live/ (for canonical links, sharing tags, sitemaps). */
export function absoluteUrl(path = ''): string {
  return new URL(url(path), import.meta.env.SITE).href;
}

/** Shortens text for a meta description (about 155 characters), cutting at a word, not mid-word. */
export function clip(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '') + '…';
}

/** The picture shown when a page is shared on WhatsApp, LinkedIn, X and so on (1200 × 630). */
export const SHARE_IMAGE = { path: 'og/default.png', width: 1200, height: 630, alt: 'IP Unpacked: Indian IP law, as it happens. Judgments, IP Office notices and rule changes, checked every 30 minutes.' };
