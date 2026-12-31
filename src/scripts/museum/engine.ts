// The Difference Engine as columns of figure wheels. A wheel turns forward, never back, as they did.
import { TABLES, turn, type TableId } from '../../lib/museum/difference.ts';
import { msg } from '../../i18n/words/museum.ts';
import { intl } from '../../i18n/core.ts';
import { h } from '../study/app.ts';
import type { Model } from './rooms.ts';

const DIGITS = 5;
const LAST = 10 ** DIGITS - 1;
export function start(room: HTMLElement): Model {
  const root = room.querySelector<HTMLElement>('[data-engine]')!;
  const $ = <T extends HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const [wheels, lines, now, paper] = [$('[data-wheels]'), $('[data-lines]'), $('[data-now]'), $('[data-paper]')];
  let table: TableId = 'triangles', columns: number[] = [], line = 1, slipped = false, turned: { el: HTMLElement; at: number }[][] = [];

  /** Units at the bottom, as in the engraving. */
  function build(): void {
    turned = columns.map(() => []);
    wheels.replaceChildren(...columns.map((_, c) => h('div', { class: 'mu-column' },
      h('span', {}, c === 0 ? msg('engine.result') : msg('engine.difference', { count: c })),
      ...Array.from({ length: DIGITS }, () => {
        const el = h('div', { class: 'mu-wheel' }, ...Array.from({ length: 10 }, (_x, n) => h('i', { style: `--n: ${n}` }, n)));
        turned[c]!.unshift({ el, at: 0 });
        return el;
      }))));
  }
  function set(): void {
    columns.forEach((value, c) => turned[c]!.forEach((wheel, place) => {
      const digit = Math.floor(value / 10 ** place) % 10;
      wheel.at += (digit - (wheel.at % 10) + 10) % 10;
      wheel.el.style.setProperty('--at', String(wheel.at));
    }));
  }
  function write(): void {
    const right = TABLES[table].of(line);
    const got = columns[0]!;
    lines.append(h('tr', got === right ? {} : { 'data-wrong': '' }, h('th', { scope: 'row' }, intl.number(line)), h('td', {}, intl.number(got)), h('td', {}, intl.number(right))));
    paper.scrollTop = paper.scrollHeight;
    now.textContent = `${msg('engine.line')} ${intl.number(line)}: ${intl.number(got)}`;
    $('[data-spoiled]').hidden = !slipped;
  }
  function restart(): void {
    const changed = columns.length !== TABLES[table].start.length;
    columns = [...TABLES[table].start]; line = 1; slipped = false;
    if (changed) build();
    lines.replaceChildren();
    set(); write(); limit();
  }
  function limit(): void { const full = turn(columns)[0]! > LAST; for (const b of root.querySelectorAll<HTMLButtonElement>('[data-turn], [data-slip]')) b.disabled = full; }
  function go(times: number, slip = false): void {
    for (let i = 0; i < times && turn(columns)[0]! <= LAST; i++) { columns = turn(columns); if (slip) { columns[0]!++; slipped = true; } line++; write(); }
    set(); limit();
  }
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (b?.dataset['turn']) go(Number(b.dataset['turn'])); else if (b?.matches('[data-slip]')) go(1, true); else if (b?.matches('[data-restart]')) restart();
  });
  $('[data-table]').addEventListener('change', (e) => { const v = (e.target as HTMLSelectElement).value; if (Object.hasOwn(TABLES, v)) { table = v as TableId; restart(); } });
  $('[data-still]').hidden = true;
  $('[data-desk]').hidden = false;
  restart();
  return { seen: () => {} };
}
