// The list of what can be put on a page: opened by "/", by the Inserir button and by the menu of a block.
import type { IconId } from '../../../lib/notes/icons.ts';
import { fold } from '../../../lib/notes/find.ts';

export interface Choice {
  id: string;
  label: string;
  /** What it is for, in a few words. */
  about: string;
  icon: IconId;
  /** Other words that find it. */
  words: string;
  /** What typing does the same. */
  hint?: string;
  run: () => void;
}
/** Every word of the query must begin a word of the choice; the ones whose name begins with it come first. */
export function choose(list: readonly Choice[], query: string): Choice[] {
  const q = fold(query).trim();
  if (!q) return [...list];
  const parts = q.split(/\s+/);
  return list.map((c, i) => ({ c, i, all: `${fold(c.label)} ${c.id} ${fold(c.words)}`.split(/\s+/) }))
    .filter(({ all }) => parts.every((p) => all.some((w) => w.startsWith(p))))
    .sort((a, b) => Number(!fold(a.c.label).startsWith(q) && a.c.id !== q) - Number(!fold(b.c.label).startsWith(q) && b.c.id !== q) || a.i - b.i).map(({ c }) => c);
}
