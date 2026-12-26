// Writes a short report of the collection run, shown on the run's page on GitHub
// (Actions tab > the run > "Summary"). Outside GitHub Actions it just prints the report.
import { readFile, appendFile } from 'node:fs/promises';

const status = JSON.parse(await readFile('data/status.json', 'utf8'));
const items = JSON.parse(await readFile('data/items.json', 'utf8')).items;
const ist = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST' : '—';
const LABEL = { ok: '✅ OK', error: '❌ Failing', skipped: '⏸️ Switched off' };

const sources = status.sources ?? [];
const failing = sources.filter((s) => s.status === 'error');
const newItems = sources.reduce((n, s) => n + (s.new_items ?? 0), 0);

const lines = [
  '## Collection report',
  '',
  `Checked **${ist(status.checked_at)}** · **${newItems}** new ${newItems === 1 ? 'item' : 'items'} · **${items.length}** items kept (last 30 days; law changes 12 months) · ${failing.length ? `**${failing.length} failing**` : 'no failing sources'}`,
  '',
  '| Source | Status | New | Kept | Problem |',
  '|---|---|---:|---:|---|',
  ...sources.map((s) => `| ${s.name} | ${LABEL[s.status] ?? s.status} | ${s.new_items ?? 0} | ${s.items_kept ?? 0} | ${(s.status === 'error' ? s.error ?? '' : '').replace(/\|/g, '/')} |`),
  '',
];
const text = lines.join('\n');
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n');
else console.log(text);
