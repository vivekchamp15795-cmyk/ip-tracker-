// Used by the GitHub Actions workflow after each collection run.
// Exits with code 0 ("yes, save it") if the list of items differs from the last saved copy,
// or a source started or stopped failing; and 1 if only timestamps changed. This keeps the
// repository from getting a new commit every 30 minutes when nothing new was found, while
// still remembering when a failure began (for the "sources failing" alert).
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const savedJson = (file) => {
  try {
    return JSON.parse(execFileSync('git', ['show', `HEAD:${file}`], { encoding: 'utf8' }));
  } catch {
    return null; // no saved copy yet
  }
};
const failures = (status) =>
  JSON.stringify((status?.sources ?? []).filter((s) => s.failing_since).map((s) => [s.id, s.failing_since]));

const items = JSON.parse(await readFile('data/items.json', 'utf8')).items;
const savedItems = savedJson('data/items.json')?.items ?? [];
const itemsChanged = JSON.stringify(items) !== JSON.stringify(savedItems);
const failuresChanged = failures(JSON.parse(await readFile('data/status.json', 'utf8'))) !== failures(savedJson('data/status.json'));
const seenChanged = JSON.stringify(JSON.parse(await readFile('data/seen.json', 'utf8'))) !== JSON.stringify(savedJson('data/seen.json'));

// The judgment list, or the finder's place in its queue, moved on.
const judgments = JSON.parse(await readFile('data/judgments.json', 'utf8'));
const savedJudgments = savedJson('data/judgments.json');
const judgmentsChanged = JSON.stringify(judgments.judgments) !== JSON.stringify(savedJudgments?.judgments);
const queueChanged = JSON.stringify(judgments.state) !== JSON.stringify(savedJudgments?.state);

if (itemsChanged) console.log(`Items changed (${savedItems.length} → ${items.length}): saving.`);
else if (failuresChanged) console.log('A source started or stopped failing: saving.');
else if (seenChanged) console.log('New links on a list without dates: saving.');
else if (judgmentsChanged) console.log('New judgments found: saving.');
else if (queueChanged) console.log('The judgment finder moved on in its queue: saving.');
else console.log('No new items: nothing to save.');
process.exit(itemsChanged || failuresChanged || seenChanged || judgmentsChanged || queueChanged ? 0 : 1);
