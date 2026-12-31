// Handwriting as data: what the hand did, never a picture of it.
import { COLORS, isId } from '../model.ts';

export const TOOLS = ['pen', 'pencil', 'fine', 'marker', 'shape', 'text'] as const;
export type InkTool = (typeof TOOLS)[number];
/** x, y, pressure (0 to 1), tilt from the vertical on each axis (degrees), milliseconds since the stroke began. */
export const STRIDE = 6;
export interface Stroke {
  id: string;
  surface: string;
  /** Later ones are drawn over earlier ones. */
  order: number;
  tool: InkTool;
  /** 'ink' is the colour of the text of the theme; others are of the palette, or a fixed #rrggbb. */
  color: string;
  width: number;
  opacity: number;
  points: Float32Array;
  /** When it was made. */
  at: number;
  /** A written label: its points are the two ends of its base line. */
  text?: string;
}
export type Box = readonly [number, number, number, number];
/** A mark on a page of a PDF, in the measures of that page: words highlighted, or a comment on a spot. */
export interface Mark { id: string; surface: string; kind: 'highlight' | 'comment' | 'bookmark'; color: string; boxes: Box[]; text: string; at: number }

export const MAX_POINTS = 20_000;
export const isInkColor = (v: unknown): v is string => v === 'ink' || (COLORS as readonly unknown[]).includes(v) || (typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v));
type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => typeof v === 'object' && v !== null;
const near = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
export function isStroke(v: unknown): v is Stroke {
  if (!rec(v) || !isId(v['id']) || !isId(v['surface']) || !near(v['order'], -1e15, 1e15) || !(TOOLS as readonly unknown[]).includes(v['tool']) || !isInkColor(v['color'])) return false;
  const p = v['points'];
  if (!near(v['width'], 0.1, 400) || !near(v['opacity'], 0.05, 1) || !near(v['at'], 0, 8.64e15) || !(p instanceof Float32Array) || !p.length || p.length % STRIDE || p.length > MAX_POINTS * STRIDE) return false;
  if ((v['tool'] === 'text') !== (typeof v['text'] === 'string' && v['text'].length <= 500 && p.length === 2 * STRIDE)) return false;
  return p.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7);
}
export function isMark(v: unknown): v is Mark {
  return rec(v) && isId(v['id']) && isId(v['surface']) && (v['kind'] === 'highlight' || v['kind'] === 'comment' || v['kind'] === 'bookmark') && isInkColor(v['color']) && typeof v['text'] === 'string' && v['text'].length <= 5000 && near(v['at'], 0, 8.64e15)
    && Array.isArray(v['boxes']) && v['boxes'].length > 0 && v['boxes'].length <= 500 && v['boxes'].every((b) => Array.isArray(b) && b.length === 4 && b.every((n) => near(n, -1e5, 1e5)));
}
