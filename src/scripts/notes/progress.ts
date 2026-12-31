// Progresso: the week, each subject of the course, and everything that was done, from the records of this browser alone. Time is the time of
// the focus sessions; right and wrong are the last answer to each question. A video seen is a video seen: it says nothing of learning.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { dueCards } from '../../lib/notes/cards.ts';
import { weekStart } from '../../lib/study/calendar.ts';
import { dueQuestions } from '../../lib/study/review.ts';
import { history, topicProgress, weekSummary } from '../../lib/study/stats.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { finished } from '../../lib/video/items.ts';
import { countSolved } from '../code/data.ts';
import { h, meter, mount, store, url } from '../study/app.ts';
import { past } from './past.ts';
import { library, onChange } from './store.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-progress]')!;
const FEW = 12;
let all = false;
let more = { cards: 0, due: 0, videos: 0, solved: 0 };

const part = (title: string, ...body: (HTMLElement | null)[]): HTMLElement => h('section', { class: 'ws-part' }, h('h2', {}, title), ...body);

function draw(): void {
  const data = store.read();
  const now = Date.now();
  const did = history(data, QUESTIONS);
  const week = weekSummary(data, now);
  const thisWeek = did.filter((e) => weekStart(e.at) === weekStart(now) && e.kind !== 'session');
  const due = dueQuestions(data.attempts, now).filter((d) => QUESTIONS.some((q) => q.id === d.q)).length;
  if (!did.length && !Object.keys(data.lessons).length && !more.cards && !more.videos && !more.solved) {
    root.replaceChildren(h('div', { class: 'st-panel' }, h('p', {}, msg('progress.empty')), h('div', { class: 'st-row' }, h('a', { class: 'nt-btn nt-solid', href: url('/notes/aulas/aritmetica/') }, msg('progress.firstLesson')), h('a', { class: 'nt-btn', href: url('/notes/desafios/') }, msg('progress.firstChallenge')))));
    return;
  }
  const say = (text: string, href?: string): HTMLElement => h('li', {}, href ? h('a', { href: url(href) }, text) : h('span', {}, text));
  root.replaceChildren(
    part(msg('progress.week'),
      h('p', {}, week.goal ? msg('progress.studiedOf', { studied: week.studied, goal: week.goal }) : msg('progress.studied', { studied: week.studied })),
      week.goal ? meter(msg('progress.weekMeter'), week.studied, week.goal) : null,
      h('ul', { class: 'st-list' },
        week.planned ? say(msg('progress.planned', { done: week.done, count: week.planned }), '/notes/planejamento/') : null,
        thisWeek.length ? say(msg('progress.done', { count: thisWeek.length })) : null,
        due ? say(msg('progress.dueQuestions', { count: due }), '/notes/revisao/') : null,
        more.due ? say(msg('progress.dueCards', { count: more.due }), '/notes/flashcards/') : null)),
    part(msg('progress.course'), h('ul', { class: 'ws-path', 'data-hue': 'matematica' }, topicProgress(data, QUESTIONS, TOPIC_IDS).map((p) => h('li', {},
      h('span', { class: 'nt-muted nt-small' }, `${p.correct}/${p.total}`),
      h('div', {}, h('a', { href: url(`/notes/aulas/${p.topic}/`) }, TOPIC_LABEL[p.topic]), h('p', { class: 'nt-muted nt-small' }, [p.lessonDone ? msg('progress.lessonDone') : data.lessons[p.topic] ? msg('progress.lessonOpen') : msg('progress.lessonNot'), p.minutes ? msg('progress.minutes', { minutes: p.minutes }) : ''].filter(Boolean).join(', '))),
      h('span', { class: 'nt-line', role: 'meter', 'aria-label': msg('workspace.questoesCertasEm', { topic: TOPIC_LABEL[p.topic] }), 'aria-valuemin': '0', 'aria-valuemax': String(p.total), 'aria-valuenow': String(p.correct) }, h('i', { style: `transform:scaleX(${p.correct / p.total})` })))))),
    more.cards || more.videos || more.solved ? part(msg('progress.others'), h('ul', { class: 'st-list' },
      more.cards ? say(msg('progress.cards', { count: more.cards }), '/notes/flashcards/') : null,
      more.videos ? say(msg('progress.videos', { count: more.videos }), '/cursos/?ver=historico') : null,
      more.solved ? say(msg('progress.solved', { count: more.solved }), '/code/') : null)) : h('span', { hidden: true }),
    did.length ? part(msg('workspace.oQueVoceFez'), past(all ? did : did.slice(0, FEW)),
      did.length > FEW && !all ? h('p', {}, h('button', { class: 'nt-btn', type: 'button', onclick: () => { all = true; draw(); root.querySelectorAll<HTMLElement>('section:last-of-type li')[FEW]?.scrollIntoView({ block: 'nearest' }); } }, msg('progress.showAll', { count: did.length }))) : null) : h('span', { hidden: true }),
  );
}

mount(draw);
const count = async () => {
  const lib = await library;
  const cards = await lib.cards();
  more = { cards: cards.length, due: dueCards(cards, Date.now()).length, videos: finished(await lib.items()).size, solved: await countSolved().catch(() => 0) };
  draw();
};
const refresh = () => { count().catch(() => {}); };
refresh();
onChange(refresh);
