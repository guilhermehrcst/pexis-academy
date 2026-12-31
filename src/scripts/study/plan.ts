// The planner: the week, its activities, and the ways to change them.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { DAY_NAMES, weekday, weekStart } from '../../lib/study/calendar.ts';
import { generatePlan, moveTask, REASON_TEXT } from '../../lib/study/planner.ts';
import { weekSummary } from '../../lib/study/stats.ts';
import { TOPIC_IDS, type Plan, type PlanTask, type TaskKind } from '../../lib/study/types.ts';
import { h, meter, mount, saveWarning, store, url } from './app.ts';
import { msg } from '../../i18n/words/notes.ts';
import { plannedTasks } from '../code/data.ts';

const root = document.querySelector<HTMLElement>('[data-plan]')!;
const KIND: Record<TaskKind, string> = { lesson: msg('finder.aula'), practice: msg('finder.desafios'), review: msg('finder.revisao') };

/** Changes the current week's plan and redraws, keeping the keyboard where it was. */
function change(edit: (plan: Plan) => Plan, focusKey?: string): void {
  saveWarning(store.update((data) => {
    const start = weekStart(Date.now());
    data.plan = edit(data.plan?.weekStart === start ? data.plan : { weekStart: start, tasks: [] });
  }));
  render();
  if (focusKey) root.querySelector<HTMLElement>(`[data-key="${focusKey}"]`)?.focus();
}

function taskRow(task: PlanTask, first: boolean, last: boolean): HTMLElement {
  const name = `${KIND[task.kind]}: ${TOPIC_LABEL[task.topic]}`;
  const move = (by: -1 | 1) => h('button', { class: 'st-btn st-icon', type: 'button', disabled: by === -1 ? first : last, 'data-key': `${by}-${task.id}`, 'aria-label': msg(by === -1 ? 'plan.up' : 'plan.down', { name }), onclick: () => change((p) => moveTask(p, task.id, { by }), `${by}-${task.id}`) }, by === -1 ? '↑' : '↓');
  return h('li', { 'data-hue': 'matematica' },
    h('label', { class: 'st-check st-grow' },
      h('input', { type: 'checkbox', checked: task.doneAt !== null, 'data-key': `done-${task.id}`, onchange: (e: Event) => {
        const done = (e.target as HTMLInputElement).checked;
        change((p) => ({ ...p, tasks: p.tasks.map((t) => (t.id === task.id ? { ...t, doneAt: done ? Date.now() : null } : t)) }), `done-${task.id}`);
      } }),
      h('span', {}, h('strong', {}, name), h('br'), h('span', { class: 'st-muted st-small' }, `${msg('plan.minutes', { minutes: task.minutes })} ${REASON_TEXT[task.reason]}`))),
    h('div', { class: 'st-row' },
      h('a', { class: 'st-btn', href: task.kind === 'practice' ? `${url('/notes/desafios/')}?assunto=${task.topic}` : url(task.kind === 'review' ? '/notes/revisao/' : `/notes/aulas/${task.topic}/`), 'aria-label': msg('plan.abrir', { name }) }, msg('plan.abrir2')),
      h('select', { 'aria-label': msg('plan.diaDe', { name }), 'data-key': `day-${task.id}`, onchange: (e: Event) => change((p) => moveTask(p, task.id, { day: Number((e.target as HTMLSelectElement).value) }), `day-${task.id}`) },
        DAY_NAMES.map((d, i) => h('option', { value: String(i), selected: i === task.day }, d))),
      move(-1), move(1),
      h('button', { class: 'st-btn st-icon st-danger', type: 'button', 'aria-label': msg('plan.remover', { name }), onclick: () => change((p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== task.id) })) }, '×')));
}

function addForm(): HTMLElement {
  const topic = h('select', {}, TOPIC_IDS.map((t) => h('option', { value: t }, TOPIC_LABEL[t])));
  const kind = h('select', {}, (Object.keys(KIND) as TaskKind[]).map((k) => h('option', { value: k }, KIND[k])));
  const day = h('select', {}, DAY_NAMES.map((d, i) => h('option', { value: String(i), selected: i === weekday(Date.now()) }, d)));
  const minutes = h('input', { type: 'number', min: '5', max: '600', step: '5', value: '30', required: true });
  return h('form', { class: 'st-panel', onsubmit: (e: Event) => {
    e.preventDefault();
    const value = Math.round(Number(minutes.value));
    if (!(value >= 5 && value <= 600)) return;
    change((p) => ({ ...p, tasks: [...p.tasks, { id: `m${Date.now()}`, day: Number(day.value), topic: topic.value as PlanTask['topic'], kind: kind.value as TaskKind, minutes: value, reason: 'manual' as const, doneAt: null }].sort((a, b) => a.day - b.day) }));
  } },
    h('h2', {}, msg('plan.adicionarAtividade')),
    h('div', { class: 'st-row' },
      h('label', { class: 'st-field' }, h('span', {}, msg('focus.assunto')), topic),
      h('label', { class: 'st-field' }, h('span', {}, msg('plan.tipo')), kind),
      h('label', { class: 'st-field' }, h('span', {}, msg('plan.dia')), day),
      h('label', { class: 'st-field' }, h('span', {}, msg('plan.minutos')), minutes),
      h('button', { class: 'st-btn st-primary', type: 'submit' }, msg('plan.adicionar'))));
}

/** Exercises of PCode with a day. They stay in the store of PCode; here they are only read. */
let code: HTMLElement | null = null;

function render(): void {
  const data = store.read();
  const now = Date.now();
  if (!data.profile) {
    root.replaceChildren(h('div', { class: 'st-panel' }, h('p', {}, msg('plan.paraMontarOPlanoDiga')), h('div', { class: 'st-row' }, h('a', { class: 'st-btn st-primary', href: url('/notes/comecar/') }, msg('plan.personalizarMeusEstudos')))), code ?? '');
    return;
  }
  const current = data.plan?.weekStart === weekStart(now) ? data.plan : null;
  const week = weekSummary(data, now);
  root.replaceChildren(
    h('div', { class: 'st-panel' },
      h('h2', {}, msg('plan.metaDaSemana')),
      h('p', {}, msg('plan.deMinEstudadosEmSessoes', { studied: week.studied, goal: week.goal, done: week.done, planned: week.planned })),
      meter(msg('plan.tempoEstudadoEmRelacaoA'), week.studied, week.goal),
      h('div', { class: 'st-row' },
        h('button', { class: 'st-btn st-primary', type: 'button', 'data-key': 'generate', onclick: () => change(() => generatePlan(store.read(), QUESTIONS, Date.now()), 'generate') }, current?.tasks.length ? msg('plan.refazerOQueFalta') : msg('plan.gerarPlanoDaSemana')),
        h('a', { class: 'st-btn', href: url('/notes/comecar/') }, msg('plan.mudarObjetivoOuHorarios')),
        h('a', { class: 'st-btn', href: url('/notes/foco/') }, msg('plan.registrarTempoDeEstudo')))),
    ...DAY_NAMES.flatMap((dayName, day) => {
      const tasks = current?.tasks.filter((t) => t.day === day) ?? [];
      if (!tasks.length) return [];
      return [h('section', { class: 'st-section' }, h('h2', {}, day === weekday(now) ? msg('plan.today', { day: dayName }) : dayName),
        h('ul', { class: 'st-list' }, tasks.map((t, i) => taskRow(t, i === 0, i === tasks.length - 1))))];
    }),
    current?.tasks.length ? h('span') : h('p', { class: 'st-muted' }, msg('plan.nenhumaAtividadeNestaSemana')),
    code ?? '',
    addForm(),
  );
}

mount(render);
void plannedTasks().then(async (list) => { if (!list.length) return; code = (await import('../code/planned.ts')).plannedList(list); render(); }).catch(() => { /* the plan of the week is complete without them */ });
