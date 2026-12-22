// Runs in the GitHub Actions workflow after collection. If any source has been failing for
// 24 hours or more, writes the text for the alert issue to the file named on the command line;
// otherwise makes sure that file does not exist. The workflow then opens, updates or closes the issue.
import { readFile, writeFile, rm } from 'node:fs/promises';
import { longFailures, alertBody } from './lib/health.mjs';

const out = process.argv[2] ?? 'alert.md';
const status = JSON.parse(await readFile('data/status.json', 'utf8'));
const failing = longFailures(status);
if (failing.length) {
  await writeFile(out, alertBody(failing, Date.now(), 'https://vivekchamp15795-cmyk.github.io/ip-tracker-/'));
  console.log(`${failing.length} source(s) failing for 24 hours or more: ${failing.map((s) => s.id).join(', ')}`);
} else {
  await rm(out, { force: true });
  console.log('No source has been failing for 24 hours.');
}
