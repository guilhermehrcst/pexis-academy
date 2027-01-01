// A graph of functions as SVG. Pure, so that the page, the file exported from it and the tests draw the same one.
import { compile } from './expression.ts';
import type { Graph } from './schema.ts';
import { msg } from '../../i18n/words/editor.ts';
import { intl } from '../../i18n/core.ts';

export const GRAPH = { width: 640, height: 400 } as const;
export interface GraphColors { axis: string; grid: string; text: string; lines: readonly string[] }
/** 1, 2 or 5 of some power of ten: about `count` of them fit in the span. */
export function step(span: number, count: number): number {
  const rough = span / count;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const m = rough / ten;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * ten;
}
const label = (n: number, by: number): string => { const v = Math.abs(n) < by / 1e6 ? 0 : n; return Math.abs(v) >= 1e5 || by < 1e-4 ? v.toExponential(1).replace('.', intl.decimal) : intl.number(v, { maximumFractionDigits: Math.max(0, -Math.floor(Math.log10(by) + 1e-9)), useGrouping: false }).replace('-', '−'); };
const nice = (n: number): string => String(Math.round(n * 100) / 100);

/** Follows the steepest half down to nothing: a curve closes, a jump stays as tall as it was. */
function jumps(f: (x: number) => number, a: number, b: number): boolean {
  let [fa, fb] = [f(a), f(b)];
  const first = Math.abs(fb - fa);
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (!Number.isFinite(fm)) return true;
    if (Math.abs(fm - fa) > Math.abs(fb - fm)) [b, fb] = [m, fm]; else [a, fa] = [m, fm];
  }
  return Math.abs(fb - fa) > first / 2;
}
/** The curve, broken where the function is not defined and where it jumps: 1/x has no line down its middle. */
export function curve(f: (x: number) => number, { x: [x0, x1], y: [y0, y1] }: Pick<Graph, 'x' | 'y'>): string {
  const { width: w, height: h } = GRAPH;
  const [tall, N] = [y1 - y0, w];
  const at = (i: number) => x0 + ((x1 - x0) * i) / N;
  const far = 40 * tall;
  let out = '';
  let last: [number, number] | null = null;
  for (let i = 0; i <= N; i++) {
    const v = f(at(i));
    if (!Number.isFinite(v)) { last = null; continue; }
    if (last && Math.abs(v - last[1]) > tall / 4 && jumps(f, at(i - 1), at(i))) last = null;
    const y = Math.max(y0 - far, Math.min(y1 + far, v));
    out += `${last ? 'L' : 'M'}${nice((i / N) * w)} ${nice(h - ((y - y0) / tall) * h)}`;
    last = [i, v];
  }
  return out;
}
export function graphSvg(graph: Graph, colors: GraphColors, title: string): string {
  const { width: w, height: h } = GRAPH;
  const { x: [x0, x1], y: [y0, y1] } = graph;
  const px = (x: number) => ((x - x0) / (x1 - x0)) * w;
  const py = (y: number) => h - ((y - y0) / (y1 - y0)) * h;
  const [sx, sy] = [step(x1 - x0, 10), step(y1 - y0, 7)];
  const grid: string[] = [];
  const names: string[] = [];
  const zeroY = Math.max(0, Math.min(h, py(0)));
  const zeroX = Math.max(0, Math.min(w, px(0)));
  for (let i = Math.ceil(x0 / sx); i <= x1 / sx; i++) { const x = nice(px(i * sx)); grid.push(`M${x} 0V${h}`); if (i && Number(x) > 14 && Number(x) < w - 14) names.push(`<text x="${x}" y="${nice(zeroY > h - 20 ? zeroY - 6 : zeroY + 16)}" text-anchor="middle">${label(i * sx, sx)}</text>`); }
  for (let i = Math.ceil(y0 / sy); i <= y1 / sy; i++) { const y = nice(py(i * sy)); grid.push(`M0 ${y}H${w}`); if (i && Number(y) > 10 && Number(y) < h - 10) names.push(`<text x="${nice(zeroX < 40 ? zeroX + 6 : zeroX - 6)}" y="${nice(Number(y) + 4)}" text-anchor="${zeroX < 40 ? 'start' : 'end'}">${label(i * sy, sy)}</text>`); }
  const lines = graph.exprs.map((e, i) => { try { const d = curve(compile(e), graph); return d ? `<path d="${d}" fill="none" stroke="${colors.lines[i % colors.lines.length]}" stroke-width="2.5" stroke-linejoin="round"/>` : ''; } catch { return ''; } });
  const axes = `${y0 <= 0 && y1 >= 0 ? `M0 ${nice(py(0))}H${w}` : ''}${x0 <= 0 && x1 >= 0 ? `M${nice(px(0))} 0V${h}` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${title.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</title><path d="${grid.join('')}" stroke="${colors.grid}" fill="none"/><path d="${axes}" stroke="${colors.axis}" stroke-width="1.5" fill="none"/>${lines.join('')}<g fill="${colors.text}" font-size="12" font-family="Google Sans Flex Variable, system-ui, sans-serif">${names.join('')}</g></svg>`;
}
export const describe = (graph: Graph): string => msg('graph.describe', { functions: graph.exprs.filter((e) => e.trim()).map((e) => `y = ${e}`).join(', ') || msg('graph.none'), from: label(graph.x[0], 0.01), to: label(graph.x[1], 0.01) });
