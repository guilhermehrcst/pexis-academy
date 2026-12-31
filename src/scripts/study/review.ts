// Revisão: what is due, what was last missed, and which topics ask for attention, with the reason for each.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { dueQuestions, incorrectQuestions, LOW_ACCURACY, topicStates } from '../../lib/study/review.ts';
import type { Question } from '../../lib/study/types.ts';
import { dueCards } from '../../lib/notes/cards.ts';
import { library, onChange } from '../notes/store.ts';
import { banner, h, store, url } from './app.ts';
import { run as play } from '../notes/player.ts';
import { msg } from '../../i18n/words/notes.ts';
import { intl } from '../../i18n/core.ts';

const root = document.querySelector<HTMLElement>('[data-review]')!;
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
const known = (list: { q: string }[]): Question[] => list.flatMap((s) => byId.get(s.q) ?? []);

const runner = h('div');
const run = (list: Question[]) => { play(runner, list, { source: 'review', label: (q) => TOPIC_LABEL[q.topic] }); runner.scrollIntoView({ block: 'start' }); };

/** The student's own cards due today: they are answered in Flashcards. */
let cards = 0;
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
      h('div', { class: 'st-panel' }, h('h2', {}, msg('review.vencidas', { count: due.length })), h('p', { class: 'st-muted' }, msg('review.questoesQueJaPassaramDo')),
        h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'button', disabled: !due.length, onclick: () => run(due) }, msg('review.revisarVencidas')))),
      h('div', { class: 'st-panel' }, h('h2', {}, msg('review.erradas', { count: wrong.length })), h('p', { class: 'st-muted' }, msg('review.questoesCujaUltimaRespostaNao')),
        h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: !wrong.length, onclick: () => run(wrong) }, msg('review.refazerErradas')))),
      cards ? h('div', { class: 'st-panel' }, h('h2', {}, msg('review.cards', { count: cards })), h('p', { class: 'st-muted' }, msg('review.cardsWhat')),
        h('div', { class: 'st-row' }, h('a', { class: 'st-btn', href: url('/notes/flashcards/') }, msg('review.openCards')))) : null),
    runner,
    h('section', { class: 'st-section' }, h('h2', {}, msg('review.assuntosQuePedemAtencao')),
      topics.length
        ? h('ul', { class: 'st-list' }, topics.map((t) => h('li', {},
            h('a', { href: url(`/notes/aulas/${t.topic}/`) }, TOPIC_LABEL[t.topic]),
            h('span', { class: 'st-muted st-small' }, `${msg('review.accuracy', { share: intl.number(t.accuracy, { style: 'percent' }), count: t.answered })}; ${msg('review.due', { count: t.due })}; ${msg('review.daysSince', { count: t.daysSince })}`))))
        : h('p', { class: 'st-muted' }, data.attempts.length ? msg('review.nadaVencidoENenhumAssunto') : msg('review.respondaExerciciosParaQueA'))),
  );
  banner();
}

render();
const readCards = async () => { const now = dueCards(await (await library).cards(), Date.now()).length; if (now !== cards) { cards = now; render(); } };
const refresh = () => { readCards().catch(() => {}); };
refresh();
onChange(refresh);
