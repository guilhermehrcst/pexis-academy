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

/** In milliseconds, from when a word begins to arrive. Three words of 3 s: a full turn takes 9 s. */
export const TURN = { arrives: 420, colours: 520, letter: 60, lasts: 260, line: 900, rests: 2150, leaves: 2720, ends: 3000 } as const;
export const CYCLE = TURN.ends * WORDS.length;

/** The pen of a letter: the first half of the word takes one, the rest the other. */
export const penOf = (word: Word, letter: number, letters: number): Pen => word.pens[letter < letters / 2 ? 0 : 1];
