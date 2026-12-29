// The laboratory: one manipulable model per lesson. The numbers come from src/lib/notes/sim.ts; here they are
// drawn, held and moved. Every handle works by touch, mouse, pen and arrow keys, snaps to values that can be
// read aloud, and reaches them on a spring, so what is on screen is never far from what is said.
import { SPRINGS } from '../../lib/notes/spring.ts';
import type { Graph } from '../../lib/notes/schema.ts';
import type { Taken } from './take.ts';
import { addFractions, die, lcm, mean, median, parabola, TWO_DICE } from '../../lib/notes/sim.ts';
import type { TopicId } from '../../lib/study/types.ts';
import { h } from '../study/app.ts';
import { icon, s } from './dom.ts';
import { springs } from './motion.ts';

const W = 480;
const H = 340;
const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const n = (v: number): string => nf.format(v).replace('-', '−');
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const text = (x: number, y: number, value: string, props: Record<string, string | number> = {}) => s('text', { x, y, 'text-anchor': 'middle', ...props }, value);
const line = (x1: number, y1: number, x2: number, y2: number, cls: string) => s('line', { x1, y1, x2, y2, class: cls });

interface Handle { at(x: number, y: number, now: number, spoken: string): void }
interface HandleOptions { label: string; min: number; max: number; drag: (x: number, y: number) => void; step: (dx: number, dy: number) => void }

class Stage {
  readonly scene = s('g');
  private readonly hands = s('g');
  private readonly svg: SVGSVGElement;
  private readonly tools = h('div', { class: 'lab-tools' });
  private readonly out = h('p', { class: 'lab-read', 'aria-live': 'polite' });
  private readonly goals = h('div', { class: 'st-list' });
  private timer = 0;

  constructor(root: HTMLElement, name: string) {
    this.svg = s('svg', { class: 'lab-stage', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': name }, this.scene, this.hands);
    root.replaceChildren(h('div', { class: 'lab' }, this.svg, this.tools, this.out, this.goals));
  }

  draw(...nodes: (SVGElement | null)[]): void { this.scene.replaceChildren(...nodes.filter((v): v is SVGElement => v !== null)); }

  handle(o: HandleOptions): Handle {
    const g = s('g', { class: 'lab-handle', tabindex: 0, role: 'slider', 'aria-label': o.label, 'aria-valuemin': o.min, 'aria-valuemax': o.max },
      s('circle', { class: 'halo', r: 20 }), s('circle', { class: 'dot', r: 10 }), s('circle', { class: 'hit', r: 30 }));
    const point = (e: PointerEvent): [number, number] => {
      const box = this.svg.getBoundingClientRect();
      return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
    };
    let grip: [number, number] | null = null;
    let at: [number, number] = [0, 0];
    g.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      g.setPointerCapture(e.pointerId);
      const [x, y] = point(e);
      grip = [x - at[0], y - at[1]];
    });
    g.addEventListener('pointermove', (e) => { if (grip) { const [x, y] = point(e); o.drag(x - grip[0], y - grip[1]); } });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) g.addEventListener(end, () => { grip = null; });
    g.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!d) return;
      e.preventDefault();
      o.step(d[0]!, d[1]!);
    });
    this.hands.append(g);
    return { at: (x, y, now, spoken) => {
      at = [x, y];
      g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      g.setAttribute('aria-valuenow', String(now));
      g.setAttribute('aria-valuetext', spoken);
    } };
  }

  range(label: string, min: number, max: number, step: number, value: number, format: (v: number) => string, change: (v: number) => void): { set(v: number): void } {
    const output = h('output', {}, format(value));
    const input = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-valuetext': format(value) });
    input.value = String(value);
    const show = () => { output.textContent = format(input.valueAsNumber); input.setAttribute('aria-valuetext', format(input.valueAsNumber)); };
    input.addEventListener('input', () => { show(); change(input.valueAsNumber); });
    this.tools.append(h('label', { class: 'lab-range' }, h('span', {}, label, output), input));
    return { set: (v) => { input.value = String(v); show(); } };
  }

  /** The function on the table, when the model is of one. */
  graph: (() => Graph) | null = null;
  /** As it is at this moment, with what it says. */
  offer(name: string, take: (taken: Taken) => void): void {
    this.button('Levar ao caderno', () => take({ title: name, text: this.out.textContent ?? '', svg: this.svg, graph: this.graph?.() ?? null }));
  }

  button(label: string, run: () => void): HTMLButtonElement {
    const b = h('button', { class: 'nt-btn', type: 'button', onclick: run }, label);
    this.tools.append(b);
    return b;
  }

  choice(label: string, options: string[], change: (i: number) => void): void {
    this.tools.append(h('fieldset', { class: 'nt-chips' }, h('legend', { class: 'sr-only' }, label), ...options.map((o, i) => {
      const input = h('input', { type: 'radio', name: `lab-${label}`, checked: i === 0, onchange: () => change(i) });
      return h('label', { class: 'nt-chip' }, input, o);
    })));
  }

  /** Said once the hand rests, so a screen reader is not flooded while something moves. */
  say(value: string): void {
    clearTimeout(this.timer);
    if (!this.out.textContent) this.out.textContent = value;
    else this.timer = window.setTimeout(() => { this.out.textContent = value; }, 90);
  }

  /** Something to try. Once met it stays met; nothing is recorded. */
  goal(value: string): (met: boolean) => void {
    const state = h('span', { class: 'sr-only' }, 'A fazer: ');
    const row = h('p', { class: 'lab-goal' }, icon('focus'), h('span', {}, state, value));
    this.goals.append(row);
    return (met) => {
      if (!met || row.hasAttribute('data-done')) return;
      row.setAttribute('data-done', '');
      row.querySelector('.ico')!.replaceWith(icon('check'));
      state.textContent = 'Feito: ';
    };
  }
}

type Build = (stage: Stage) => void;

const aritmetica: Build = (stage) => {
  let [a, b] = [4, 6];
  const meet35 = stage.goal('Escolha saltos que só se encontrem no 35.');
  const nested = stage.goal('Ache dois saltos diferentes em que o maior já é o ponto de encontro.');
  const view = springs([a, b, lcm(a, b)], SPRINGS.handle, ([va, vb, end]) => {
    const x = (v: number) => 34 + (v / end!) * (W - 68);
    const hops = (size: number, up: number, cls: string) => {
      let d = `M${x(0)} 180`;
      for (let at = 0; at < end! - 0.01; at += size) { const r = (Math.min(size, end! - at) / end!) * (W - 68) / 2; d += `a${r} ${Math.min(r, 110)} 0 0 ${up} ${2 * r} 0`; }
      return s('path', { d, class: cls });
    };
    stage.draw(line(20, 180, W - 20, 180, 'axis'), hops(va!, 1, 'clay'), hops(vb!, 0, 'olive'),
      s('circle', { cx: x(0), cy: 180, r: 5, class: 'fill-olive' }), s('circle', { cx: x(end!), cy: 180, r: 9, class: 'fill-clay' }),
      text(x(0) - 12, 178, '0'), text(x(end!) + 4, 172, String(Math.round(end!)), { class: 'big' }),
      text(34, 36, `de ${a} em ${a}`, { 'text-anchor': 'start' }), text(34, H - 24, `de ${b} em ${b}`, { 'text-anchor': 'start' }));
  });
  const go = () => {
    const m = lcm(a, b);
    view.to([a, b, m]);
    stage.say(`${m / a} saltos de ${a} e ${m / b} de ${b} chegam juntos ao ${m}. É o menor múltiplo comum.`);
    meet35(m === 35);
    nested(a !== b && m === Math.max(a, b));
  };
  stage.range('Salto de cima', 2, 9, 1, a, n, (v) => { a = v; go(); });
  stage.range('Salto de baixo', 2, 9, 1, b, n, (v) => { b = v; go(); });
  view.set([a, b, lcm(a, b)]);
  go();
};

const fracoes: Build = (stage) => {
  const f = [{ n: 1, d: 2 }, { n: 1, d: 3 }];
  const unit = 205;
  const left = 34;
  const whole = stage.goal('Some exatamente 1 inteiro usando denominadores diferentes.');
  const reduces = stage.goal('Monte uma soma que possa ser simplificada.');
  const bar = (y: number, fill: number, d: number, cls: string, units = 1) => {
    const cells: SVGElement[] = [];
    for (let i = 1; i < d * units; i++) cells.push(line(left + (i * unit) / d, y, left + (i * unit) / d, y + 46, i % d ? 'grid' : 'axis'));
    return [s('rect', { x: left, y, width: Math.max(0, fill * unit), height: 46, class: cls }), ...cells, s('rect', { x: left, y, width: unit * units, height: 46, class: 'empty' })];
  };
  const hands = f.map((q, i) => stage.handle({
    label: `Numerador da ${i ? 'segunda' : 'primeira'} fração`, min: 0, max: 8,
    drag: (x) => set(i, Math.round(((x - left) / unit) * q.d)),
    step: (dx, dy) => set(i, q.n + dx + dy),
  }));
  const view = springs([0.5, 1 / 3], SPRINGS.handle, ([a, b]) => {
    const r = addFractions(f[0]!, f[1]!);
    stage.draw(...bar(26, a!, f[0]!.d, 'fill-clay'), ...bar(104, b!, f[1]!.d, 'fill-olive'),
      ...bar(222, a! + b!, r.d, 'fill-olive', 2), s('rect', { x: left, y: 222, width: a! * unit, height: 46, class: 'fill-clay' }),
      text(left + unit + 60, 56, `${f[0]!.n}/${f[0]!.d}`, { class: 'big' }), text(left + unit + 60, 134, `${f[1]!.n}/${f[1]!.d}`, { class: 'big' }),
      text(left, 206, `Partes iguais: 1/${r.d}`, { 'text-anchor': 'start' }), text(left + unit, 294, '1 inteiro'), text(left + unit * 2, 294, '2'));
    f.forEach((q, i) => hands[i]!.at(left + (i ? b! : a!) * unit, i ? 127 : 49, q.n, `${q.n} de ${q.d}`));
  });
  const go = () => {
    const [a, b] = f as [typeof f[0], typeof f[0]];
    const r = addFractions(a, b);
    view.to([a.n / a.d, b.n / b.d]);
    const plain = r.sum.d === r.d ? '' : ` = ${r.sum.d === 1 ? r.sum.n : `${r.sum.n}/${r.sum.d}`}`;
    stage.say(`${a.n}/${a.d} + ${b.n}/${b.d} = ${r.an}/${r.d} + ${r.bn}/${r.d} = ${r.an + r.bn}/${r.d}${plain}`);
    whole(r.an + r.bn === r.d && a.d !== b.d && a.n > 0 && b.n > 0);
    reduces(plain !== '' && a.n > 0 && b.n > 0);
  };
  const set = (i: number, v: number) => { f[i]!.n = clamp(v, 0, f[i]!.d); go(); };
  f.forEach((q, i) => stage.range(`Partes da ${i ? 'segunda' : 'primeira'}`, 2, 8, 1, q.d, n, (v) => { q.d = v; q.n = Math.min(q.n, v); go(); }));
  view.set(view.values);
  go();
};

const razao: Build = (stage) => {
  let inverse = false;
  let x = 3;
  const u = 17;
  const [ox, oy] = [60, H - 40];
  const y = (v: number) => (inverse ? 16 / v : 2 * v);
  const range = () => (inverse ? [1, 16] : [0, 8]) as [number, number];
  const same = stage.goal('Na inversa, ache onde as duas grandezas têm o mesmo valor.');
  const twelve = stage.goal('Na direta, leve o preço a R$ 12.');
  stage.choice('Tipo de proporção', ['Direta: pães a R$ 2', 'Inversa: 16 horas de trabalho'], (i) => { inverse = i === 1; x = inverse ? 2 : 3; view.set([x]); go(); });
  const hand = stage.handle({ label: 'Primeira grandeza', min: 0, max: 16, drag: (px) => set(Math.round((px - ox) / u)), step: (dx, dy) => set(x + dx + dy) });
  const view = springs([x], SPRINGS.handle, ([v]) => {
    const [lo, hi] = range();
    const curve = Array.from({ length: 61 }, (_, i) => { const t = lo + ((hi - lo) * i) / 60; return `${i ? 'L' : 'M'}${ox + t * u} ${oy - y(t) * u}`; }).join('');
    const [px, py] = [ox + v! * u, oy - y(v!) * u];
    stage.draw(...[4, 8, 12, 16].flatMap((k) => [line(ox + k * u, oy, ox + k * u, oy - 16 * u, 'grid'), line(ox, oy - k * u, ox + 16 * u, oy - k * u, 'grid'), text(ox + k * u, oy + 22, String(k)), text(ox - 18, oy - k * u + 5, String(k))]),
      inverse ? s('rect', { x: ox, y: py, width: px - ox, height: oy - py, class: 'wash-olive' }) : s('path', { d: `M${ox} ${oy}H${px}V${py}Z`, class: 'wash-olive' }),
      s('path', { d: `M${ox} ${oy - 16 * u}V${oy}H${ox + 16 * u}`, class: 'axis' }), s('path', { d: curve, class: 'ink' }),
      text(ox + 16 * u + 14, oy + 5, inverse ? 'pessoas' : 'pães', { 'text-anchor': 'start' }), text(ox + 10, 22, inverse ? 'horas para cada uma' : 'preço (R$)', { 'text-anchor': 'start' }));
    hand.at(px, py, x, inverse ? `${n(x)} pessoas, ${n(y(x))} horas cada` : `${n(x)} pães, ${n(y(x))} reais`);
  });
  const go = () => {
    view.to([x]);
    stage.say(inverse ? `${n(x)} × ${n(y(x))} = 16: o produto não muda. Dobrar as pessoas divide o tempo por 2.` : x === 0 ? '0 pães custam R$ 0: a reta passa pela origem.' : `${n(y(x))} ÷ ${n(x)} = 2: o quociente não muda. Dobrar os pães dobra o preço.`);
    same(inverse && x === 4);
    twelve(!inverse && x === 6);
  };
  const set = (v: number) => { x = clamp(v, ...range()); go(); };
  view.set([x]);
  go();
};

const porcentagem: Build = (stage) => {
  const p = [20, -20];
  const base = H - 46;
  const top = (v: number) => base - v * 1.12;
  const back = stage.goal('Aumente 25% e, com um desconto, volte exatamente ao valor inicial.');
  const twice = stage.goal('Faça dois aumentos iguais que, juntos, valham 44%.');
  const xs = [70, 205, 340];
  const hands = p.map((_, i) => stage.handle({
    label: i ? 'Segunda variação' : 'Primeira variação', min: -50, max: 50,
    drag: (_x, y) => { const from = i ? 100 * (1 + p[0]! / 100) : 100; set(i, Math.round((((base - y) / 1.12 / from - 1) * 100) / 5) * 5); },
    step: (dx, dy) => set(i, p[i]! + (dx + dy) * 5),
  }));
  const signed = (v: number) => `${v > 0 ? '+' : ''}${n(v)}%`;
  const view = springs([120, 96], SPRINGS.handle, ([a, b]) => {
    const bars = [100, a!, b!];
    stage.draw(line(20, top(100), W - 20, top(100), 'grid'), line(20, base, W - 20, base, 'axis'),
      ...bars.map((v, i) => s('rect', { x: xs[i]!, y: top(v), width: 74, height: base - top(v), class: i ? 'wash-clay' : 'fill-olive' })),
      ...bars.map((v, i) => text(xs[i]! + 37, base + 26, `R$ ${n(Math.round(v * 100) / 100)}`, { class: 'big' })),
      ...p.map((v, i) => text(xs[i]! + 104.5, base - 14, signed(v))));
    p.forEach((v, i) => hands[i]!.at(xs[i + 1]! + 37, top(bars[i + 1]!), v, signed(v)));
  });
  const go = () => {
    const a = 100 + p[0]!;
    const b = (a * (100 + p[1]!)) / 100;
    view.to([a, b]);
    const total = b - 100;
    stage.say(`100 × ${n(1 + p[0]! / 100)} × ${n(1 + p[1]! / 100)} = ${n(b)}. A variação total é ${signed(Math.round(total * 100) / 100)}${Math.abs(total - p[0]! - p[1]!) > 0.001 ? `, e não ${signed(p[0]! + p[1]!)}` : ''}.`);
    back(p[0] === 25 && Math.abs(total) < 1e-9);
    twice(p[0] === p[1] && Math.abs(total - 44) < 1e-9);
  };
  const set = (i: number, v: number) => { p[i] = clamp(v, -50, 50); go(); };
  view.set([120, 96]);
  go();
};

const equacoes: Build = (stage) => {
  // ax + b on the left, c on the right; the boxes really weigh x.
  const START = [{ a: 2, b: 3, c: 11, x: 4 }, { a: 3, b: 2, c: 14, x: 4 }, { a: 4, b: 1, c: 13, x: 3 }];
  let k = 0;
  let q = { ...START[0]! };
  const alone = stage.goal('Deixe uma caixa sozinha, sem perder o equilíbrio.');
  const other = stage.goal('Resolva também a próxima balança.');
  const weigh = () => q.a * q.x + q.b - q.c;
  const side = (v: { a: number; b: number }) => [v.a ? `${v.a === 1 ? '' : v.a}x` : '', v.b || !v.a ? String(v.b) : ''].filter(Boolean).join(' + ');
  const view = springs([0], SPRINGS.stroke, ([tilt]) => {
    const pan = (cx: number, dy: number, boxes: number, units: number) => {
      const y = 236 + dy;
      const nodes: SVGElement[] = [s('path', { d: `M${cx} ${76 + dy}L${cx - 86} ${y}H${cx + 86}Z`, class: 'grid' }), line(cx - 92, y, cx + 92, y, 'ink')];
      for (let i = 0; i < boxes; i++) nodes.push(s('rect', { x: cx - 82 + (i % 4) * 41, y: y - 40, width: 36, height: 36, rx: 6, class: 'wash-clay' }), text(cx - 64 + (i % 4) * 41, y - 16, 'x', { class: 'big' }));
      for (let i = 0; i < units; i++) nodes.push(s('circle', { cx: cx - 70 + (i % 6) * 28, cy: y - (boxes ? 56 : 14) - Math.floor(i / 6) * 27, r: 11, class: 'wash-olive' }));
      return nodes;
    };
    const dy = tilt! * 15;
    stage.draw(s('path', { d: `M240 66V300M190 302H290`, class: 'ink' }), line(120, 76 + dy, 360, 76 - dy, 'ink'), ...pan(120, dy, q.a, q.b), ...pan(360, -dy, 0, q.c),
      text(240, 40, `${side(q)} ${weigh() === 0 ? '=' : '≠'} ${q.c}`, { class: 'big' }));
  });
  const go = () => {
    const w = weigh();
    // The contents change at once, even when the balance does not move.
    view.set([view.values[0]!]);
    view.to([clamp(w, -2, 2)]);
    const solved = w === 0 && q.a === 1 && q.b === 0;
    stage.say(w !== 0 ? 'A balança pendeu: o que se faz de um lado precisa ser feito do outro.' : solved ? `Uma caixa equilibra ${q.c} pesos: x = ${q.c}.` : 'Em equilíbrio. O que você pode tirar dos dois lados?');
    left.disabled = q.b === 0;
    right.disabled = q.c === 0;
    share.disabled = w !== 0 || q.b !== 0 || q.a < 2;
    share.textContent = q.a > 1 && q.b === 0 ? `Dividir os dois lados por ${q.a}` : 'Dividir os dois lados';
    if (solved) (k === 0 ? alone : other)(true);
  };
  const left = stage.button('Tirar 1 da esquerda', () => { q.b--; go(); });
  const right = stage.button('Tirar 1 da direita', () => { q.c--; go(); });
  const share = stage.button('Dividir os dois lados', () => { q.c /= q.a; q.a = 1; go(); });
  stage.button('Outra balança', () => { k = (k + 1) % START.length; q = { ...START[k]! }; go(); });
  stage.button('Recomeçar', () => { q = { ...START[k]! }; go(); });
  go();
};

const funcoes: Build = (stage) => {
  let [a, hx, k] = [1, 0.5, -2];
  const u = 34;
  const px = (x: number) => W / 2 + x * u;
  const py = (y: number) => H / 2 - y * u;
  const once = stage.goal('Faça a curva tocar o eixo x em um único ponto.');
  const roots = stage.goal('Coloque as raízes em −1 e 3.');
  const hand = stage.handle({ label: 'Vértice da parábola', min: -6, max: 6, drag: (x, y) => set((x - W / 2) / u, (H / 2 - y) / u), step: (dx, dy) => set(hx + dx / 2, k + dy / 2) });
  const view = springs([a, hx, k], SPRINGS.handle, ([va, vh, vk]) => {
    const pts = Array.from({ length: 121 }, (_, i) => { const x = -7.1 + (14.2 * i) / 120; return `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${clamp(py(va! * (x - vh!) ** 2 + vk!), -400, 800).toFixed(1)}`; }).join('');
    const grid: SVGElement[] = [];
    for (let i = -7; i <= 7; i++) { grid.push(line(px(i), 0, px(i), H, 'grid')); if (Math.abs(i) < 5) grid.push(line(0, py(i), W, py(i), 'grid')); }
    for (const i of [-6, -4, -2, 2, 4, 6]) grid.push(text(px(i), py(0) + 20, n(i)));
    for (const i of [-4, -2, 2, 4]) grid.push(text(px(0) - 14, py(i) + 5, n(i)));
    stage.draw(...grid, line(0, py(0), W, py(0), 'axis'), line(px(0), 0, px(0), H, 'axis'), s('path', { d: pts, class: 'ink' }),
      ...parabola(va!, vh!, vk!).roots.map((r) => s('circle', { cx: px(r), cy: py(0), r: 7, class: 'fill-olive' })));
    hand.at(px(vh!), py(vk!), hx, `x ${n(hx)}, y ${n(k)}`);
  });
  const go = () => {
    view.to([a, hx, k]);
    const r = parabola(a, hx, k);
    const term = (v: number, x: string) => (v === 0 ? '' : ` ${v < 0 ? '−' : '+'} ${x && Math.abs(v) === 1 ? '' : n(Math.abs(v))}${x}`);
    const f = a === 0 ? `f(x) = ${n(k)}` : `f(x) = ${a === 1 ? '' : a === -1 ? '−' : n(a)}x²${term(r.b, 'x')}${term(r.c, '')}`;
    stage.say(`${f}. ${a === 0 ? 'Sem x², a curva vira uma reta.' : r.roots.length === 2 ? `Δ = ${n(r.delta)}: duas raízes, ${n(r.roots[0]!)} e ${n(r.roots[1]!)}.` : r.roots.length ? `Δ = 0: uma raiz só, ${n(r.roots[0]!)}.` : `Δ = ${n(r.delta)}: nenhuma raiz real.`}`);
    once(a !== 0 && r.roots.length === 1);
    roots(r.roots.length === 2 && Math.abs(r.roots[0]! + 1) < 1e-9 && Math.abs(r.roots[1]! - 3) < 1e-9);
  };
  const set = (x: number, y: number) => { hx = clamp(Math.round(x * 2) / 2, -6, 6); k = clamp(Math.round(y * 2) / 2, -4.5, 4.5); go(); };
  stage.range('Abertura (a)', -2, 2, 0.5, a, n, (v) => { a = v; go(); });
  stage.graph = () => { const { b, c } = parabola(a, hx, k); return { exprs: [`${a}x^2 + ${b}x + ${c}`.replace(/\+ -/g, '- ').replace(/\./g, ',')], x: [-7, 7], y: [-4.5, 4.5] }; };
  view.set([a, hx, k]);
  go();
};

const geometria: Build = (stage) => {
  let [a, b] = [5, 2];
  const u = 17;
  const [ox, oy] = [180, 224];
  const five = stage.goal('Faça a hipotenusa medir exatamente 5.');
  const twins = stage.goal('Deixe os dois quadrados menores iguais.');
  const base = stage.handle({ label: 'Cateto da base', min: 1, max: 6, drag: (x) => set(Math.round((x - ox) / u), b), step: (dx, dy) => set(a + dx + dy, b) });
  const height = stage.handle({ label: 'Cateto da altura', min: 1, max: 6, drag: (_x, y) => set(a, Math.round((oy - y) / u)), step: (dx, dy) => set(a, b + dx + dy) });
  const view = springs([a, b], SPRINGS.handle, ([va, vb]) => {
    const [A, B] = [va! * u, vb! * u];
    stage.draw(s('rect', { x: ox, y: oy, width: A, height: A, class: 'wash-olive' }), s('rect', { x: ox - B, y: oy - B, width: B, height: B, class: 'wash-olive' }),
      s('path', { d: `M${ox + A} ${oy}l${B} ${-A}L${ox + B} ${oy - B - A}L${ox} ${oy - B}Z`, class: 'wash-clay' }),
      s('path', { d: `M${ox} ${oy}h${A}L${ox} ${oy - B}ZM${ox + 11} ${oy}v-11h-11`, class: 'ink' }),
      text(ox + A / 2, oy + A / 2 + 6, String(a * a), { class: 'big' }), text(ox - B / 2, oy - B / 2 + 6, String(b * b), { class: 'big' }),
      text(ox + (A + B) / 2, oy - (A + B) / 2 + 6, String(a * a + b * b), { class: 'big' }));
    base.at(ox + A, oy, a, String(a));
    height.at(ox, oy - B, b, String(b));
  });
  const go = () => {
    view.to([a, b]);
    const c = Math.hypot(a, b);
    stage.say(`${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}. A hipotenusa mede √${a * a + b * b} ${Number.isInteger(c) ? '=' : '≈'} ${n(c)}.`);
    five(c === 5);
    twins(a === b);
  };
  const set = (x: number, y: number) => { a = clamp(x, 1, 6); b = clamp(y, 1, 6); go(); };
  view.set([a, b]);
  go();
};

const probabilidade: Build = (stage) => {
  const seen = new Array<number>(11).fill(0);
  let total = 0;
  let bet = 5;
  const many = stage.goal('Passe de 1 000 lançamentos e compare as barras com o contorno.');
  const best = stage.goal('Aposte na soma que tem mais chance de sair.');
  const step = (W - 40) / 11;
  const top = (share: number) => H - 50 - share * 1050;
  const view = springs(new Array<number>(11).fill(0), SPRINGS.panel, (v) => {
    stage.draw(line(20, H - 50, W - 20, H - 50, 'axis'), ...TWO_DICE.flatMap((ways, i) => {
      const x = 20 + i * step + 4;
      const share = Math.min(0.265, Math.max(0, v[i]!));
      return [s('rect', { x, y: top(share), width: step - 8, height: H - 50 - top(share), class: i + 2 === bet ? 'fill-clay' : 'fill-olive' }),
        s('path', { d: `M${x} ${H - 50}V${top(ways / 36)}h${step - 8}V${H - 50}`, class: 'empty' }), text(x + step / 2 - 4, H - 24, String(i + 2), i + 2 === bet ? { class: 'big' } : {})];
    }), text(24, 28, 'contorno: chance calculada', { 'text-anchor': 'start' }));
  });
  const go = () => {
    view.to(seen.map((c) => (total ? c / total : 0)));
    const ways = TWO_DICE[bet - 2]!;
    stage.say(`A soma ${bet} sai de ${ways} ${ways === 1 ? 'jeito' : 'jeitos'} em 36: ${n((ways / 36) * 100)}%. ${total ? `Aqui saiu em ${n((seen[bet - 2]! / total) * 100)}% de ${n(total)} lançamentos.` : 'Lance os dados para comparar.'}`);
    many(total >= 1000);
  };
  const roll = (times: number) => { for (let i = 0; i < times; i++) { const sum = die(Math.random) + die(Math.random); seen[sum - 2]!++; } total += times; go(); };
  stage.range('Sua aposta', 2, 12, 1, bet, n, (v) => { bet = v; view.set(view.values); go(); best(bet === 7); });
  for (const times of [1, 10, 100, 1000]) stage.button(times === 1 ? 'Lançar os dois dados' : `${n(times)} vezes`, () => roll(times));
  stage.button('Zerar', () => { seen.fill(0); total = 0; go(); });
  view.set(view.values);
  go();
};

const estatistica: Build = (stage) => {
  const v = [3, 5, 6, 9, 10];
  const u = (W - 80) / 20;
  const x = (value: number) => 40 + value * u;
  const pulled = stage.goal('Puxe a média para 3 ou mais acima da mediana.');
  const equal = stage.goal('Deixe a média igual à mediana.');
  const hands = v.map((_, i) => stage.handle({ label: `Valor ${i + 1}`, min: 0, max: 20, drag: (px) => set(i, Math.round((px - 40) / u)), step: (dx, dy) => set(i, v[i]! + dx + dy) }));
  const view = springs([...v, mean(v), median(v)], SPRINGS.handle, (w) => {
    const [m, d] = [w[5]!, w[6]!];
    stage.draw(...[0, 5, 10, 15, 20].flatMap((k) => [line(x(k), 40, x(k), 262, 'grid'), text(x(k), 284, String(k))]), line(28, 262, W - 28, 262, 'axis'),
      ...v.map((_, i) => line(x(w[i]!), 62 + i * 42, x(w[i]!), 262, 'grid')),
      line(x(d), 40, x(d), 262, 'ink'), text(x(d), 26, 'mediana'), s('path', { d: `M${x(m)} 264l13 24h-26Z`, class: 'fill-clay' }), line(x(m), 40, x(m), 262, 'clay'), text(clamp(x(m), 40, W - 40), 312, 'média', { class: 'big' }));
    hands.forEach((hand, i) => hand.at(x(w[i]!), 62 + i * 42, v[i]!, String(v[i])));
  });
  const go = () => {
    const [m, d] = [mean(v), median(v)];
    view.to([...v, m, d]);
    stage.say(`Média ${n(m)}, mediana ${n(d)}. ${Math.abs(m - d) < 1e-9 ? 'As duas coincidem.' : 'A média se move com qualquer valor; a mediana, só quando muda quem está no meio.'}`);
    pulled(m - d >= 3);
    equal(Math.abs(m - d) < 1e-9);
  };
  const set = (i: number, value: number) => { v[i] = clamp(value, 0, 20); go(); };
  view.set([...v, mean(v), median(v)]);
  go();
};

export const LABS: Readonly<Record<TopicId, { title: string; about: string; build: Build }>> = {
  aritmetica: { title: 'Saltos que se encontram', about: 'Dois passos diferentes na mesma reta. Onde pisam juntos pela primeira vez?', build: aritmetica },
  fracoes: { title: 'Somar pedaços iguais', about: 'Arraste cada fração. A soma só aparece quando os pedaços têm o mesmo tamanho.', build: fracoes },
  'razao-proporcao': { title: 'Direta ou inversa', about: 'Mova o ponto e veja o que não muda: o quociente ou o produto.', build: razao },
  porcentagem: { title: 'Um aumento depois do outro', about: 'Puxe o topo das barras. O segundo percentual parte do resultado do primeiro.', build: porcentagem },
  equacoes: { title: 'A balança', about: 'Cada caixa pesa x. Tire pesos até descobrir quanto.', build: equacoes },
  funcoes: { title: 'A parábola na mão', about: 'Arraste o vértice e veja as raízes nascerem, se juntarem e sumirem.', build: funcoes },
  geometria: { title: 'Três quadrados', about: 'Mude os catetos. Os dois quadrados menores sempre somam o maior.', build: geometria },
  probabilidade: { title: 'Dois dados, muitas vezes', about: 'Poucos lançamentos enganam. Muitos se aproximam da conta.', build: probabilidade },
  estatistica: { title: 'Média e mediana', about: 'Arraste os valores. Uma medida sente todos eles; a outra olha só para o meio.', build: estatistica },
};

export function lab(root: HTMLElement, id: TopicId, take: (taken: Taken) => void): void {
  const stage = new Stage(root, LABS[id].title);
  LABS[id].build(stage);
  stage.offer(LABS[id].title, take);
}
