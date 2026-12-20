// Feed filtering (Live wire, Notices, Law changes, Global), run in the reader's browser.
// - Reads filters from the page address, e.g. /live/?right=trademark,patent&forum=hc-delhi,
//   so a filtered view can be bookmarked and shared.
// - Every chip change shows/hides rows, updates the count, and rewrites the address.
// - Day headings ("Today", "Yesterday") are re-worked against the reader's clock.
import { dayHeading } from '../lib/time';

const GROUPS = ['right', 'forum', 'jurisdiction', 'type'] as const;
type Group = (typeof GROUPS)[number];
type Selection = Record<Group, Set<string>>;

const form = document.querySelector<HTMLFormElement>('[data-filter-form]');
const rows = [...document.querySelectorAll<HTMLElement>('[data-live-row]')];
const days = [...document.querySelectorAll<HTMLElement>('[data-day-group]')];
const countEl = document.querySelector<HTMLElement>('[data-result-count]');
const emptyEl = document.querySelector<HTMLElement>('[data-filter-empty]');
const activeEl = document.querySelector<HTMLElement>('[data-active-count]');
const panel = document.querySelector<HTMLDetailsElement>('[data-filter-panel]');

function readForm(): Selection {
  const sel = {} as Selection;
  for (const g of GROUPS) {
    sel[g] = new Set(
      [...form!.querySelectorAll<HTMLInputElement>(`input[name="${g}"]:checked`)].map((i) => i.value),
    );
  }
  return sel;
}

/** Ticks the chips named in the address. Values not offered on the page are ignored. */
function applyUrlToForm() {
  const params = new URLSearchParams(location.search);
  for (const g of GROUPS) {
    const wanted = new Set((params.get(g) ?? '').split(',').filter(Boolean));
    form!.querySelectorAll<HTMLInputElement>(`input[name="${g}"]`).forEach((input) => {
      input.checked = wanted.has(input.value);
    });
  }
}

/** Writes the current filters into the address without reloading or adding history entries. */
function writeUrl(sel: Selection) {
  const params = new URLSearchParams();
  for (const g of GROUPS) if (sel[g].size) params.set(g, [...sel[g]].join(','));
  // URLSearchParams turns "," into "%2C"; keep commas readable in the address bar.
  const query = params.toString().replace(/%2C/g, ',');
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

function matches(row: HTMLElement, sel: Selection): boolean {
  for (const g of GROUPS) {
    if (!sel[g].size) continue; // nothing chosen in this group: no restriction
    const values = (row.dataset[g] ?? '').split(' ');
    if (!values.some((v) => sel[g].has(v))) return false;
  }
  return true;
}

function update({ syncUrl = true } = {}) {
  const sel = readForm();
  let shown = 0;
  for (const row of rows) {
    const ok = matches(row, sel);
    row.hidden = !ok;
    if (ok) shown++;
  }
  // Hide a day heading when all of its rows are hidden.
  for (const day of days) {
    day.hidden = !day.querySelector('[data-live-row]:not([hidden])');
  }
  const active = GROUPS.reduce((n, g) => n + sel[g].size, 0);
  if (countEl) {
    // The noun can be changed per page, e.g. data-count-noun="judgment" on the Judgments page.
    const noun = countEl.dataset.countNoun ?? 'item';
    const plural = (n: number) => (n === 1 ? noun : `${noun}s`);
    countEl.textContent = active
      ? `Showing ${shown} of ${rows.length} ${plural(rows.length)}`
      : `${rows.length} ${plural(rows.length)} ${countEl.dataset.countLabel ?? ''}`.trim();
  }
  if (emptyEl) emptyEl.hidden = shown > 0;
  if (activeEl) {
    activeEl.hidden = active === 0;
    activeEl.textContent = `${active} on`;
  }
  if (syncUrl) writeUrl(sel);
}

if (form) {
  applyUrlToForm();
  update({ syncUrl: false });

  form.addEventListener('change', () => update());
  // "Clear all filters" is a reset button: let the form clear first, then update.
  form.addEventListener('reset', () => setTimeout(() => update(), 0));
  // The empty state's own "Clear filters" button.
  document.querySelectorAll('[data-clear-from-empty]').forEach((btn) =>
    btn.addEventListener('click', () => {
      form.reset();
      setTimeout(() => {
        update();
        form.querySelector<HTMLInputElement>('input')?.focus();
      }, 0);
    }),
  );
  // Back/forward buttons can change the address; follow them.
  window.addEventListener('popstate', () => {
    applyUrlToForm();
    update({ syncUrl: false });
  });

  // Phones: start with the filter panel folded unless filters are already on.
  // Wide screens: always open.
  const wide = window.matchMedia('(min-width: 1024px)');
  const summary = panel?.querySelector('summary');
  const anyActive = GROUPS.some((g) => readForm()[g].size > 0);
  const applyWidth = () => {
    if (panel && wide.matches) panel.open = true;
    // The 'Filters' line only folds the panel on phones, so only there is it a Tab stop.
    if (summary) summary.tabIndex = wide.matches ? -1 : 0;
  };
  if (panel) panel.open = wide.matches || anyActive;
  applyWidth();
  wide.addEventListener('change', applyWidth);
  // On wide screens the panel can't be folded (its heading isn't a button there).
  panel?.addEventListener('toggle', () => {
    if (wide.matches && !panel.open) panel.open = true;
  });
}

// Re-word day headings against the reader's clock (a page built yesterday says "Today" correctly).
document.querySelectorAll<HTMLElement>('[data-day-label]').forEach((el) => {
  el.textContent = dayHeading(el.dataset.dayLabel!);
});
document.querySelectorAll<HTMLElement>('[data-day-date]').forEach((el) => {
  const label = dayHeading(el.dataset.dayDate!);
  el.hidden = label !== 'Today' && label !== 'Yesterday'; // other headings already include the date
});
