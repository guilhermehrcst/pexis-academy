// What a run gives back: the console (everything, in the order it came), the output (what the program wrote, its tables and charts) and
// the problems. Text from a program is only ever put in as text.
import type { Cell, Chart, Problem, Said } from '../../lib/code/protocol.ts';
import { axis } from '../../lib/code/axis.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { icon, s } from '../notes/dom.ts';
import { appear } from '../notes/motion.ts';

/** Characters kept on the page for each view; older ones are folded away. */
const KEPT = 200_000;
export type Goto = (path: string, line: number, column?: number) => void;
export const seconds = (ms: number): string => `${intl.number(ms / 1000, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;

export function table(columns: readonly string[], rows: readonly (readonly Cell[])[], more: number, label: string): HTMLElement {
  return h('div', { class: 'cl-table', role: 'region', 'aria-label': label, tabindex: '0' },
    h('table', {}, h('thead', {}, h('tr', {}, ...columns.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', { 'data-type': c === null ? 'null' : typeof c }, c === null ? msg('panel.null') : typeof c === 'number' ? String(c) : c)))))),
    h('p', { class: 'nt-muted nt-small' }, msg('panel.rows', { count: rows.length + more }), more > 0 ? ` ${msg('panel.moreRows', { count: more })}` : ''));
}

/** Each series has a line, a pattern or a mark of its own, and not only a colour. */
const DASH = ['', '7 4', '2 3', '10 3 2 3', '5 2', '1 4'] as const;
const MARK = [(x: number, y: number) => `M${x - 3.5} ${y}a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0`, (x: number, y: number) => `M${x - 3} ${y - 3}h6v6h-6Z`, (x: number, y: number) => `M${x} ${y - 4}l4 7h-8Z`, (x: number, y: number) => `M${x - 3} ${y - 3}l6 6m0-6l-6 6`, (x: number, y: number) => `M${x} ${y - 4}l4 4l-4 4l-4-4Z`, (x: number, y: number) => `M${x - 4} ${y}h8M${x} ${y - 4}v8`] as const;
/** Drawn here from numbers: a program sends values, never a picture or markup. */
export function chart({ kind, x, series, title, axes }: Chart): HTMLElement {
  // Drawn for the room there is: a wide drawing made small would have letters nobody reads.
  const [W, H, L, T] = [Math.max(300, Math.min(600, innerWidth - 32)), 320, axes[1] ? 80 : 62, 14];
  const B = axes[0] ? 54 : 34;
  const R = 22;
  const all = series.flatMap((v) => v.y);
  const { low, high, ticks: lines } = axis(all, kind === 'bars');
  const numeric = kind !== 'bars' && x.every((v) => typeof v === 'number');
  const xs = numeric ? (x as number[]) : x.map((_, i) => i);
  const across = numeric ? axis(xs) : null;
  const [x0, x1] = numeric ? [Math.min(...xs), Math.max(...xs)] : [-0.5, xs.length - 0.5];
  const px = (v: number): number => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
  const py = (v: number): number => T + (1 - (v - low) / (high - low)) * (H - T - B);
  const words = (v: number | string): string => (typeof v === 'number' ? intl.number(v, v && (Math.abs(v) >= 1e7 || Math.abs(v) < 1e-3) ? { notation: 'scientific', maximumFractionDigits: 2 } : { maximumFractionDigits: 4 }) : v.length > 12 ? `${v.slice(0, 11)}…` : v);
  const every = Math.max(1, Math.ceil(xs.length / ((W - L - R) / 48)));
  const named = series.map((v) => v.name).filter(Boolean);
  const label = [title, named.join(', '), axes[1] && axes[0] ? msg('panel.chartAxes', { up: axes[1], across: axes[0] }) : axes[1] || axes[0], msg('panel.chartOf', { count: all.length, least: words(Math.min(...all)), most: words(Math.max(...all)) })].filter(Boolean).join('. ');
  const box = s('svg', { class: 'cl-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  for (const v of lines) box.append(s('path', { class: 'cl-grid', d: `M${L} ${py(v)}H${W - R}` }), s('text', { x: L - 8, y: py(v) + 4, 'text-anchor': 'end' }, words(v)));
  const foot = (at: number, text: string): SVGElement => s('text', { x: at, y: H - B + 20, 'text-anchor': 'middle' }, text);
  const step = across ? Math.ceil(across.ticks.length / ((W - L - R) / 56)) : 1;
  across?.ticks.forEach((v, i) => { if (v >= x0 && v <= x1) box.append(s('path', { class: 'cl-grid', d: `M${px(v)} ${T}V${H - B}` }), i % step ? '' : foot(px(v), words(v))); });
  if (!across) x.forEach((v, i) => { if (i % every === 0) box.append(foot(px(i), words(v))); });
  box.append(s('path', { class: 'cl-axis', d: `M${L} ${T}V${H - B}H${W - R}` }));
  if (axes[0]) box.append(s('text', { class: 'cl-axis-name', x: (L + W - R) / 2, y: H - 8, 'text-anchor': 'middle' }, axes[0]));
  if (axes[1]) box.append(s('text', { class: 'cl-axis-name', transform: `translate(14 ${(T + H - B) / 2}) rotate(-90)`, 'text-anchor': 'middle' }, axes[1]));
  const room = (W - L - R) / xs.length;
  const wide = Math.min(56, (room * 0.7) / series.length);
  series.forEach(({ name, y }, n) => {
    const own = s('g', { 'data-series': String(n) });
    const say = (i: number): string => `${name ? `${name}, ` : ''}${words(x[i]!)}: ${words(y[i]!)}`;
    if (kind === 'bars') y.forEach((v, i) => own.append(s('rect', { class: 'cl-bar', x: px(i) + (n - series.length / 2) * wide, y: Math.min(py(v), py(0)), width: Math.max(0.5, wide - (series.length > 1 ? 1 : 0)), height: Math.abs(py(v) - py(0)) }, s('title', {}, say(i)))));
    else if (kind === 'line') own.append(s('path', { class: 'cl-line', 'stroke-dasharray': DASH[n]!, d: y.map((v, i) => `${i ? 'L' : 'M'}${px(xs[i]!).toFixed(2)} ${py(v).toFixed(2)}`).join('') }));
    else y.forEach((v, i) => own.append(s('path', { class: 'cl-point', d: MARK[n]!(px(xs[i]!), py(v)) }, s('title', {}, say(i)))));
    box.append(own);
  });
  const key = (n: number): SVGElement => s('svg', { viewBox: '0 0 28 12', 'aria-hidden': 'true', 'data-series': String(n) }, kind === 'bars' ? s('rect', { class: 'cl-bar', x: 8, y: 0, width: 12, height: 12 }) : kind === 'line' ? s('path', { class: 'cl-line', 'stroke-dasharray': DASH[n]!, d: 'M0 6H28' }) : s('path', { class: 'cl-point', d: MARK[n]!(14, 6) }));
  return h('figure', {}, title ? h('figcaption', {}, title) : null, box, named.length ? h('ul', { class: 'cl-legend', role: 'list' }, ...series.map(({ name }, n) => h('li', {}, key(n), name || msg('panel.chartSeries', { number: n + 1 })))) : null, h('p', { class: 'cl-made' }, msg('panel.chartMade')));
}

export interface Log { el: HTMLElement; write(kind: 'out' | 'err' | 'echo' | 'note' | 'good' | 'warn', text: string): void; /** `along`: it is the next line of what is being read, and is seen as one. */ block(el: HTMLElement, along?: boolean): void; clear(): void; /** What is there is folded under a title, and what comes next starts clean. */ fold(title: string): void; text(): string; empty(): boolean }
/** Lines arrive in thousands: they are joined and put on the page once a frame, and the oldest leave. */
export function log(empty: string, go: Goto): Log {
  const body = h('div', { class: 'cl-log-body', translate: 'no' });
  const hollow = h('p', { class: 'cl-hollow' }, empty);
  const cut = h('p', { class: 'nt-muted nt-small', hidden: true }, msg('panel.cut'));
  const before = h('div', { class: 'cl-log-past' });
  const el = h('div', { class: 'cl-log', tabindex: '0' }, before, hollow, cut, body);
  /** What leads to another panel is not what the program wrote: it is not copied with it. */
  const written = (): string => { const ways = [...body.querySelectorAll<HTMLElement>('.cl-way')]; for (const w of ways) w.hidden = true; const text = body.innerText; for (const w of ways) w.hidden = false; return text; };
  let waiting: [string, string][] = [];
  let frame = 0;
  let size = 0;
  let last: HTMLElement | null = null;
  // What comes is followed until the student goes back to read. It is kept as a wish, not measured when a line comes: a panel out of sight
  // has no place to measure, and what a run said while it was closed would be far below when it opens.
  let follow = true;
  let tall = 0;
  let at = 0;
  const down = (): void => { if (follow) { el.scrollTop = el.scrollHeight; at = el.scrollTop; } };
  el.addEventListener('scroll', () => {
    if (!el.clientHeight || el.clientHeight !== tall) return;
    // The event of our own move comes late, when there may be more below: only who goes up is going back to read.
    const low = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    if (low || el.scrollTop < at) follow = low;
    at = el.scrollTop;
  }, { passive: true });
  new ResizeObserver(() => { tall = el.clientHeight; if (tall) down(); }).observe(el);
  const flush = (): void => {
    frame = 0;
    for (const [kind, text] of waiting) {
      if (kind === 'err') { body.append(places(text, go)); last = null; }
      else if (last?.dataset['kind'] === kind) last.append(text);
      else { last = h('span', { 'data-kind': kind }, text); body.append(last); }
      size += text.length;
    }
    waiting = [];
    while (size > KEPT && body.firstChild) {
      const first = body.firstChild as HTMLElement;
      const n = first.textContent!.length;
      if (first.childNodes.length > 1) { size -= first.firstChild!.textContent!.length; first.firstChild!.remove(); }
      else if (first === body.lastChild) { if (n <= KEPT) break; first.textContent = first.textContent!.slice(-KEPT); size = KEPT; } else { size -= n; first.remove(); }
      cut.hidden = false;
    }
    down();
  };
  const wake = (): void => { hollow.hidden = true; frame ||= requestAnimationFrame(flush); };
  return {
    el,
    write(kind, text) { const end = waiting.at(-1); if (end && end[0] === kind && kind !== 'err') end[1] += text; else waiting.push([kind, text]); wake(); },
    block(node, along = false) { cancelAnimationFrame(frame); flush(); hollow.hidden = true; last = null; body.append(node); appear(node); if (along) down(); else follow = false; /* A table is read from its beginning. */ },
    fold(title) {
      if (frame) { cancelAnimationFrame(frame); flush(); }
      if (body.firstChild) {
        before.append(h('details', {}, h('summary', {}, title), h('div', { class: 'cl-log-body', translate: 'no' }, written().slice(-20_000))));
        while (before.children.length > 20) before.firstChild!.remove();
      }
      body.replaceChildren(); size = 0; last = null; cut.hidden = true; follow = true; at = 0;
    },
    clear() { before.replaceChildren(); waiting = []; cancelAnimationFrame(frame); frame = 0; body.replaceChildren(); size = 0; last = null; hollow.hidden = false; cut.hidden = true; },
    text: () => { if (frame) { cancelAnimationFrame(frame); flush(); } return written(); },
    empty: () => !body.firstChild && !waiting.length,
  };
}
/** Where a message names a place of the project, the place opens. */
function places(text: string, go: Goto): HTMLElement {
  const el = h('span', { 'data-kind': 'err' });
  let at = 0;
  for (const m of text.matchAll(/([\w\u00C0-\u024F ./-]+\.[a-z]{1,5}):(\d+)(?::(\d+))?/gi)) {
    const path = m[1]!.trim();
    const from = m.index + m[1]!.length - m[1]!.trimStart().length;
    el.append(text.slice(at, from), h('button', { type: 'button', class: 'cl-place', title: msg('panel.goTo', { path, line: Number(m[2]) }), onclick: () => go(path, Number(m[2]), Number(m[3] ?? 1)) }, text.slice(from, m.index + m[0].length)));
    at = m.index + m[0].length;
  }
  el.append(text.slice(at));
  return el;
}

/** Shows one message of a frame. Says what it was, for the tabs. */
export function show(m: Said, console: Log, output: Log): 'text' | 'rich' | null {
  switch (m.is) {
    case 'out': for (const [kind, text] of m.parts) { console.write(kind, text); if (kind === 'out') output.write('out', text); } return 'text';
    case 'echo': console.write('echo', `${m.text}\n`); return 'text';
    case 'table': output.block(table(m.columns, m.rows, m.more, msg('panel.output'))); console.write('note', `${msg('panel.rows', { count: m.rows.length + m.more })}\n`); return 'rich';
    case 'changed': { const text = m.rows ? msg('panel.changed', { count: m.rows }) : msg('panel.ran'); console.write('note', `${text}\n`); return 'text'; }
    case 'chart': output.block(chart(m.chart)); console.write('note', `${msg('panel.chart', { title: m.chart.title })}\n`); return 'rich';
    default: return null;
  }
}
/** What it says is what the runtime said, as it said it. Under it, what that usually is, where a rule of ours knows the message for certain. */
export const problemItem = (p: Problem, go: Goto, why: string | null): HTMLElement => h('li', { 'data-error': String(p.error) }, h('button', { type: 'button', disabled: !p.path || !p.line, onclick: () => go(p.path!, p.line!, p.column ?? 1) },
  h('span', { class: 'cl-problem-text', dir: 'auto', translate: 'no' }, icon(p.error ? 'close' : 'warn'), h('span', { class: 'sr-only' }, `${p.error ? msg('state.error') : msg('panel.warning')}: `), p.message), why ? h('span', { class: 'cl-problem-why' }, why) : null, h('span', { class: 'nt-muted nt-small', translate: 'no' }, [p.path && p.line ? msg('panel.line', { path: p.path, line: p.line }) : p.path ?? '', p.code].filter(Boolean).join(' '))));
