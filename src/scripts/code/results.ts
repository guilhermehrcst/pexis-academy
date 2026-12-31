// What a run gives back: the console (everything, in the order it came), the output (what the program wrote, its tables and charts) and
// the problems. Text from a program is only ever put in as text.
import type { Cell, Chart, Problem, Said } from '../../lib/code/protocol.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { s } from '../notes/dom.ts';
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

const nice = (span: number): number => { const p = 10 ** Math.floor(Math.log10(span)); const f = span / p; return (f > 5 ? 10 : f > 2 ? 5 : f > 1 ? 2 : 1) * p; };
/** Drawn here from numbers: a program sends values, never a picture or markup. */
export function chart({ kind, x, y, title }: Chart): HTMLElement {
  const [W, H, L, B, T] = [560, 280, 56, 36, 12];
  let [least, most] = [Math.min(...y), Math.max(...y)];
  if (kind === 'bars') { least = Math.min(0, least); most = Math.max(0, most); }
  if (least === most) { least -= 1; most += 1; }
  const step = nice((most - least) / 5);
  const [low, high] = [Math.floor(least / step) * step, Math.ceil(most / step) * step];
  const numeric = kind !== 'bars' && x.every((v) => typeof v === 'number');
  const xs = numeric ? (x as number[]) : x.map((_, i) => i);
  const [x0, x1] = numeric ? [Math.min(...xs), Math.max(...xs)] : [-0.5, xs.length - 0.5];
  const px = (v: number): number => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - 12);
  const py = (v: number): number => T + (1 - (v - low) / (high - low)) * (H - T - B);
  const words = (v: number | string): string => (typeof v === 'number' ? intl.number(v, { maximumFractionDigits: 4 }) : v.length > 12 ? `${v.slice(0, 11)}…` : v);
  const every = Math.max(1, Math.ceil(xs.length / 10));
  const ticks = numeric ? Array.from({ length: 6 }, (_, i) => x0 + ((x1 - x0) * i) / 5) : [];
  const box = s('svg', { class: 'cl-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${title ? `${title}. ` : ''}${msg('panel.chartOf', { count: y.length, least: words(Math.min(...y)), most: words(Math.max(...y)) })}` });
  for (let v = low; v <= high + step / 2; v += step) box.append(s('path', { class: 'cl-grid', d: `M${L} ${py(v)}H${W - 12}` }), s('text', { x: L - 8, y: py(v) + 4, 'text-anchor': 'end' }, words(Number(v.toPrecision(12)))));
  if (numeric) for (const v of ticks) box.append(s('text', { x: px(v), y: H - 12, 'text-anchor': 'middle' }, words(Number(v.toPrecision(4)))));
  else x.forEach((v, i) => { if (i % every === 0) box.append(s('text', { x: px(i), y: H - 12, 'text-anchor': 'middle' }, words(v))); });
  if (kind === 'bars') { const w = Math.min(56, ((W - L - 12) / xs.length) * 0.7); y.forEach((v, i) => box.append(s('rect', { class: 'cl-bar', x: px(i) - w / 2, y: Math.min(py(v), py(0)), width: w, height: Math.abs(py(v) - py(0)), rx: 2 }, s('title', {}, `${words(x[i]!)}: ${words(v)}`)))); }
  else if (kind === 'line') box.append(s('path', { class: 'cl-line', d: y.map((v, i) => `${i ? 'L' : 'M'}${px(xs[i]!).toFixed(2)} ${py(v).toFixed(2)}`).join('') }));
  else y.forEach((v, i) => box.append(s('circle', { class: 'cl-point', cx: px(xs[i]!), cy: py(v), r: 3.5 })));
  return h('figure', {}, title ? h('figcaption', {}, title) : null, box);
}

export interface Log { el: HTMLElement; write(kind: 'out' | 'err' | 'echo' | 'note', text: string): void; block(el: HTMLElement): void; clear(): void; /** What is there is folded under a title, and what comes next starts clean. */ fold(title: string): void; text(): string; empty(): boolean }
/** Lines arrive in thousands: they are joined and put on the page once a frame, and the oldest leave. */
export function log(empty: string, go: Goto): Log {
  const body = h('div', { class: 'cl-log-body', translate: 'no' });
  const hollow = h('p', { class: 'cl-hollow' }, empty);
  const cut = h('p', { class: 'nt-muted nt-small', hidden: true }, msg('panel.cut'));
  const before = h('div', { class: 'cl-log-past' });
  const el = h('div', { class: 'cl-log', tabindex: '0' }, before, hollow, cut, body);
  let waiting: [string, string][] = [];
  let frame = 0;
  let size = 0;
  let last: HTMLElement | null = null;
  const flush = (): void => {
    frame = 0;
    const low = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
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
    if (low) el.scrollTop = el.scrollHeight;
  };
  const wake = (): void => { hollow.hidden = true; frame ||= requestAnimationFrame(flush); };
  return {
    el,
    write(kind, text) { const end = waiting.at(-1); if (end && end[0] === kind && kind !== 'err') end[1] += text; else waiting.push([kind, text]); wake(); },
    block(node) { cancelAnimationFrame(frame); flush(); hollow.hidden = true; last = null; body.append(node); appear(node); },
    fold(title) {
      if (frame) { cancelAnimationFrame(frame); flush(); }
      if (body.firstChild) {
        before.append(h('details', {}, h('summary', {}, title), h('div', { class: 'cl-log-body', translate: 'no' }, body.innerText.slice(-20_000))));
        while (before.children.length > 20) before.firstChild!.remove();
      }
      body.replaceChildren(); size = 0; last = null; cut.hidden = true;
    },
    clear() { before.replaceChildren(); waiting = []; cancelAnimationFrame(frame); frame = 0; body.replaceChildren(); size = 0; last = null; hollow.hidden = false; cut.hidden = true; },
    text: () => { if (frame) { cancelAnimationFrame(frame); flush(); } return body.innerText; },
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
export const problemItem = (p: Problem, go: Goto): HTMLElement => h('li', { 'data-error': p.error }, h('button', { type: 'button', disabled: !p.path || !p.line, onclick: () => go(p.path!, p.line!, p.column ?? 1) },
  h('span', { class: 'cl-problem-text', dir: 'auto' }, p.message), h('span', { class: 'nt-muted nt-small', translate: 'no' }, [p.path && p.line ? msg('panel.line', { path: p.path, line: p.line }) : p.path ?? '', p.code].filter(Boolean).join(' '))));
