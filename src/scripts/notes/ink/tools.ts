// What the hand is holding. One set of tools for the whole notebook, remembered between visits.
import type { Graph } from '../../../lib/notes/schema.ts';
import { COLOR_NAMES, COLORS } from '../../../lib/notes/model.ts';
import { isInkColor, type InkTool } from '../../../lib/notes/ink/types.ts';
import { SHAPES, type Colors, type Shape } from '../../../lib/notes/ink/geometry.ts';
import { msg } from '../../../i18n/words/editor.ts';

export const DRAWING = ['pen', 'pencil', 'fine', 'marker', 'shape', 'text'] as const satisfies readonly InkTool[];
export type Held = InkTool | 'eraser' | 'lasso' | 'hand';
export interface Style { color: string; width: number; opacity: number }
export type Finger = 'auto' | 'on' | 'off';
export interface Tools { held: Held; styles: Record<InkTool, Style>; shape: Shape; eraser: { part: boolean; size: number }; finger: Finger; ruler: boolean }

/** The least and the most each can be, in units of the page. */
export const WIDTHS: Readonly<Record<InkTool, readonly [number, number, number]>> = { pen: [0.5, 12, 2.5], pencil: [0.5, 10, 2], fine: [0.5, 8, 1.5], marker: [6, 48, 20], shape: [0.5, 12, 2], text: [10, 64, 20] };
const first = (): Tools => ({
  held: 'pen', shape: 'line', eraser: { part: false, size: 12 }, finger: 'auto', ruler: false,
  styles: Object.fromEntries(DRAWING.map((t) => [t, { color: t === 'marker' ? 'yellow' : 'ink', width: WIDTHS[t][2], opacity: t === 'marker' ? 0.85 : t === 'pencil' ? 0.85 : 1 }])) as Record<InkTool, Style>,
});
const KEY = 'paulex.notes.tools';
function read(): Tools {
  const out = first();
  let v: Partial<Tools> | null = null;
  try { v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Tools> | null; } catch { /* the first ones */ }
  if (typeof v !== 'object' || !v) return out;
  if ([...DRAWING, 'eraser', 'lasso'].includes(v.held as never)) out.held = v.held!;
  if (v.shape && v.shape in SHAPES) out.shape = v.shape;
  if (v.finger === 'on' || v.finger === 'off') out.finger = v.finger;
  if (typeof v.eraser?.part === 'boolean' && v.eraser.size >= 4 && v.eraser.size <= 60) out.eraser = { part: v.eraser.part, size: v.eraser.size };
  for (const t of DRAWING) {
    const s = v.styles?.[t];
    if (s && isInkColor(s.color) && s.width >= WIDTHS[t][0] && s.width <= WIDTHS[t][1] && s.opacity >= 0.1 && s.opacity <= 1) out.styles[t] = { color: s.color, width: s.width, opacity: s.opacity };
  }
  return out;
}
let now = read();
const listeners = new Set<() => void>();
export const tools = (): Tools => now;
export function setTools(change: Partial<Tools>): void {
  now = { ...now, ...change };
  // The hand is for a moment: next time there is something to write with.
  try { localStorage.setItem(KEY, JSON.stringify({ ...now, held: now.held === 'hand' ? 'pen' : now.held, ruler: false })); } catch { /* lasts for this page */ }
  for (const tell of listeners) tell();
}
export const setStyle = (tool: InkTool, change: Partial<Style>): void => setTools({ styles: { ...now.styles, [tool]: { ...now.styles[tool], ...change } } });
export const onTools = (tell: () => void): (() => void) => { listeners.add(tell); return () => listeners.delete(tell); };
export const drawingTool = (held: Held): held is InkTool => (DRAWING as readonly string[]).includes(held);

/* ---- The pen and the finger. Until a pen is seen on this device, a finger writes; from then on it moves the page. */
let pen = (() => { try { return localStorage.getItem('paulex.notes.pen') === '1'; } catch { return false; } })();
export const penSeen = (): boolean => pen;
export function sawPen(): void { if (pen) return; pen = true; try { localStorage.setItem('paulex.notes.pen', '1'); } catch { /* seen again next time */ } for (const tell of listeners) tell(); }
export const fingerWrites = (): boolean => now.finger === 'on' || (now.finger === 'auto' && !pen);

/* ---- Colours, as each theme draws them. */
export const INKS = ['ink', ...COLORS] as const;
export const INK_NAMES: Readonly<Record<string, string>> = { ink: msg('tools.tinta'), ...COLOR_NAMES };
/** The colours of a graph's curves, in order. Families match (blue, red, green, purple, orange), so "a curva azul" is blue in both. */
export const linesOf = (graph: Graph): readonly string[] => (graph.tone === 'brand' ? ['royal', 'carmine', 'emerald', 'violet', 'tropical', 'celeste'] : ['blue', 'red', 'green', 'purple', 'orange', 'grey']);
/** The colours seen from an element: a page may be dark in a light theme. */
export function palette(el: Element): Colors {
  const style = getComputedStyle(el);
  const known = new Map<string, string>();
  return (name, tool) => {
    if (name.startsWith('#')) return name;
    const token = variable(name, tool);
    let v = known.get(token);
    if (!v) { v = style.getPropertyValue(token).trim() || 'currentColor'; known.set(token, v); }
    return v;
  };
}
const variable = (name: string, tool?: InkTool): string => (tool === 'marker' ? `--mark-${name === 'ink' ? 'grey' : name}` : name === 'ink' ? '--text-primary' : `--pen-${name}`);
export const swatch = (name: string, tool?: InkTool): string => (name.startsWith('#') ? name : `var(${variable(name, tool)})`);
