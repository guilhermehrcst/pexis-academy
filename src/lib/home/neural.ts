// The last picture of the Home ("Neural Flow"): a network of several layers through which the six areas of knowledge pass. They come in
// apart, close together, cross and go on in another order. It is a picture of connections, not of any model at work.
// Here is what it is made of, without a browser: where the neurons are, what joins them, what runs along and when. The page draws a
// still of it when it is built (strands) and src/scripts/home/neural.ts draws it whole, with the same numbers. The same seed gives the
// same picture every time; tests/home-motion.test.ts reads it.
import { AREA_ORDER } from '../taxonomy.ts';

export const FLOWS = AREA_ORDER.length;
/** Where each area leaves, from the top: none where it came in. */
const LEAVES = [3, 5, 1, 4, 0, 2];
/** The five moments, in seconds: it forms, wakes, comes together, works, and is still. Under five in all, so it needs no button to be
 *  stopped (WCAG 2.2.2). */
export const MOMENTS = { forms: 0, wakes: 0.85, gathers: 1.75, works: 2.5, settles: 3.7, ends: 4.9 } as const;
/** How long one signal takes from edge to edge. */
export const CROSSES = 1.45;
/** How a column and its lines come: one column after the other, each line from its neuron to the next. */
export const FORMS = { column: 0.085, line: 0.55 } as const;

export interface Shape { layers: number; rows: number }
/** What fits: a column needs about 90 px to be read as one. */
export const shapeFor = (width: number): Shape => (width < 600 ? { layers: 7, rows: 24 } : width < 1100 ? { layers: 9, rows: 36 } : { layers: 11, rows: 42 });
/** How many lines are meant for a width; how many there are is what the device drew in time. */
export const linesFor = (width: number, cores: number): number => (width < 600 ? (cores >= 6 ? 7000 : 3000) : width < 1100 ? 16000 : width < 1800 || cores < 8 ? 36000 : 60000);
export const signalsFor = (width: number): number => (width < 600 ? 150 : width < 1100 ? 320 : 620);

/** The first and the last column are out of sight, so that the lines come from beyond the page. 0 to 1 is the width. */
export const columnAt = ({ layers }: Shape, layer: number): number => (layer - 0.25) / (layers - 1.5);
/** Open and closed by turns, widest in the middle: half the height of a column, where 1 is the whole. */
export function reach({ layers }: Shape, layer: number): number {
  const d = Math.abs(layer - (layers - 1) / 2);
  return d % 2 ? 0.27 + 0.025 * d : 1 - 0.07 * d;
}
/** From the top, the place of each flow in a layer: it goes from the order of arrival to the one of leaving. */
function ranks({ layers }: Shape, layer: number): number[] {
  const s = layer / (layers - 1);
  const key = LEAVES.map((to, from) => from * (1 - s) + to * s + from * 1e-3);
  const sorted = [...key].sort((a, b) => a - b);
  return key.map((k) => sorted.indexOf(k));
}
/** Height of a neuron, -1 to 1. Where a column is open the six are apart. */
export function rowAt(shape: Shape, layer: number, flow: number, n: number): number {
  const each = shape.rows / FLOWS, r = reach(shape, layer), apart = r > 0.5 ? 0.35 : 0;
  const place = ranks(shape, layer)[flow]! * (each + apart) + n;
  return (2 * place / (shape.rows - 1 + apart * (FLOWS - 1)) - 1) * r;
}

/** The same numbers every time (mulberry32). */
function dice(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** How many lines stay in their own area. */
const OWN = 0.3;
/** One line: [gap, from, to, flow it leaves, flow it reaches, bend, weight]. */
export const LINE = 7;
/** Any beginning of the list is a whole network, thinner: who draws can stop where the device asks it to. */
export function lines(shape: Shape, count: number): Float32Array {
  const d = dice(20270101), out = new Float32Array(count * LINE), gaps = shape.layers - 1, each = shape.rows / FLOWS;
  const at = Array.from({ length: shape.layers }, (_, l) => Array.from({ length: FLOWS }, (_, f) => Array.from({ length: each }, (_, n) => rowAt(shape, l, f, n))));
  for (let k = 0; k < count; k++) {
    const gap = k % gaps, flow = Math.floor(k / gaps) % FLOWS;
    let to = flow;
    // A few stay in their area; the others reach any of the others, and so every neuron speaks with the whole next column.
    if (d() > OWN) to = (flow + 1 + Math.floor(d() * (FLOWS - 1))) % FLOWS;
    // Most are fine and far; a few are nearer.
    const near = d();
    out.set([gap, at[gap]![flow]![Math.floor(d() * each)]!, at[gap + 1]![to]![Math.floor(d() * each)]!, flow, to, 0.38 + d() * 0.24, near > 0.985 ? 4.5 : near > 0.9 ? 2 : 0.5], k * LINE);
  }
  return out;
}
/** One part of the way of a signal, from a layer to the next: [gap, from, to, flow, flow, bend, when it comes in]. Each goes from edge
 *  to edge inside its own area. As with the lines, any beginning of the list is the whole at a lower density. */
export function signals(shape: Shape, count: number): Float32Array {
  const d = dice(6), gaps = shape.layers - 1, each = shape.rows / FLOWS, out = new Float32Array(count * gaps * LINE);
  const { wakes, gathers, works, ends } = MOMENTS, last = ends - CROSSES - 0.1;
  for (let k = 0; k < count; k++) {
    const flow = k % FLOWS, u = d();
    // A few wake it; then the six come one after the other; then all at once.
    const at = u < 0.12 ? wakes + d() * (gathers - wakes) : u < 0.45 ? gathers + (flow / FLOWS) * (works - gathers) + d() * 0.22 : works - 0.2 + d() * (last - works + 0.2);
    let n = Math.floor(d() * each);
    for (let gap = 0; gap < gaps; gap++) {
      const next = Math.floor(d() * each);
      out.set([gap, rowAt(shape, gap, flow, n), rowAt(shape, gap + 1, flow, next), flow, flow, 0.44 + d() * 0.12, at + (gap / gaps) * CROSSES], (k * gaps + gap) * LINE);
      n = next;
    }
  }
  return out;
}
/** Every neuron: [layer, height]. */
export function neurons(shape: Shape): Float32Array {
  const each = shape.rows / FLOWS;
  return Float32Array.from(Array.from({ length: shape.layers }, (_, l) => Array.from({ length: FLOWS }, (_, f) => Array.from({ length: each }, (_, n) => [l, rowAt(shape, l, f, n)]))).flat(3));
}

/** The still: what is there without script, without WebGL, and until it is drawn. Every neuron has the same number of lines on each
 *  side, and a line has the colour of each end up to its middle. One path for each area, short enough to come with the page. */
export const STILL = { width: 1440, height: 480, half: 216, shape: { layers: 11, rows: 24 } } as const;
const REACHES = [0, 9];
const neuronsOf = (layer: number) => Array.from({ length: FLOWS }, (_, flow) => Array.from({ length: STILL.shape.rows / FLOWS }, (_, n) => ({ flow, y: Math.round(STILL.height / 2 + rowAt(STILL.shape, layer, flow, n) * STILL.half) }))).flat().sort((a, b) => a.y - b.y);
export function strands(): string[] {
  const { shape, width } = STILL, paths = Array.from({ length: FLOWS }, () => ''), w = width / (shape.layers - 1.5);
  const q = [w / 4, (w * 3) / 8, w / 2].map(Math.round), x = (layer: number) => Math.round(columnAt(shape, layer) * width);
  for (let gap = 0; gap < shape.layers - 1; gap++) {
    const from = neuronsOf(gap), to = neuronsOf(gap + 1);
    from.forEach((a, i) => REACHES.forEach((far, n) => {
      const b = to[(i + far + gap * n * 5) % shape.rows]!, h = b.y - a.y;
      paths[a.flow] += `M${x(gap)} ${a.y}c${q[0]} 0 ${q[1]} ${Math.round(h / 4)} ${q[2]} ${Math.round(h / 2)}`;
      paths[b.flow] += `M${x(gap + 1)} ${b.y}c-${q[0]} 0-${q[1]} ${Math.round(-h / 4)}-${q[2]} ${Math.round(-h / 2)}`;
    }));
  }
  return paths;
}
export const beads = (): string => Array.from({ length: STILL.shape.layers - 2 }, (_, i) => neuronsOf(i + 1).map(({ y }) => `M${Math.round(columnAt(STILL.shape, i + 1) * STILL.width)} ${y}h0`).join('')).join('');
