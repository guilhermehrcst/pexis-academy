// The block of a graph: functions typed as a student writes them, a plane that is dragged and brought closer.
import { compile, ExpressionError } from '../../../lib/notes/expression.ts';
import { describe, GRAPH, graphSvg } from '../../../lib/notes/graph.ts';
import { FIRST_GRAPH, isGraph, type Graph } from '../../../lib/notes/schema.ts';
import { h } from '../../study/app.ts';
import { setAttr, type MakeBlock } from './blocks.ts';
import { button } from './pop.ts';
import { linesOf } from '../ink/tools.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { intl, language } from '../../../i18n/core.ts';

const wrong = (e: string): string => { try { compile(e); return ''; } catch (x) { return x instanceof ExpressionError ? x.message : msg('graph.naoFoiPossivelLer'); } };

export const graphBlock: MakeBlock = (first, view, pos) => {
  let node = first;
  let now: Graph = node.attrs['graph'];
  const plane = h('div', { class: 'ed-plane', tabindex: '0', role: 'group', 'aria-label': msg('graph.planoSetasMovemMaisE') });
  const rows = h('div', { class: 'ed-exprs' });
  const read = h('output', { class: 'ed-read' });
  const draw = () => {
    const colors = { axis: 'var(--text-secondary)', grid: 'var(--border)', text: 'var(--text-secondary)', lines: linesOf(now).map((c) => `var(--pen-${c})`) };
    const svg = new DOMParser().parseFromString(graphSvg(now, colors, describe(now)), 'image/svg+xml').documentElement;
    plane.replaceChildren(document.importNode(svg, true));
  };
  let timer = 0;
  const keep = () => { clearTimeout(timer); timer = 0; if (JSON.stringify(now) !== JSON.stringify(node.attrs['graph'])) setAttr(view, pos, 'graph', now); };
  /** Drawn at once; it becomes a change of the page when the hand rests. */
  const set = (next: Partial<Graph>, wait = 350) => { const to = { ...now, ...next }; if (!isGraph(to)) return; now = to; draw(); clearTimeout(timer); timer = window.setTimeout(keep, wait); };
  const zoom = (by: number, cx = (now.x[0] + now.x[1]) / 2, cy = (now.y[0] + now.y[1]) / 2) => set({ x: [cx + (now.x[0] - cx) * by, cx + (now.x[1] - cx) * by], y: [cy + (now.y[0] - cy) * by, cy + (now.y[1] - cy) * by] });
  const move = (dx: number, dy: number) => { const [w, t] = [now.x[1] - now.x[0], now.y[1] - now.y[0]]; set({ x: [now.x[0] - dx * w, now.x[1] - dx * w], y: [now.y[0] + dy * t, now.y[1] + dy * t] }); };
  const fields = () => {
    rows.replaceChildren(...now.exprs.map((e, i) => {
      const input = h('input', { type: 'text', value: e, maxlength: '200', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder: `x^2, ${language === 'pt-BR' ? 'sen' : 'sin'} x, 1/x`, 'aria-label': msg('graph.funcao', { n: i + 1 }) });
      const why = h('span', { class: 'ed-wrong', role: 'status' }, e ? wrong(e) : '');
      input.addEventListener('input', () => { why.textContent = input.value.trim() ? wrong(input.value) : ''; set({ exprs: now.exprs.map((x, j) => (j === i ? input.value : x)) }, 600); });
      input.addEventListener('keydown', (k) => { if (k.key === 'Enter') { k.preventDefault(); keep(); view.focus(); } });
      return h('div', { class: 'ed-expr' }, h('label', {}, h('i', { class: 'ink-swatch', style: `--c:var(--pen-${linesOf(now)[i]})` }), 'y =', input), now.exprs.length > 1 ? button(msg('graph.tirarAFuncao', { n: i + 1 }), 'close', () => { set({ exprs: now.exprs.filter((_, j) => j !== i) }); fields(); keep(); }) : null, why);
    }));
    add.hidden = now.exprs.length >= 6;
  };
  const add = h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => { set({ exprs: [...now.exprs, ''] }); fields(); rows.querySelector<HTMLInputElement>('.ed-expr:last-child input')?.focus(); } }, msg('graph.outraFuncao'));
  const tools = h('div', { class: 'nt-row' }, add, button(msg('graph.afastar'), 'minus', () => zoom(1.5)), button(msg('graph.aproximar'), 'plus', () => zoom(1 / 1.5)), button(msg('graph.voltarAoCentro'), 'full', () => set({ x: [...FIRST_GRAPH.x], y: [...FIRST_GRAPH.y] })), read);
  const dom = h('div', { class: 'ed-graph' }, plane, rows, tools);

  const where = (e: { clientX: number; clientY: number }): [number, number] => { const r = plane.getBoundingClientRect(); return [now.x[0] + ((e.clientX - r.left) / r.width) * (now.x[1] - now.x[0]), now.y[1] - ((e.clientY - r.top) / r.height) * (now.y[1] - now.y[0])]; };
  const spoken = (n: number) => intl.number(n, { maximumFractionDigits: 2 });
  let last: [number, number] | null = null;
  plane.addEventListener('pointerdown', (e) => { if (e.button) return; last = [e.clientX, e.clientY]; if (e.pointerType !== 'touch') plane.setPointerCapture(e.pointerId); });
  plane.addEventListener('pointermove', (e) => {
    const [x, y] = where(e);
    read.textContent = `x ${spoken(x)}, y ${spoken(y)}`;
    if (!last) return;
    const r = plane.getBoundingClientRect();
    move((e.clientX - last[0]) / r.width, (e.clientY - last[1]) / r.height);
    last = [e.clientX, e.clientY];
  });
  for (const end of ['pointerup', 'pointercancel'] as const) plane.addEventListener(end, () => { last = null; });
  plane.addEventListener('pointerleave', () => { read.textContent = ''; });
  // The wheel belongs to the page; with Ctrl, as when a trackpad is pinched, to the plane.
  plane.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.003), ...where(e)); } }, { passive: false });
  plane.addEventListener('keydown', (e) => {
    const d = ({ ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] } as Record<string, [number, number]>)[e.key];
    if (d) { e.preventDefault(); move(...d); } else if (e.key === '+' || e.key === '=') zoom(1 / 1.25); else if (e.key === '-') zoom(1.25);
  });
  plane.style.aspectRatio = `${GRAPH.width} / ${GRAPH.height}`;
  draw();
  fields();
  return {
    dom,
    update(next) {
      if (next.type !== node.type) return false;
      node = next;
      if (!timer && JSON.stringify(now) !== JSON.stringify(node.attrs['graph'])) { now = node.attrs['graph']; draw(); if (!rows.contains(document.activeElement)) fields(); }
      return true;
    },
    stopEvent: () => true, ignoreMutation: () => true,
    destroy: () => clearTimeout(timer),
  };
};
