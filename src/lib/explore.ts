// The rights offered under "Explore by right" on the home page; each has its own page at /rights/<slug>/.
import { getItems, getLawItems } from './items';
import type { Item } from './types';
import type { Right } from './taxonomy';

export const EXPLORE = [
  { right: 'patent', name: 'Patents' },
  { right: 'trademark', name: 'Trade marks' },
  { right: 'copyright', name: 'Copyright' },
  { right: 'design', name: 'Designs' },
  { right: 'gi', name: 'Geographical indications' },
  { right: 'plant-varieties', name: 'Plant varieties' },
] as const satisfies readonly { right: Right; name: string }[];

/** Everything on one right: headlines from 30 days, plus 12 months of law changes, newest first. */
export function getRightItems(right: Right): Item[] {
  return [...new Set([...getItems(), ...getLawItems()])]
    .filter((i) => i.right.includes(right))
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
}
