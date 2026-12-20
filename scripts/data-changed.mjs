// Used by the GitHub Actions workflow after each collection run.
// Exits with code 0 ("yes, save it") if the list of items differs from the last saved copy,
// and 1 if only timestamps changed. This keeps the repository from getting a new commit
// every 30 minutes when nothing new was found.
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const FILE = 'data/items.json';
const now = JSON.parse(await readFile(FILE, 'utf8')).items;
let saved = [];
try {
  saved = JSON.parse(execFileSync('git', ['show', `HEAD:${FILE}`], { encoding: 'utf8' })).items;
} catch {
  // No saved copy yet: anything we have is new.
}
const changed = JSON.stringify(now) !== JSON.stringify(saved);
console.log(changed ? `Items changed (${saved.length} → ${now.length}): saving.` : 'No new items: nothing to save.');
process.exit(changed ? 0 : 1);
