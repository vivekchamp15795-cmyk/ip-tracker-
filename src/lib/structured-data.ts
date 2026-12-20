// Structured data (JSON-LD): a short, machine-readable description of a page that search engines
// read to understand it (schema.org vocabulary). We only include facts we actually hold.
//
// Judgment and analysis pages are typed "Article": each is our own write-up about a judgment.
// (schema.org has no "LegalDocument" type, and the judgment itself lives on the court's website,
// which the article points to under "about".)
import { SITE_NAME, SITE_TITLE, SHARE_IMAGE, absoluteUrl, clip } from './site';
import { RIGHTS, type Right } from './taxonomy';
import { COURT_NAMES, judgmentHref, noteHref, type Judgment, type Note } from './content';
import { url } from './site';

const CONTEXT = 'https://schema.org';
const site = { '@type': 'Organization', name: SITE_NAME, url: absoluteUrl('') };
const day = (d: Date) => d.toISOString().slice(0, 10);
const pageUrl = (href: string) => absoluteUrl(href.replace(url(''), ''));

/** Home page: the site itself, with its search box. */
export function websiteLd() {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: SITE_TITLE,
    url: absoluteUrl(''),
    description: 'India-first tracker of new intellectual property law developments, updated every 30 minutes.',
    inLanguage: 'en-IN',
    publisher: site,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl('search/')}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** The judgment an article is about: the official copy on the court's or IP Office's website. */
function judgmentAbout(j: Judgment) {
  const d = j.data;
  return {
    '@type': 'CreativeWork',
    name: d.parties,
    url: d.official_url,
    identifier: d.case_no,
    dateCreated: day(d.decided_on),
    creator: { '@type': 'Organization', name: COURT_NAMES[d.court] },
    ...(d.citation ? { alternateName: d.citation } : {}),
  };
}

function articleBase(args: { headline: string; description: string; href: string; published: Date; modified?: Date; keywords: string[] }) {
  return {
    '@context': CONTEXT,
    '@type': 'Article',
    headline: clip(args.headline, 110),
    description: clip(args.description),
    url: pageUrl(args.href),
    mainEntityOfPage: pageUrl(args.href),
    datePublished: day(args.published),
    ...(args.modified ? { dateModified: day(args.modified) } : {}),
    inLanguage: 'en-IN',
    author: site,
    publisher: site,
    image: absoluteUrl(SHARE_IMAGE.path),
    keywords: args.keywords, // a list, because section references contain commas themselves
  };
}

/** A judgment summary page. */
export function judgmentLd(j: Judgment) {
  const d = j.data;
  return {
    ...articleBase({
      headline: d.parties,
      description: d.held,
      href: judgmentHref(j.id),
      published: d.added_on,
      modified: d.updated_on,
      keywords: [...d.rights.map((r) => RIGHTS[r as Right]), ...d.statutes],
    }),
    about: judgmentAbout(j),
  };
}

/** An analysis note; if it's about one of our judgments, that judgment's official copy is named too. */
export function noteLd(n: Note, judgment?: Judgment) {
  const d = n.data;
  return {
    ...articleBase({
      headline: d.title,
      description: d.summary,
      href: noteHref(n.id),
      published: d.date,
      modified: d.updated_on,
      keywords: d.rights.map((r) => RIGHTS[r as Right]),
    }),
    ...(judgment ? { about: judgmentAbout(judgment) } : {}),
  };
}
