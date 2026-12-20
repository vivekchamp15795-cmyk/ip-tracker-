// Runs after every build (see "build" in package.json). Reads every finished page in dist/,
// checks each one that search engines may list has a title, description and canonical link,
// and writes dist/sitemap.xml. Pages marked noindex (404, styleguide) are left out.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { readHead, buildSitemap, checkPages } from './lib/sitemap.mjs';

// Must match "site" + "base" in astro.config.mjs.
const SITE_ROOT = 'https://vivekchamp15795-cmyk.github.io/ip-tracker-/';
const DIST = 'dist';

async function* htmlFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'pagefind' && entry.name !== '_astro') yield* htmlFiles(path);
    } else if (entry.name.endsWith('.html')) yield path;
  }
}

const pages = [];
for await (const file of htmlFiles(DIST)) {
  pages.push({ file: relative(DIST, file).split(sep).join('/'), ...readHead(await readFile(file, 'utf8')) });
}
const problems = checkPages(pages, SITE_ROOT);
if (problems.length) {
  console.error('✖ Page check failed:');
  for (const p of problems) console.error(`    ${p}`);
  process.exit(1);
}
const listed = pages.filter((p) => !p.noindex).map((p) => p.canonical);
await writeFile(join(DIST, 'sitemap.xml'), buildSitemap(listed));
console.log(`Sitemap written: ${listed.length} pages (${pages.length - listed.length} left out as noindex). Every page has a title, description and canonical link.`);
