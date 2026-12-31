// The exercises of PCode that the student gave a day to, for the planner of Notes+ (src/scripts/study/plan.ts), which only asks for
// this when there is one.
import { TASKS } from '../../content/code/tasks.ts';
import type { Done } from '../../lib/code/shelf.ts';
import { intl } from '../../i18n/core.ts';
import { msg as say } from '../../i18n/words/tasks.ts';
import { msg } from '../../i18n/words/notes.ts';
import { h, url } from '../study/app.ts';

export function plannedList(done: readonly Done[]): HTMLElement | null {
  const rows = done.flatMap((d) => { const task = TASKS.find((t) => t.id === d.id); return task && d.day ? [{ task, day: d.day }] : []; }).sort((a, b) => a.day.localeCompare(b.day));
  if (!rows.length) return null;
  return h('section', { class: 'st-section', 'data-planned-code': '' }, h('h2', {}, msg('plan.pcode')), h('ul', { class: 'st-list' }, rows.map(({ task, day }) => {
    const name = say(`${task.id}.title` as Parameters<typeof say>[0]);
    return h('li', {}, h('span', { class: 'st-grow' }, h('strong', {}, name), h('br'), h('span', { class: 'st-muted st-small' }, intl.date(new Date(`${day}T12:00:00`).getTime(), { weekday: 'long', day: 'numeric', month: 'long' }))),
      h('a', { class: 'st-btn', href: `${url('/code/')}#exercicio=${task.id}`, 'aria-label': msg('plan.abrir', { name }) }, msg('plan.abrir2')));
  })));
}
