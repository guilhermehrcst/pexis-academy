// The algorithms, drawn. Each picture is a step of a run that already happened (src/lib/code/algorithms.ts); things keep who they are
// from one step to the next, so what changes place is seen to move. Nothing moves unless a step is asked for.
import { ALGORITHMS, binary, bubble, linear, RUN, selection, type AlgorithmId, type Step } from '../../lib/code/algorithms.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { msg as say } from '../../i18n/words/tasks.ts';
import { h } from '../study/app.ts';
import { icon, s } from '../notes/dom.ts';
import { reduced } from '../notes/motion.ts';

const [W, H] = [640, 240];
const WITH_DATA: readonly AlgorithmId[] = ['linear', 'binary', 'bubble', 'selection'];
export function visual(): { el: HTMLElement; stop(): void; show(id: AlgorithmId): void } {
  let which: AlgorithmId = 'linear';
  let steps: Step[] = RUN[which]();
  let at = 0;
  let timer = 0;
  let pace = 1;
  const parts = new Map<string, SVGGElement>();
  const lines = s('g', {});
  const range = s('path', { class: 'cl-range' });
  const board = s('g', {});
  const box = s('svg', { class: 'cl-visual-board', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-labelledby': 'cl-step' }, range, lines, board);
  const told = h('p', { class: 'cl-step', id: 'cl-step', role: 'status' });
  const where = h('span', { class: 'nt-muted nt-small' });
  const bar = h('input', { type: 'range', min: '0', step: '1', 'aria-label': msg('visual.next'), oninput: () => { pause(); at = Number(bar.value); draw(); } });
  const play = h('button', { type: 'button', class: 'nt-btn nt-solid nt-square', onclick: () => (timer ? pause() : go()) });
  const dress = (): void => { play.replaceChildren(icon(timer ? 'pause' : 'play')); const label = timer ? msg('visual.pause') : msg('visual.play'); play.setAttribute('aria-label', label); play.title = label; };
  function pause(): void { clearTimeout(timer); timer = 0; dress(); }
  function go(): void {
    if (at >= steps.length - 1) at = 0;
    const next = (): void => { timer = window.setTimeout(() => { if (!el.isConnected || el.closest('[hidden]') || document.hidden) { pause(); return; } at++; draw(); if (at < steps.length - 1) next(); else pause(); }, 1100 / pace); };
    draw();
    next();
    dress();
  }
  function draw(): void {
    const step = steps[at]!;
    const seen = new Set<string>();
    const place = (id: string, text: string, x: number, y: number, role: string, round: boolean, wide = 52): void => {
      seen.add(id);
      let g = parts.get(id);
      if (!g) {
        g = s('g', { class: 'cl-cell' }, round ? s('circle', { r: 24 }) : s('rect', { x: -wide / 2, y: -26, width: wide, height: 52, rx: 9 }), s('text', { 'text-anchor': 'middle', y: 6 }));
        parts.set(id, g);
        board.append(g);
        g.style.transition = 'none';
        g.style.transform = `translate(${x}px, ${y}px)`;
        if (!reduced()) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
        void g.getBoundingClientRect();
        g.style.transition = '';
      }
      g.lastElementChild!.textContent = text;
      g.dataset['role'] = role;
      g.style.transform = `translate(${x}px, ${y}px)`;
    };
    lines.replaceChildren();
    range.setAttribute('d', '');
    if (step.cells) {
      const n = step.cells.length;
      const gap = Math.min(66, (W - 40) / Math.max(n, 1));
      const [x0, y] = [W / 2 - ((n - 1) * gap) / 2, H / 2];
      const up = which === 'stack';
      step.cells.forEach((c, i) => (up ? place(`c${c.id}`, c.text, W / 2, H - 36 - i * 54, c.role, false, 120) : place(`c${c.id}`, c.text, x0 + i * gap, y, c.role, false, gap - 10)));
      if (step.range) range.setAttribute('d', `M${x0 + step.range[0] * gap - gap / 2 + 5} ${y + 34}v10H${x0 + step.range[1] * gap + gap / 2 - 5}v-10`);
    }
    if (step.dots) {
      const spot = (d: { x: number; y: number }): [number, number] => (which === 'recursion' ? [56 + d.x * 66, 30 + d.y * 60] : which === 'tree' ? [W / 2 + d.x * 280, 40 + d.y * 74] : which === 'list' ? [90 + d.x * 140, H / 2] : [110 + d.x * 140, 40 + d.y * 78]);
      const by = new Map(step.dots.map((d) => [d.id, spot(d)]));
      for (const l of step.lines ?? []) { const [a, b] = [by.get(l.from), by.get(l.to)]; if (!a || !b) continue; const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; const [ex, ey] = [b[0] - ux * 29, b[1] - uy * 29]; lines.append(s('path', { class: 'cl-way', 'data-role': l.role, d: `M${a[0] + ux * 24} ${a[1] + uy * 24}L${ex} ${ey}${which === 'list' ? `M${ex - ux * 9 - uy * 6} ${ey - uy * 9 + ux * 6}L${ex} ${ey}L${ex - ux * 9 + uy * 6} ${ey - uy * 9 - ux * 6}` : ''}` })); }
      for (const d of step.dots) { const [x, y] = by.get(d.id)!; place(`d${d.id}`, d.text, x, y, d.role, true); }
    }
    for (const [id, g] of parts) if (!seen.has(id)) { g.remove(); parts.delete(id); }
    told.textContent = say(`step.${step.say}` as Parameters<typeof say>[0], step.values);
    where.textContent = msg('visual.step', { at: at + 1, count: steps.length });
    bar.max = String(steps.length - 1);
    bar.value = String(at);
  }
  function load(next: Step[]): void { pause(); steps = next; at = 0; for (const g of parts.values()) g.remove(); parts.clear(); data.hidden = !WITH_DATA.includes(which); target.closest('label')!.hidden = which !== 'linear' && which !== 'binary'; draw(); }
  const values = h('input', { type: 'text', inputmode: 'numeric', value: '7, 3, 9, 1, 5, 8, 2' });
  const target = h('input', { type: 'number', value: '5', min: '-99', max: '999' });
  const wrong = h('p', { class: 'nt-danger nt-small', role: 'alert' });
  const data = h('form', { class: 'cl-visual-data', onsubmit: (e: Event) => {
    e.preventDefault();
    const list = values.value.split(/[\s,;，、؛،]+/).filter(Boolean).map(Number);
    const fine = list.length >= 2 && list.length <= 9 && [...list, Number(target.value)].every((n) => Number.isInteger(n) && n >= -99 && n <= 999);
    wrong.textContent = fine ? '' : msg('visual.badData');
    if (fine) load(which === 'linear' ? linear(list, Number(target.value)) : which === 'binary' ? binary(list, Number(target.value)) : which === 'bubble' ? bubble(list) : selection(list));
  } }, h('label', {}, msg('visual.data'), values), h('label', {}, msg('visual.target'), target), h('button', { type: 'submit', class: 'nt-btn' }, msg('visual.use')), wrong);
  const choose = h('select', { 'aria-label': msg('visual.choose'), onchange: () => { which = choose.value as AlgorithmId; wrong.textContent = ''; load(RUN[which]()); } }, ...ALGORITHMS.map((a) => h('option', { value: a }, msg(`visual.${a}`))));
  const speed = h('select', { 'aria-label': msg('visual.speed'), onchange: () => { pace = Number(speed.value); } }, ...[0.5, 1, 2, 4].map((v) => h('option', { value: String(v), selected: v === 1 }, `${intl.number(v)}×`)));
  const square = (label: string, name: Parameters<typeof icon>[0], run: () => void) => h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square', 'aria-label': label, title: label, onclick: run }, icon(name));
  const el = h('div', { class: 'cl-visual' },
    choose, box, told,
    h('div', { class: 'nt-row cl-visual-keys' }, square(msg('visual.restart'), 'undo', () => { pause(); at = 0; draw(); }), square(msg('visual.back'), 'back', () => { pause(); at = Math.max(0, at - 1); draw(); }), play, square(msg('visual.next'), 'next', () => { pause(); at = Math.min(steps.length - 1, at + 1); draw(); }), speed, where), bar, data, h('p', { class: 'nt-muted nt-small' }, msg('visual.about')));
  dress();
  load(steps);
  return { el, stop: pause, show(id) { if (id === which) return; choose.value = id; which = id; wrong.textContent = ''; load(RUN[id]()); } };
}
