// Reads the finished pages' <head> and builds sitemap.xml from them.
// Using each page's own canonical link means the sitemap and the pages can never disagree.

const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`, 'i'))?.[1];
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** What a built page says about itself: its canonical address, title, description, and whether it's hidden from search. */
export function readHead(html) {
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || undefined);
  const tags = head.match(/<(link|meta)\b[^>]*>/gi) ?? [];
  const canonicalTag = tags.find((t) => /rel="canonical"/i.test(t));
  const robotsTag = tags.find((t) => /name="robots"/i.test(t));
  const descTag = tags.find((t) => /name="description"/i.test(t));
  return {
    canonical: canonicalTag ? decode(attr(canonicalTag, 'href') ?? '') : null,
    noindex: robotsTag ? /noindex/i.test(attr(robotsTag, 'content') ?? '') : false,
    title: decode(head.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '').trim(),
    description: descTag ? decode(attr(descTag, 'content') ?? '').trim() : '',
  };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A sitemap listing the given full addresses. */
export function buildSitemap(urls) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...urls].sort().map((u) => `  <url><loc>${esc(u)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
}

/** Problems that would hurt how a page appears in search results; empty if none. */
export function checkPages(pages, siteRoot) {
  const problems = [];
  const seen = new Map();
  for (const p of pages) {
    if (p.noindex) continue;
    if (!p.title) problems.push(`${p.file}: no <title>`);
    if (!p.description) problems.push(`${p.file}: no meta description`);
    if (!p.canonical) problems.push(`${p.file}: no canonical link`);
    else if (!p.canonical.startsWith(siteRoot)) problems.push(`${p.file}: canonical ${p.canonical} is outside ${siteRoot}`);
    else if (seen.has(p.canonical)) problems.push(`${p.file} and ${seen.get(p.canonical)} share the canonical ${p.canonical}`);
    else seen.set(p.canonical, p.file);
  }
  return problems;
}
