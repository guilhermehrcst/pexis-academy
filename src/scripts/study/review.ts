// Revisão: what is due, what was last missed, and which topics ask for attention, with the reason for each.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { dueQuestions, incorrectQuestions, LOW_ACCURACY, topicStates } from '../../lib/study/review.ts';
import type { Question } from '../../lib/study/types.ts';
import { banner, h, store, url } from './app.ts';
import { run as play } from '../notes/player.ts';

const root = document.querySelector<HTMLElement>('[data-review]')!;
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
const known = (list: { q: string }[]): Question[] => list.flatMap((s) => byId.get(s.q) ?? []);

const runner = h('div');
const run = (list: Question[]) => { play(runner, list, { source: 'review', label: (q) => TOPIC_LABEL[q.topic] }); runner.scrollIntoView({ block: 'start' }); };

function render(): void {
  const data = store.read();
  const now = Date.now();
  const due = known(dueQuestions(data.attempts, now));
  const wrong = known(incorrectQuestions(data.attempts));
  const topics = topicStates(data.attempts, QUESTIONS, now)
    .filter((t) => t.due > 0 || t.accuracy < LOW_ACCURACY)
    .sort((a, b) => a.accuracy - b.accuracy || b.daysSince - a.daysSince);
  root.replaceChildren(
    h('div', { class: 'st-grid' },
      h('div', { class: 'st-panel' }, h('h2', {}, `Vencidas: ${due.length}`), h('p', { class: 'st-muted' }, 'Questões que já passaram do intervalo de revisão.'),
        h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'button', disabled: !due.length, onclick: () => run(due) }, 'Revisar vencidas'))),
      h('div', { class: 'st-panel' }, h('h2', {}, `Erradas: ${wrong.length}`), h('p', { class: 'st-muted' }, 'Questões cuja última resposta não estava certa.'),
        h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: !wrong.length, onclick: () => run(wrong) }, 'Refazer erradas')))),
    runner,
    h('section', { class: 'st-section' }, h('h2', {}, 'Assuntos que pedem atenção'),
      topics.length
        ? h('ul', { class: 'st-list' }, topics.map((t) => h('li', {},
            h('a', { href: url(`/notes/aulas/${t.topic}/`) }, TOPIC_LABEL[t.topic]),
            h('span', { class: 'st-muted st-small' }, `${Math.round(t.accuracy * 100)}% de acerto em ${t.answered} ${t.answered === 1 ? 'questão' : 'questões'}; ${t.due} vencida(s); último estudo há ${t.daysSince} dia(s)`))))
        : h('p', { class: 'st-muted' }, data.attempts.length ? 'Nada vencido e nenhum assunto abaixo de 70%.' : 'Responda exercícios para que a revisão tenha no que se basear.')),
  );
  banner();
}

render();
