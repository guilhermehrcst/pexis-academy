// Desafios: the bank by subject. It proposes the easiest one not solved yet; the student may choose any path.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { nextChallenge } from '../../lib/notes/sim.ts';
import { incorrectQuestions } from '../../lib/study/review.ts';
import { TOPIC_IDS, type Question, type TopicId } from '../../lib/study/types.ts';
import { h, mount, store } from '../study/app.ts';
import { player } from './player.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-challenges]')!;
const topics = document.querySelector<HTMLElement>('[data-topics]')!;
const form = document.querySelector<HTMLFormElement>('[data-filter]')!;
const asked = new URLSearchParams(location.search).get('assunto');
let topic: TopicId | null = TOPIC_IDS.find((t) => t === asked) ?? null;
/** Seen in this visit: "another" never brings the same one back at once. */
let skipped = new Set<string>();

const solved = () => new Set(store.read().attempts.filter((a) => a.correct).map((a) => a.q));
const buttons = [null, ...TOPIC_IDS].map((t) => {
  const count = h('span');
  const button = h('button', { type: 'button', onclick: () => { topic = t; skipped = new Set(); mark(); show(true); } }, h('span', {}, t ? TOPIC_LABEL[t] : msg('challenges.todosOsAssuntos')), count);
  return { t, button, count };
});
topics.replaceChildren(...buttons.map((b) => h('li', {}, b.button)));

function mark(): void {
  const ok = solved();
  for (const { t, button, count } of buttons) {
    const bank = QUESTIONS.filter((q) => !t || q.topic === t);
    button.setAttribute('aria-pressed', String(t === topic));
    count.textContent = msg('challenges.of', { done: bank.filter((q) => ok.has(q.id)).length, total: bank.length });
    count.setAttribute('aria-label', msg('challenges.solved', { done: count.textContent }));
    // On a narrow screen the subjects are a strip: the chosen one is brought to its middle.
    if (t === topic) topics.scrollLeft += button.getBoundingClientRect().left + button.offsetWidth / 2 - topics.getBoundingClientRect().left - topics.clientWidth / 2;
  }
}

function show(focus: boolean): void {
  const fields = new FormData(form);
  const level = Number(fields.get('nivel'));
  const missed = fields.has('erradas') ? new Set(incorrectQuestions(store.read().attempts).map((q) => q.q)) : null;
  const list = QUESTIONS.filter((q) => (!topic || q.topic === topic) && (!level || q.difficulty === level) && (!missed || missed.has(q.id)));
  const fresh = list.filter((q) => !skipped.has(q.id));
  const question: Question | null = missed ? fresh[0] ?? null : nextChallenge(fresh, solved()) ?? fresh.find((q) => solved().has(q.id)) ?? null;
  if (!question) {
    const again = list.length > 0;
    root.replaceChildren(h('div', { class: 'ws-say', tabindex: '-1' }, h('h2', {}, again ? msg('challenges.vocePassouPorTodosDeste') : msg('challenges.nenhumDesafioNesteFiltro')),
      h('p', { class: 'nt-muted' }, missed && !again ? msg('challenges.voceNaoTemErrosPendentes') : msg('challenges.escolhaOutroAssuntoOuOutra')),
      again ? h('button', { class: 'nt-btn', type: 'button', onclick: () => { skipped = new Set(); show(true); } }, msg('challenges.recomecar')) : null));
    if (focus) root.querySelector<HTMLElement>('[tabindex]')!.focus();
    return;
  }
  const other = h('button', { class: 'nt-btn nt-quiet', type: 'button', onclick: () => { skipped.add(question.id); show(true); } }, msg('challenges.trocarDeDesafio'));
  const holder = h('div');
  root.replaceChildren(holder, other);
  player(holder, question, {
    source: missed ? 'review' : 'practice', label: (q) => TOPIC_LABEL[q.topic],
    place: () => (solved().has(question.id) ? msg('challenges.jaResolvido') : ''),
    next: { label: msg('challenges.proximoDesafio'), run: () => { skipped.add(question.id); show(true); } },
    recorded: () => { mark(); other.hidden = true; },
  }, focus);
}

form.hidden = false;
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('change', () => { skipped = new Set(); show(false); });
mount(mark);
show(false);
