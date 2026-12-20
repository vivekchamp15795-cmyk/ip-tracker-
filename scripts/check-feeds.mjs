// Runs after every build (see "build" in package.json): checks every RSS feed in dist/feeds/.
// If any feed is broken, it lists the problems and stops the build, so a bad feed is never published.
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { checkFeed } from './lib/check-feed.mjs';

// Must match "site" + "base" in astro.config.mjs.
const SITE = 'https://vivekchamp15795-cmyk.github.io/ip-tracker-/';
const DIST = 'dist';
// 1 "everything" feed + 9 rights + 11 forums + 8 jurisdictions (see src/lib/taxonomy.ts)
const EXPECTED_FEEDS = 29;

async function* xmlFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* xmlFiles(path);
    else if (entry.name.endsWith('.xml')) yield path;
  }
}

let failures = 0;
let count = 0;
let entries = 0;
for await (const file of xmlFiles(join(DIST, 'feeds'))) {
  count++;
  const path = relative(DIST, file).split(sep).join('/');
  const xml = await readFile(file, 'utf8');
  entries += (xml.match(/<item>/g) ?? []).length;
  const problems = await checkFeed(xml, SITE + path);
  if (problems.length) {
    failures++;
    console.error(`✖ ${path}`);
    for (const p of problems) console.error(`    ${p}`);
  }
}
if (count !== EXPECTED_FEEDS) {
  failures++;
  console.error(`✖ Found ${count} feeds, expected ${EXPECTED_FEEDS}. If you added a right, forum or jurisdiction, update EXPECTED_FEEDS in scripts/check-feeds.mjs.`);
}
if (failures) {
  console.error(`\nFeed check failed: ${failures} problem${failures === 1 ? '' : 's'}.`);
  process.exit(1);
}
console.log(`Feed check passed: ${count} feeds, ${entries} entries in total, all valid RSS 2.0.`);
