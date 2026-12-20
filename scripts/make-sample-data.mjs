// Writes made-up sample items to data/items.json so the site has something to show
// before the real collector exists (milestone 5 replaces this file on every run).
//
// Times are set relative to *now*, so the Live wire always has items from today,
// yesterday and the day before, and a few fresh ones with the "new" dot.
// Every headline ends in "(sample)" and every link points to example.org (a domain
// reserved for examples), so nothing here can be mistaken for a real notice or judgment.
//
// Run: npm run sample-data
import { createHash } from 'node:crypto';
import { writeFile, mkdir, readFile } from 'node:fs/promises';

// Safety: never overwrite real collected data unless asked with --force.
try {
  const current = JSON.parse(await readFile('data/items.json', 'utf8'));
  const isSample = typeof current._note === 'string' && current._note.includes('SAMPLE');
  if (!isSample && !process.argv.includes('--force')) {
    console.error('data/items.json holds real collected items, so sample data was NOT written.\nTo replace them anyway: npm run sample-data -- --force');
    process.exit(1);
  }
} catch {
  // No file yet (or unreadable): fine to write samples.
}

const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3_600_000).toISOString();

// [hours ago, source_id, rights, forum, jurisdiction, type, headline, our summary (optional)]
const rows = [
  [0.4, 'ipindia-notices', ['trademark'], 'ip-office', 'in', 'notice', 'Public notice on revised trade mark hearing schedule'],
  [1.2, 'delhi-hc', ['trademark'], 'hc-delhi', 'in', 'judgment', 'Interim injunction against look-alike packaging for an antacid', 'Our summary: the court found the trade dress deceptively similar and restrained sales pending trial.'],
  [1.8, 'wipo-press', ['patent'], 'treaty', 'intl', 'commentary', 'Annual report shows rise in international patent filings from India'],
  [3.5, 'ipindia-orders', ['patent'], 'ip-office', 'in', 'notice', 'Office order allocating patent examiners to new technology groups'],
  [5, 'eu-ip-helpdesk', ['gi'], 'foreign', 'eu', 'consultation', 'Consultation opens on protecting craft and industrial geographical indications', 'Our summary: comments invited from producer groups; deadline in four weeks.'],
  [7.5, 'delhi-hc', ['patent'], 'hc-delhi', 'in', 'judgment', 'Section 3(d) objection to a crystalline form upheld on appeal'],
  [9, 'wipo-lex', ['copyright'], 'treaty', 'intl', 'law', 'New ratifications recorded for a broadcasting treaty'],
  [12, 'ipindia-notices', ['design'], 'ip-office', 'in', 'journal', 'Designs journal issue published'],
  [20, 'ipindia-notices', ['copyright'], 'government', 'in', 'law', 'Draft amendment rules on copyright society registration notified for comments'],
  [23, 'delhi-hc', ['copyright'], 'hc-delhi', 'in', 'judgment', 'Dynamic injunction extended to mirror sites streaming live cricket'],
  [26, 'eu-ip-helpdesk', ['trademark'], 'foreign', 'eu', 'notice', 'EU trade mark fee changes take effect next quarter'],
  [30, 'wipo-press', ['gi', 'other'], 'treaty', 'intl', 'commentary', 'Report on protection of traditional knowledge in national laws'],
  [33, 'ipindia-orders', ['trademark', 'patent', 'design'], 'ip-office', 'in', 'notice', 'Circular on e-KYC for IP agents and attorneys'],
  [38, 'delhi-hc', ['plant-varieties'], 'hc-delhi', 'in', 'judgment', 'Plant variety registration remanded to the Registrar for fresh hearing'],
  [44, 'wipo-lex', ['patent'], 'foreign', 'jp', 'law', 'Amendments to the patent law on remote hearings published'],
  [50, 'ipindia-notices', ['trademark'], 'ip-office', 'in', 'journal', 'Trade marks journal weekly issue published'],
  [55, 'eu-ip-helpdesk', ['design'], 'foreign', 'eu', 'law', 'Reformed EU design rules: second phase applies'],
  [60, 'delhi-hc', ['confidential'], 'hc-delhi', 'in', 'judgment', 'Former employee restrained from using customer database'],
  [66, 'wipo-press', ['domain'], 'treaty', 'intl', 'notice', 'Domain name dispute filings reach a new high'],
  [70, 'ipindia-orders', ['gi'], 'ip-office', 'in', 'notice', 'GI registry order on tagging of handloom products'],
];

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

const items = rows.map(([h, source_id, right, forum, jurisdiction, type, headline, summary], i) => {
  const url = `https://example.org/sample/${i + 1}`;
  const published_at = hoursAgo(h);
  const item = {
    id: sha(url),
    title: `${headline} (sample)`,
    url,
    source_id,
    published_at,
    fetched_at: new Date(Math.min(now, new Date(published_at).getTime() + 10 * 60_000)).toISOString(),
    right,
    forum,
    jurisdiction,
    type,
  };
  if (summary) item.summary = summary;
  return item;
});

await mkdir('data', { recursive: true });
await writeFile('data/items.json', JSON.stringify({ _note: 'SAMPLE DATA made by scripts/make-sample-data.mjs. The collector (milestone 5) will replace this file.', generated_at: new Date(now).toISOString(), items }, null, 2) + '\n');
console.log(`Wrote ${items.length} sample items to data/items.json`);
