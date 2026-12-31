// The workspace: what to do now first, then the week, then what was written. Only what this browser recorded.
import { lessonOf, QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { hueOf } from '../../lib/notes/hue.ts';
import { pageTitle, type Page } from '../../lib/notes/model.ts';
import { nextChallenge } from '../../lib/notes/sim.ts';
import type { TracoId } from '../../lib/notes/traco.ts';
import { DAY_NAMES, weekday, weekStart } from '../../lib/study/calendar.ts';
import { dueQuestions } from '../../lib/study/review.ts';
import { continueLesson, history, topicProgress, weekSummary, type HistoryEntry } from '../../lib/study/stats.ts';
import { TOPIC_IDS, type TopicId } from '../../lib/study/types.ts';
import { dateTime, h, mount, store, url } from '../study/app.ts';
import { player } from './player.ts';
import { library, onChange } from './store.ts';
import { drawOn, liveTraco } from './traco.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-workspace]')!;
const say = document.querySelector<HTMLElement>('[data-say]')!;
const svg = document.querySelector<SVGSVGElement>('[data-traco]')!;
const materials = new Map([...document.querySelectorAll<HTMLTemplateElement>('template[data-material]')].map((t) => [t.dataset['material']!, { title: t.dataset['title']!, href: t.dataset['href']! }]));
const art = liveTraco(svg);
const lesson = (t: TopicId) => url(`/notes/aulas/${t}/`);
const link = (href: string, text: string) => h('a', { href: url(href) }, text);

const part = (title: string, aside: Node | null, ...body: (Node | null)[]) => h('section', { class: 'ws-part' }, h('header', {}, h('h2', {}, title), aside), ...body);

function open(): void {
  const data = store.read();
  const now = Date.now();
  const topics = data.profile?.topics ?? [...TOPIC_IDS];
  const next = continueLesson(data, topics);
  const started = next !== null && data.lessons[next] !== undefined;
  const due = dueQuestions(data.attempts, now).filter((d) => QUESTIONS.some((q) => q.id === d.q)).length;
  const any = data.profile || Object.keys(data.lessons).length || data.attempts.length;
  const heading = say.querySelector('h1')!;
  const text = say.querySelector<HTMLElement>('[data-say-text]')!;
  const actions = say.querySelector<HTMLElement>('[data-say-actions]')!;
  if (!any) return;
  heading.textContent = next ? (started ? msg('workspace.continueEm', { topic: TOPIC_LABEL[next] }) : msg('workspace.aProximaAulaE', { topic: TOPIC_LABEL[next] })) : msg('workspace.voceConcluiuTodasAsAulas');
  text.textContent = next ? lessonOf(next).summary : msg('workspace.agoraValeManterVivoRevise');
  actions.replaceChildren(...[next ? h('a', { class: 'nt-btn nt-solid', href: lesson(next) }, started ? msg('workspace.voltarAAula') : msg('workspace.abrirAAula')) : h('a', { class: 'nt-btn nt-solid', href: url('/notes/simulado/') }, msg('workspace.fazerUmSimulado')),
    due ? h('a', { class: 'nt-btn', href: url('/notes/revisao/') }, msg('workspace.review', { count: due })) : null].filter((v) => v !== null));
  const shape: TracoId = next ?? 'desafio';
  art.to(shape);
}

const describe = (e: HistoryEntry): string => {
  const topic = e.topic ? TOPIC_LABEL[e.topic] : '';
  if (e.kind === 'lesson') return msg('workspace.aulaConcluida', { topic });
  if (e.kind === 'session') return msg('workspace.sessaoDeMin', { minutes: e.minutes, n: topic ? `: ${topic}` : '' });
  if (e.kind === 'exam') return msg('workspace.simuladoDeCertas', { correct: e.correct, total: e.total });
  return msg('workspace.exerciciosDeDeCertas', { topic, correct: e.correct, total: e.total });
};

function week(): HTMLElement {
  const data = store.read();
  const now = Date.now();
  const plan = data.plan?.weekStart === weekStart(now) ? data.plan : null;
  const { studied, goal } = weekSummary(data, now);
  if (!data.profile) return part(msg('workspace.suaSemana'), null, h('p', { class: 'nt-muted' }, msg('workspace.digaQuantoTempoVoceTem')), h('div', { class: 'nt-row' }, h('a', { class: 'nt-btn', href: url('/notes/comecar/') }, msg('workspace.montarMinhaSemana'))));
  return part(msg('workspace.suaSemana'), h('span', { class: 'nt-muted' }, msg('workspace.deMinDeFoco', { studied, goal })),
    plan ? h('ol', { class: 'ws-week', role: 'list' }, DAY_NAMES.map((name, day) => h('li', { 'data-today': day === weekday(now) }, h('h3', {}, name, day === weekday(now) ? h('span', { class: 'sr-only' }, ` ${msg('workspace.today')}`) : null),
      h('div', {}, plan.tasks.filter((t) => t.day === day).map((t) => h('a', { href: t.kind === 'review' ? url('/notes/revisao/') : t.kind === 'practice' ? `${url('/notes/desafios/')}?assunto=${t.topic}` : lesson(t.topic), 'data-hue': 'matematica', 'data-done': t.doneAt !== null }, `${{ lesson: msg('finder.aula'), practice: msg('finder.desafios'), review: msg('finder.revisao') }[t.kind]}: ${TOPIC_LABEL[t.topic]}`, t.doneAt !== null ? h('span', { class: 'sr-only' }, ` ${msg('workspace.done')}`) : null)))))) : h('p', { class: 'nt-muted' }, msg('workspace.aindaNaoHaPlanoPara')),
    h('p', {}, link('/notes/planejamento/', plan ? msg('workspace.ajustarASemana') : msg('workspace.montarOPlanoDestaSemana'))));
}

const challenge = h('div');
/** The challenge stays while other tabs change the rest of the page. */
function drawChallenge(focus = false): void {
  const data = store.read();
  const q = nextChallenge(QUESTIONS.filter((x) => (data.profile?.topics ?? TOPIC_IDS).includes(x.topic)), new Set(data.attempts.filter((a) => a.correct).map((a) => a.q)));
  if (q) player(challenge, q, { source: 'practice', label: (x) => TOPIC_LABEL[x.topic], next: { label: msg('workspace.outroDesafio'), run: () => drawChallenge(true) } }, focus);
  else challenge.replaceChildren(h('p', {}, `${msg('workspace.allSolved')} `, link('/notes/simulado/', msg('workspace.queTalUmSimulado'))));
}

let pages: Page[] = [];
function draw(): void {
  open();
  const data = store.read();
  const progress = topicProgress(data, QUESTIONS, data.profile?.topics ?? [...TOPIC_IDS]).filter((p) => p.answered || p.lessonDone || data.lessons[p.topic]);
  const past = history(data, QUESTIONS).slice(0, 5);
  const kept = [...data.favorites.lessons.map((t) => h('li', {}, h('a', { href: lesson(t) }, h('strong', {}, TOPIC_LABEL[t]), h('span', {}, msg('finder.aula'))))),
    ...data.favorites.resources.flatMap((id) => { const m = materials.get(id); return m ? [h('li', {}, h('a', { href: m.href, target: '_blank', rel: 'noopener noreferrer' }, h('strong', {}, m.title), h('span', {}, msg('workspace.materialExternoAbreEmNova'))))] : []; })];
  root.replaceChildren(
    week(),
    h('div', { class: 'ws-cols' },
      part(msg('workspace.umDesafioParaAgora'), link('/notes/desafios/', msg('workspace.todosOsDesafios')), challenge),
      part(msg('finder.anotacoes'), link('/notes/anotacoes/', msg('workspace.todasAsPaginas')), pages.length
        ? h('ul', { class: 'ws-notes' }, pages.map((n) => h('li', {}, h('a', { href: `${url('/notes/anotacoes/')}#${n.id}`, 'data-hue': hueOf(n) }, h('i', { class: 'ws-cover', 'data-kind': n.kind, 'aria-hidden': 'true' }), h('strong', {}, pageTitle(n)), h('span', {}, n.excerpt.slice(0, 90))))))
        : h('p', { class: 'nt-muted' }, msg('workspace.oQueVoceEscreverNas')))),
    ...(progress.length ? [part(msg('workspace.emAndamento'), link('/notes/cursos/matematica/', msg('workspace.oCursoDeMatematica')), h('ul', { class: 'ws-path', 'data-hue': 'matematica' }, progress.map((p) => h('li', {},
      h('span', { class: 'nt-muted nt-small' }, `${p.correct}/${p.total}`), h('a', { href: lesson(p.topic) }, TOPIC_LABEL[p.topic]),
      h('span', { class: 'nt-line', role: 'meter', 'aria-label': msg('workspace.questoesCertasEm', { topic: TOPIC_LABEL[p.topic] }), 'aria-valuemin': '0', 'aria-valuemax': String(p.total), 'aria-valuenow': String(p.correct) }, h('i', { style: `transform:scaleX(${p.correct / p.total})` }))))))] : []),
    ...(kept.length ? [part(msg('workspace.favoritos'), null, h('ul', { class: 'ws-notes' }, kept))] : []),
    ...(past.length ? [part(msg('workspace.oQueVoceFez'), null, h('ul', { class: 'st-list' }, past.map((e) => h('li', {}, e.kind === 'exam' ? link('/notes/simulado/', describe(e)) : h('span', {}, describe(e)), h('span', { class: 'nt-muted nt-small' }, dateTime(e.at))))))] : []));
}

drawChallenge();
mount(draw);
const readPages = async () => { pages = (await (await library).pages()).filter((p) => p.trashedAt === null && p.archivedAt === null).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4); if (pages.length || root.querySelector('.ws-notes')) draw(); };
const refresh = () => { readPages().catch(() => {}); };
refresh();
onChange(refresh);
window.addEventListener('storage', draw);
drawOn(svg);
