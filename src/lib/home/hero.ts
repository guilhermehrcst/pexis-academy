// The Home's title as data: the words that take turns before "sem limites.", the colours their letters pass through and the line
// drawn under each. Two pens for a word, never six: together the three words and their lines show the whole palette, and no
// moment of it is a rainbow. Pens, not covers: they are legible as text in both themes (tests/palette.test.ts).
import type { AreaId } from '../taxonomy.ts';

type Pen = 'royal' | 'violet' | 'emerald' | 'carmine';
export interface Word { id: string; text: string; pens: readonly [Pen, Pen]; line: AreaId; drawing: string }
/** The lines are drawn by hand on a 300 by 22 grid and stretched to the word. */
export const WORDS = [
  { id: 'aprenda', text: 'Aprenda', pens: ['royal', 'violet'], line: 'humanas', drawing: 'M5 13C62 5 128 4 186 7C226 9 262 11 295 7C240 10 176 12 118 18' },
  { id: 'explore', text: 'Explore', pens: ['emerald', 'royal'], line: 'idiomas', drawing: 'M5 12C28 3 50 3 70 11C90 19 112 19 132 11C152 3 174 3 194 11C214 19 238 18 256 11C270 6 284 5 295 8' },
  { id: 'descubra', text: 'Descubra', pens: ['carmine', 'violet'], line: 'natureza', drawing: 'M5 8C70 15 132 16 190 11C216 9 226 2 213 3C200 5 208 17 234 15C256 13 276 10 295 6' },
] as const satisfies readonly Word[];

/** What plays by itself on the Home is over within this time, and then stands still until someone asks for more: nothing needs a
 *  button to be stopped (WCAG 2.2.2). */
export const BRIEF = 5000;
/** In milliseconds. `turns`: when each word has its turn; the first is already there and takes its colours, the two others follow, and
 *  the first comes back. A word begins to arrive as the one before begins to leave, so there is no moment without one. From the
 *  beginning of a turn: `colours` the first letter, one more each `letter`, each in `lasts`; the line in `line`. */
export const TURN = { turns: [0, 1150, 2400, 3650], leaves: 260, arrives: 340, colours: 90, letter: 34, lasts: 200, line: 520, fades: 330 } as const;
/** The title, from its first movement to its last: the colours of the last word go back to ink. */
export const PASS = 4950;

/** The pen of a letter: the first half of the word takes one, the rest the other. */
export const penOf = (word: Word, letter: number, letters: number): Pen => word.pens[letter < letters / 2 ? 0 : 1];
