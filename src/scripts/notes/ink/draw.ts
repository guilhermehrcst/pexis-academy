// Strokes on a canvas. The same drawing serves the screen and the PNG.
import { bounds, markerFirst, meets, samples, steady, type Colors } from '../../../lib/notes/ink/geometry.ts';
import { STRIDE, type Box, type Stroke } from '../../../lib/notes/ink/types.ts';

/** The outline of a line whose width changes: circles joined by quadrilaterals, all turning the same way, so where
 *  they overlap the colour is laid once and a transparent stroke does not darken itself. */
export function outline(path: Path2D, q: readonly number[], from = 0): void {
  const dot = (i: number) => { const r = q[i + 2]! / 2; path.moveTo(q[i]! + r, q[i + 1]!); path.arc(q[i]!, q[i + 1]!, r, 0, Math.PI * 2); path.closePath(); };
  if (!from) dot(0);
  for (let i = Math.max(3, from); i < q.length; i += 3) {
    const [ax, ay, aw, bx, by, bw] = [q[i - 3]!, q[i - 2]!, q[i - 1]! / 2, q[i]!, q[i + 1]!, q[i + 2]! / 2];
    const l = Math.hypot(bx - ax, by - ay);
    if (l > 0.01) {
      const [nx, ny] = [-(by - ay) / l, (bx - ax) / l];
      path.moveTo(ax - nx * aw, ay - ny * aw);
      path.lineTo(bx - nx * bw, by - ny * bw);
      path.lineTo(bx + nx * bw, by + ny * bw);
      path.lineTo(ax + nx * aw, ay + ny * aw);
      path.closePath();
    }
    dot(i);
  }
}
interface Shape { path: Path2D; line: number }
const shapes = new WeakMap<Stroke, Shape>();
function shapeOf(s: Stroke): Shape {
  let known = shapes.get(s);
  if (known) return known;
  const q = samples(s);
  const path = new Path2D();
  const line = steady(s) && q.length > 3 ? q[2]! : 0;
  if (line) for (let i = 0; i < q.length; i += 3) { if (i) path.lineTo(q[i]!, q[i + 1]!); else path.moveTo(q[i]!, q[i + 1]!); } else outline(path, q);
  known = { path, line };
  shapes.set(s, known);
  return known;
}

/** Graphite does not cover the paper. */
const grains = new Map<string, HTMLCanvasElement>();
export function paint(ctx: CanvasRenderingContext2D, s: Pick<Stroke, 'tool'>, color: string): string | CanvasPattern {
  if (s.tool !== 'pencil') return color;
  let tile = grains.get(color);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = 64;
    const c = tile.getContext('2d')!;
    let seed = 7;
    c.fillStyle = color;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { seed = (seed * 16807) % 2147483647; c.globalAlpha = 0.5 + 0.5 * (seed / 2147483647); c.fillRect(x, y, 1, 1); }
    grains.set(color, tile);
  }
  const pattern = ctx.createPattern(tile, 'repeat')!;
  pattern.setTransform(new DOMMatrix([0.6, 0, 0, 0.6, 0, 0]));
  return pattern;
}
export const FONT = '"Google Sans Flex Variable", "Google Sans Flex", Helvetica, Arial, sans-serif';
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, color: string): void {
  ctx.globalAlpha = s.opacity;
  if (s.tool === 'text') {
    const p = s.points;
    ctx.save();
    ctx.translate(p[0]!, p[1]!);
    ctx.rotate(Math.atan2(p[STRIDE + 1]! - p[1]!, p[STRIDE]! - p[0]!));
    ctx.font = `${s.width}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(s.text ?? '', 0, 0);
    ctx.restore();
  } else {
    const { path, line } = shapeOf(s);
    if (line) { ctx.lineWidth = line; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = paint(ctx, s, color); ctx.stroke(path); } else { ctx.fillStyle = paint(ctx, s, color); ctx.fill(path); }
  }
  ctx.globalAlpha = 1;
}
/** Those a region shows, highlighters under the ink. */
export function drawAll(ctx: CanvasRenderingContext2D, list: readonly Stroke[], region: Box, color: Colors, hidden?: ReadonlySet<string>): void {
  for (const s of markerFirst(list.filter((x) => !hidden?.has(x.id) && meets(bounds(x), region)))) drawStroke(ctx, s, color(s.color, s.tool));
}
let measure: CanvasRenderingContext2D | null = null;
export function textWidth(text: string, size: number): number { measure ??= document.createElement('canvas').getContext('2d')!; measure.font = `${size}px ${FONT}`; return measure.measureText(text).width; }
