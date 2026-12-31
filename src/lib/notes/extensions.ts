// Where later tools would attach to the notebook. Types only: nothing here exists yet, nothing in the interface
// offers it, and no code may import a value from this file. A tool that needs anything outside the device must say so
// (`leaves`), and may run only after the student allows that one piece of content to go (`Consent`).
import type { Box, Stroke } from './ink/types.ts';

/** What a tool is given: a copy of what the student chose, never the page or the store. */
export interface Selection { readonly strokes: readonly Stroke[]; readonly box: Box; readonly text: string }
/** Given by the student for one use; it is not kept. */
export interface Consent { readonly what: 'strokes' | 'text' | 'image'; readonly to: string; readonly at: number }
interface Tool<Kind extends string, Out> {
  readonly kind: Kind;
  readonly name: string;
  /** Where the content goes: `null` stays on the device. */
  readonly leaves: string | null;
  /** An answer is a suggestion with how sure it is (0 to 1); the student accepts it or not. `null` when it cannot tell. */
  run(input: Selection, consent: Consent | null, signal: AbortSignal): Promise<{ readonly value: Out; readonly sure: number } | null>;
}
export type HandwritingToText = Tool<'handwriting', string>;
export type HandwritingToFormula = Tool<'formula', { readonly latex: string }>;
export type StrokesToShape = Tool<'shape', readonly Stroke[]>;
export type StrokesToDiagram = Tool<'diagram', readonly Stroke[]>;
export type Explain = Tool<'explain', string>;
/** Words found in handwriting, to search it: made from strokes, thrown away with them. */
export interface InkIndex { readonly surface: string; readonly words: readonly { readonly text: string; readonly box: Box; readonly sure: number }[] }
export type Extension = HandwritingToText | HandwritingToFormula | StrokesToShape | StrokesToDiagram | Explain;
