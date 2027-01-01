// The geometry of handwriting: from what the hand did to what is seen, touched, cut and moved. Pure.
import { newId } from '../model.ts';
import { STRIDE, type Box, type Stroke } from './types.ts';
import { msg } from '../../../i18n/words/editor.ts';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export type Point = readonly [number, number];

/** The width of the line at a point: a pen answers to pressure, a pencil also to how far it leans. */
export function widthAt(s: Pick<Stroke, 'tool' | 'width'>, pressure: number, tiltX: number, tiltY: number): number {
  if (s.tool === 'pen') return s.width * (0.35 + 1.3 * pressure);
  if (s.tool === 'pencil') return s.width * (0.6 + 0.8 * pressure) * (1 + 4 * clamp((Math.hypot(tiltX, tiltY) - 35) / 40, 0, 1));
  return s.width;
}

/** x, y and width along the line that is seen: a curve through the middles of what the hand gave, so a slow
 *  screen or a trembling hand leaves no corners. Shapes keep their corners. */
export function samples(s: Pick<Stroke, 'tool' | 'width' | 'points'>, from = 0): number[] {
  const p = s.points;
  const n = p.length / STRIDE;
  const at = (i: number) => i * STRIDE;
  const w = (i: number) => widthAt(s, p[at(i) + 2]!, p[at(i) + 3]!, p[at(i) + 4]!);
  const out: number[] = [];
  if (s.tool === 'shape' || n < 3) { for (let i = 0; i < n; i++) out.push(p[at(i)]!, p[at(i) + 1]!, w(i)); return out; }
  const mid = (i: number): [number, number, number] => [(p[at(i)]! + p[at(i + 1)]!) / 2, (p[at(i) + 1]! + p[at(i + 1) + 1]!) / 2, (w(i) + w(i + 1)) / 2];
  let last: [number, number, number] = from > 0 ? mid(from - 1) : [p[0]!, p[1]!, w(0)];
  out.push(...last);
  for (let i = Math.max(1, from); i < n - 1; i++) {
    const [cx, cy] = [p[at(i)]!, p[at(i) + 1]!];
    const next = mid(i);
    const length = Math.hypot(cx - last[0], cy - last[1]) + Math.hypot(next[0] - cx, next[1] - cy);
    const steps = clamp(Math.ceil(length / 2.5), 1, 24);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      out.push(a * last[0] + b * cx + c * next[0], a * last[1] + b * cy + c * next[1], last[2] + (next[2] - last[2]) * t);
    }
    last = next;
  }
  out.push(p[at(n - 1)]!, p[at(n - 1) + 1]!, w(n - 1));
  return out;
}
/** One width from end to end: drawn as a line and not as an outline. */
export function steady(s: Stroke): boolean {
  if (s.tool !== 'pen' && s.tool !== 'pencil') return true;
  const p = s.points;
  for (let i = STRIDE; i < p.length; i += STRIDE) if (p[i + 2] !== p[2] || (s.tool === 'pencil' && (p[i + 3] !== p[3] || p[i + 4] !== p[4]))) return false;
  return true;
}

const boxes = new WeakMap<Stroke, Box>();
/** left, top, right, bottom, with the width of the line. */
export function bounds(s: Stroke): Box {
  const known = boxes.get(s);
  if (known) return known;
  let [l, t, r, b, w] = [Infinity, Infinity, -Infinity, -Infinity, 0];
  const p = s.points;
  for (let i = 0; i < p.length; i += STRIDE) {
    l = Math.min(l, p[i]!); r = Math.max(r, p[i]!); t = Math.min(t, p[i + 1]!); b = Math.max(b, p[i + 1]!);
    w = Math.max(w, widthAt(s, p[i + 2]!, p[i + 3]!, p[i + 4]!));
  }
  // A label stands on its base line: its letters are above, their tails below.
  const box: Box = s.tool === 'text' ? [l - w * 0.1, t - w, r + w * 0.1, b + w * 0.3] : [l - w / 2, t - w / 2, r + w / 2, b + w / 2];
  boxes.set(s, box);
  return box;
}
export const union = (list: Iterable<Box>): Box | null => { let out: Box | null = null; for (const b of list) out = out ? [Math.min(out[0], b[0]), Math.min(out[1], b[1]), Math.max(out[2], b[2]), Math.max(out[3], b[3])] : b; return out; };
export const meets = (a: Box, b: Box): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
export const grown = (b: Box, by: number): Box => [b[0] - by, b[1] - by, b[2] + by, b[3] + by];

/** From a point to a segment. */
export function distance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const l = dx * dx + dy * dy;
  const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function between(a: Point, b: Point, c: Point, d: Point): number {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  return Math.min(distance(...a, ...c, ...d), distance(...b, ...c, ...d), distance(...c, ...a, ...b), distance(...d, ...a, ...b));
}
/** Does something of radius r, going from a to b, touch the line? */
export function touches(s: Stroke, a: Point, b: Point, r: number): boolean {
  const way: Box = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r];
  if (!meets(bounds(s), way)) return false;
  if (s.tool === 'text') return true;
  const p = s.points;
  const w = (i: number) => widthAt(s, p[i + 2]!, p[i + 3]!, p[i + 4]!) / 2;
  if (p.length === STRIDE) return distance(p[0]!, p[1]!, ...a, ...b) <= r + w(0);
  for (let i = STRIDE; i < p.length; i += STRIDE) if (between([p[i - STRIDE]!, p[i - STRIDE + 1]!], [p[i]!, p[i + 1]!], a, b) <= r + Math.max(w(i - STRIDE), w(i))) return true;
  return false;
}

/** What is left of a line after an eraser of radius r went from a to b: null when it was not touched. */
export function cut(s: Stroke, a: Point, b: Point, r: number): Stroke[] | null {
  if (!touches(s, a, b, r)) return null;
  if (s.tool === 'text') return [];
  const p = s.points;
  const gone = (q: ArrayLike<number>, i = 0) => distance(q[i]!, q[i + 1]!, ...a, ...b) <= r + widthAt(s, q[i + 2]!, q[i + 3]!, q[i + 4]!) / 2;
  const parts: number[][] = [];
  let part: number[] = [];
  let lost = false;
  const end = () => { if (part.length > STRIDE || (part.length && p.length === STRIDE)) parts.push(part); part = []; };
  for (let i = 0; i < p.length; i += STRIDE) {
    if (i) {
      // Between two points of the hand there may be a long way: the eraser cuts in the middle of it.
      const length = Math.hypot(p[i]! - p[i - STRIDE]!, p[i + 1]! - p[i - STRIDE + 1]!);
      const steps = Math.min(4000, Math.ceil(length / Math.max(0.75, r / 4)));
      let was = gone(p, i - STRIDE);
      for (let k = 1; k < steps; k++) {
        const q = Array.from({ length: STRIDE }, (_, c) => p[i - STRIDE + c]! + ((p[i + c]! - p[i - STRIDE + c]!) * k) / steps);
        const now = gone(q);
        if (now !== was) { lost = true; if (now) { part.push(...q); end(); } else part = [...q]; was = now; }
      }
      if (gone(p, i) && !was) end();
    }
    if (gone(p, i)) lost = true; else part.push(...p.subarray(i, i + STRIDE));
  }
  end();
  if (!lost) return null;
  return parts.map((points) => ({ ...s, id: newId(), points: new Float32Array(points) }));
}

/** Is it inside what was circled? Most of it has to be. */
export function circled(s: Stroke, ring: readonly Point[]): boolean {
  if (ring.length < 3) return false;
  const p = s.points;
  const probe: Point[] = [];
  if (s.tool === 'text') { const [l, t, r, b] = bounds(s); for (const x of [l, (l + r) / 2, r]) probe.push([x, (t + b) / 2]); }
  else { const q = samples(s); for (let i = 0; i < q.length; i += 3) probe.push([q[i]!, q[i + 1]!]); if (p.length === 2 * STRIDE) probe.push([(p[0]! + p[STRIDE]!) / 2, (p[1]! + p[STRIDE + 1]!) / 2]); }
  return probe.filter((q) => inside(ring, q)).length >= probe.length * 0.6;
}
function inside(ring: readonly Point[], [x, y]: Point): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i]!, ring[j]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** Turned, resized and moved: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = readonly [number, number, number, number, number, number];
export function around(center: Point, scale: number, angle: number, dx = 0, dy = 0): Matrix {
  const [cos, sin] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
  return [cos, sin, -sin, cos, center[0] + dx - cos * center[0] + sin * center[1], center[1] + dy - sin * center[0] - cos * center[1]];
}
export function moved(s: Stroke, [a, b, c, d, e, f]: Matrix): Stroke {
  const points = s.points.slice();
  for (let i = 0; i < points.length; i += STRIDE) { const [x, y] = [points[i]!, points[i + 1]!]; points[i] = a * x + c * y + e; points[i + 1] = b * x + d * y + f; }
  return { ...s, points, width: clamp(s.width * Math.hypot(a, b), 0.1, 400) };
}

/* ---- Shapes: lines like any other, made with a ruler. */
export const SHAPES = { line: msg('geometry.linhaReta'), arrow: msg('geometry.setaOuVetor'), rect: msg('geometry.retangulo'), ellipse: msg('geometry.elipse'), triangle: msg('geometry.triangulo'), axes: msg('geometry.eixosCartesianos') } as const;
export type Shape = keyof typeof SHAPES;
/** The end of a line, straightened when it is nearly so; `exact`, always to a multiple of 15 degrees. */
export function straight(a: Point, b: Point, exact = false): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const angle = Math.atan2(dy, dx);
  const step = exact ? Math.PI / 12 : Math.PI / 4;
  const near = Math.round(angle / step) * step;
  if (!exact && Math.abs(angle - near) > Math.PI / 60) return b;
  const length = dx * Math.cos(near) + dy * Math.sin(near);
  return [a[0] + length * Math.cos(near), a[1] + length * Math.sin(near)];
}
/** The lines of a shape drawn from a to b. `exact`: a square, a circle, a line at a round angle. */
export function shape(kind: Shape, a: Point, b: Point, exact = false): Point[][] {
  if (kind === 'line') return [[a, straight(a, b, exact)]];
  if (kind === 'arrow') return [arrow(a, straight(a, b, exact))];
  let [w, h] = [b[0] - a[0], b[1] - a[1]];
  if (exact) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
  const [x, y] = a;
  if (kind === 'rect') return [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]];
  if (kind === 'triangle') return [[[x, y + h], [x + w / 2, y], [x + w, y + h], [x, y + h]]];
  if (kind === 'ellipse') return [Array.from({ length: 73 }, (_, i): Point => { const t = (i % 72) * (Math.PI / 36); return [x + w / 2 + (Math.cos(t) * w) / 2, y + h / 2 + (Math.sin(t) * h) / 2]; })];
  const [l, t, r, d] = [Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h)];
  const [cx, cy] = [(l + r) / 2, (t + d) / 2];
  const tick = Math.max(12, Math.round((r - l) / 10 / 4) * 4);
  const out: Point[][] = [arrow([l, cy], [r, cy]), arrow([cx, d], [cx, t])];
  for (let i = tick; i < (r - l) / 2 - 10; i += tick) for (const s of [-1, 1]) out.push([[cx + s * i, cy - 4], [cx + s * i, cy + 4]]);
  for (let i = tick; i < (d - t) / 2 - 10; i += tick) for (const s of [-1, 1]) out.push([[cx - 4, cy + s * i], [cx + 4, cy + s * i]]);
  return out;
}
function arrow(a: Point, b: Point): Point[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const head = Math.min(16, length / 2);
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const wing = (turn: number): Point => [b[0] - head * Math.cos(angle + turn), b[1] - head * Math.sin(angle + turn)];
  return [a, b, wing(0.45), b, wing(-0.45)];
}
export const flat = (line: readonly Point[]): Float32Array => new Float32Array(line.flatMap(([x, y], i) => [x, y, 0.5, 0, 0, i]));

/** A ruler lying on the page: its middle, its angle, its size. A line that starts at its edge follows it. */
export interface Ruler { x: number; y: number; angle: number }
export const RULER = { length: 560, width: 72 } as const;
/** The edge a point is at, as a function that brings any point to it; null when it is at neither. */
export function edge(ruler: Ruler, [x, y]: Point, reach: number): ((p: Point) => Point) | null {
  const [cos, sin] = [Math.cos(ruler.angle), Math.sin(ruler.angle)];
  const along = (p: Point) => (p[0] - ruler.x) * cos + (p[1] - ruler.y) * sin;
  const across = (p: Point) => -(p[0] - ruler.x) * sin + (p[1] - ruler.y) * cos;
  const v = across([x, y]);
  if (Math.abs(along([x, y])) > RULER.length / 2 + reach) return null;
  const s = Math.sign(v) || 1;
  if (Math.abs(Math.abs(v) - RULER.width / 2) > reach) return null;
  return (p) => { const u = clamp(along(p), -RULER.length / 2, RULER.length / 2); const e = (s * RULER.width) / 2; return [ruler.x + u * cos - e * sin, ruler.y + u * sin + e * cos]; };
}

/* ---- As a drawing that any program opens. */
const n2 = (n: number) => String(Math.round(n * 100) / 100);
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const markerFirst = (list: readonly Stroke[]): Stroke[] => [...list.filter((s) => s.tool === 'marker'), ...list.filter((s) => s.tool !== 'marker')];
export function strokeSvg(s: Stroke, color: string): string {
  const paint = `stroke="${color}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  if (s.tool === 'text') { const [ax, ay, bx, by] = [s.points[0]!, s.points[1]!, s.points[STRIDE]!, s.points[STRIDE + 1]!]; return `<text x="${n2(ax)}" y="${n2(ay)}" font-size="${n2(s.width)}" font-family="Google Sans Flex, Helvetica, Arial, sans-serif" fill="${color}" opacity="${n2(s.opacity)}" transform="rotate(${n2((Math.atan2(by - ay, bx - ax) * 180) / Math.PI)} ${n2(ax)} ${n2(ay)})">${esc(s.text ?? '')}</text>`; }
  const q = samples(s);
  if (q.length === 3) return `<circle cx="${n2(q[0]!)}" cy="${n2(q[1]!)}" r="${n2(q[2]! / 2)}" fill="${color}" opacity="${n2(s.opacity)}"/>`;
  if (steady(s)) { let d = ''; for (let i = 0; i < q.length; i += 3) d += `${i ? 'L' : 'M'}${n2(q[i]!)} ${n2(q[i + 1]!)}`; return `<path d="${d}" stroke-width="${n2(q[2]!)}" opacity="${n2(s.opacity)}" ${paint}/>`; }
  // The width changes along the line: stretches of one width, each beginning where the last ended.
  let out = '';
  let d = '';
  let width = -1;
  for (let i = 3; i < q.length; i += 3) {
    const w = Math.round(((q[i + 2]! + q[i - 1]!) / 2) * 5) / 5 || 0.2;
    if (w !== width) { if (d) out += `<path d="${d}" stroke-width="${n2(width)}"/>`; d = `M${n2(q[i - 3]!)} ${n2(q[i - 2]!)}`; width = w; }
    d += `L${n2(q[i]!)} ${n2(q[i + 1]!)}`;
  }
  return `<g opacity="${n2(s.opacity)}" ${paint}>${out}<path d="${d}" stroke-width="${n2(width)}"/></g>`;
}
/** The colour a name has for a tool: a highlighter has paler ones. */
export type Colors = (name: string, tool?: Stroke['tool']) => string;
/** The strokes of a surface as SVG; `box` is what it shows. */
export function toSvg(list: readonly Stroke[], box: Box, color: Colors, under = ''): string {
  const [l, t, r, b] = box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n2(l)} ${n2(t)} ${n2(r - l)} ${n2(b - t)}" width="${n2(r - l)}" height="${n2(b - t)}">${under}${markerFirst(list).map((s) => strokeSvg(s, color(s.color, s.tool))).join('')}</svg>`;
}
