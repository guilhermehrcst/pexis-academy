// Finding words in the text of a PDF. Pure. A page is its pieces of text, as PDF.js gives them; a place found is said in those pieces, so
// it falls on the same letters of the layer that is drawn over the page.
import { fold } from './find.ts';

export interface Piece { str: string; hasEOL?: boolean }
/** `at[i]` is the piece and the letter that gave the i-th folded letter. */
export interface PageText { text: string; at: readonly (readonly [piece: number, letter: number])[] }
export interface Place { page: number; from: readonly [number, number]; to: readonly [number, number] }

export function readPage(pieces: readonly Piece[]): PageText {
  let text = '';
  const at: [number, number][] = [];
  const add = (letters: string, piece: number, letter: number): void => { for (const c of letters) { if (c === ' ' && (!text || text.endsWith(' '))) continue; text += c; for (let i = 0; i < c.length; i++) at.push([piece, letter]); } };
  pieces.forEach(({ str, hasEOL }, piece) => {
    for (let i = 0; i < str.length;) { const c = String.fromCodePoint(str.codePointAt(i)!); add(fold(c).replace(/\s/g, ' '), piece, i); i += c.length; }
    if (hasEOL) add(' ', piece, Math.max(0, str.length - 1));
  });
  return { text, at };
}
/** Every place of the words, in the order of the book. */
export function findWords(pages: readonly PageText[], words: string, max = 1000): Place[] {
  const wanted = fold(words).replace(/\s+/g, ' ').trim();
  const out: Place[] = [];
  if (!wanted) return out;
  for (const [page, { text, at }] of pages.entries()) {
    for (let i = text.indexOf(wanted); i >= 0 && out.length < max; i = text.indexOf(wanted, i + wanted.length)) {
      const [piece, letter] = at[i + wanted.length - 1]!;
      out.push({ page, from: at[i]!, to: [piece, letter + 1] });
    }
  }
  return out;
}
