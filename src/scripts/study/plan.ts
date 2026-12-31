// The planner: the week, its activities, and the ways to change them.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { DAY_NAMES, weekday, weekStart } from '../../lib/study/calendar.ts';
import { generatePlan, moveTask, REASON_TEXT } from '../../lib/study/planner.ts';
import { weekSummary } from '../../lib/study/stats.ts';
import { TOPIC_IDS, type Plan, type PlanTask, type TaskKind } from '../../lib/study/types.ts';
import { h, meter, mount, saveWarning, store, url } from './app.ts';

const root = document.querySelector<HTMLElement>('[data-plan]')!;
const KIND: Record<TaskKind, string> = { lesson: 'Aula', practice: 'Desafios', review: 'Revisão' };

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
  const move = (by: -1 | 1) => h('button', { class: 'st-btn st-icon', type: 'button', disabled: by === -1 ? first : last, 'data-key': `${by}-${task.id}`, 'aria-label': `${by === -1 ? 'Subir' : 'Descer'} ${name}`, onclick: () => change((p) => moveTask(p, task.id, { by }), `${by}-${task.id}`) }, by === -1 ? '↑' : '↓');
  return h('li', { 'data-hue': 'matematica' },
    h('label', { class: 'st-check st-grow' },
      h('input', { type: 'checkbox', checked: task.doneAt !== null, 'data-key': `done-${task.id}`, onchange: (e: Event) => {
        const done = (e.target as HTMLInputElement).checked;
        change((p) => ({ ...p, tasks: p.tasks.map((t) => (t.id === task.id ? { ...t, doneAt: done ? Date.now() : null } : t)) }), `done-${task.id}`);
      } }),
      h('span', {}, h('strong', {}, name), h('br'), h('span', { class: 'st-muted st-small' }, `${task.minutes} min. ${REASON_TEXT[task.reason]}`))),
    h('div', { class: 'st-row' },
      h('a', { class: 'st-btn', href: task.kind === 'practice' ? `${url('/notes/desafios/')}?assunto=${task.topic}` : url(task.kind === 'review' ? '/notes/revisao/' : `/notes/aulas/${task.topic}/`), 'aria-label': `Abrir ${name}` }, 'Abrir'),
      h('select', { 'aria-label': `Dia de ${name}`, 'data-key': `day-${task.id}`, onchange: (e: Event) => change((p) => moveTask(p, task.id, { day: Number((e.target as HTMLSelectElement).value) }), `day-${task.id}`) },
        DAY_NAMES.map((d, i) => h('option', { value: String(i), selected: i === task.day }, d))),
      move(-1), move(1),
      h('button', { class: 'st-btn st-icon st-danger', type: 'button', 'aria-label': `Remover ${name}`, onclick: () => change((p) => ({ ...p, tasks: p.tasks.filter((t) => t.id !== task.id) })) }, '×')));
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
    h('h2', {}, 'Adicionar atividade'),
    h('div', { class: 'st-row' },
      h('label', { class: 'st-field' }, h('span', {}, 'Assunto'), topic),
      h('label', { class: 'st-field' }, h('span', {}, 'Tipo'), kind),
      h('label', { class: 'st-field' }, h('span', {}, 'Dia'), day),
      h('label', { class: 'st-field' }, h('span', {}, 'Minutos'), minutes),
      h('button', { class: 'st-btn st-primary', type: 'submit' }, 'Adicionar')));
}

function render(): void {
  const data = store.read();
  const now = Date.now();
  if (!data.profile) {
    root.replaceChildren(h('div', { class: 'st-panel' }, h('p', {}, 'Para montar o plano, diga primeiro seu objetivo e o tempo disponível.'), h('div', { class: 'st-row' }, h('a', { class: 'st-btn st-primary', href: url('/notes/comecar/') }, 'Personalizar meus estudos'))));
    return;
  }
  const current = data.plan?.weekStart === weekStart(now) ? data.plan : null;
  const week = weekSummary(data, now);
  root.replaceChildren(
    h('div', { class: 'st-panel' },
      h('h2', {}, 'Meta da semana'),
      h('p', {}, `${week.studied} de ${week.goal} min estudados em sessões de foco. ${week.done} de ${week.planned} atividades concluídas.`),
      meter('Tempo estudado em relação à meta semanal', week.studied, week.goal),
      h('div', { class: 'st-row' },
        h('button', { class: 'st-btn st-primary', type: 'button', 'data-key': 'generate', onclick: () => change(() => generatePlan(store.read(), QUESTIONS, Date.now()), 'generate') }, current?.tasks.length ? 'Refazer o que falta' : 'Gerar plano da semana'),
        h('a', { class: 'st-btn', href: url('/notes/comecar/') }, 'Mudar objetivo ou horários'),
        h('a', { class: 'st-btn', href: url('/notes/foco/') }, 'Registrar tempo de estudo'))),
    ...DAY_NAMES.flatMap((dayName, day) => {
      const tasks = current?.tasks.filter((t) => t.day === day) ?? [];
      if (!tasks.length) return [];
      return [h('section', { class: 'st-section' }, h('h2', {}, day === weekday(now) ? `${dayName} (hoje)` : dayName),
        h('ul', { class: 'st-list' }, tasks.map((t, i) => taskRow(t, i === 0, i === tasks.length - 1))))];
    }),
    current?.tasks.length ? h('span') : h('p', { class: 'st-muted' }, 'Nenhuma atividade nesta semana.'),
    addForm(),
  );
}

mount(render);
