// Meu aprendizado: only what this browser recorded, derived on each visit. Nothing is estimated.
import { LESSONS, QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { DAY_NAMES, weekday, weekStart } from '../../lib/study/calendar.ts';
import { dueQuestions, LOW_ACCURACY } from '../../lib/study/review.ts';
import { continueLesson, history, topicProgress, weekSummary, type HistoryEntry } from '../../lib/study/stats.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { dateTime, h, meter, mount, store, url } from './app.ts';

const root = document.querySelector<HTMLElement>('[data-dashboard]')!;
const materials = new Map([...document.querySelectorAll<HTMLTemplateElement>('template[data-material]')].map((t) => [t.dataset['material']!, { title: t.dataset['title']!, href: t.dataset['href']! }]));

const section = (title: string, ...body: (Node | null)[]) => h('section', { class: 'st-section' }, h('h2', {}, title), ...body);
const empty = (text: string) => h('p', { class: 'st-muted' }, text);
const lessonLink = (topic: (typeof TOPIC_IDS)[number]) => h('a', { href: url(`/study/aulas/${topic}/`) }, TOPIC_LABEL[topic]);

const describe = (e: HistoryEntry): string => {
  const topic = e.topic ? TOPIC_LABEL[e.topic] : '';
  if (e.kind === 'lesson') return `Aula concluída: ${topic}`;
  if (e.kind === 'session') return `Sessão de ${e.minutes} min${topic ? `: ${topic}` : ''}`;
  if (e.kind === 'exam') return `Simulado: ${e.correct} de ${e.total} certas`;
  return `Exercícios de ${topic}: ${e.correct} de ${e.total} certas`;
};

mount(() => {
  const data = store.read();
  const now = Date.now();
  const topics = data.profile?.topics ?? [...TOPIC_IDS];
  const next = continueLesson(data, topics);
  const week = weekSummary(data, now);
  const due = dueQuestions(data.attempts, now).filter((s) => QUESTIONS.some((q) => q.id === s.q));
  const tasks = data.plan?.weekStart === weekStart(now) ? data.plan.tasks.filter((t) => t.doneAt === null && t.day <= weekday(now)) : [];
  const progress = topicProgress(data, QUESTIONS, topics);
  const past = history(data, QUESTIONS);
  const low = progress.filter((p) => p.answered > 0 && p.correct / p.answered < LOW_ACCURACY);

  root.replaceChildren(
    ...(data.profile ? [] : [h('div', { class: 'st-panel' },
      h('h2', {}, 'Comece por aqui'),
      h('p', {}, 'Escolha um objetivo e o tempo que você tem. O plano da semana sai disso.'),
      h('div', { class: 'st-row' }, h('a', { class: 'st-btn st-primary', href: url('/study/comecar/') }, 'Personalizar meus estudos')))]),
    h('div', { class: 'st-grid' },
      h('div', { class: 'st-panel' }, h('h2', {}, 'Continuar estudando'),
        next ? h('p', {}, lessonLink(next)) : h('p', {}, 'Você concluiu todas as aulas escolhidas.'),
        next ? h('p', { class: 'st-muted st-small' }, data.lessons[next] ? 'Aula já iniciada.' : 'Próxima aula da sequência.') : null),
      h('div', { class: 'st-panel' }, h('h2', {}, 'Esta semana'),
        data.profile
          ? h('p', {}, `${week.studied} de ${week.goal} min em sessões de foco`)
          : h('p', {}, `${week.studied} min em sessões de foco`),
        data.profile ? meter('Tempo estudado em relação à meta semanal', week.studied, week.goal) : null,
        h('p', { class: 'st-muted st-small' }, week.planned ? `${week.done} de ${week.planned} atividades do plano concluídas` : 'Sem plano para esta semana.'),
        h('a', { href: url('/study/plano/') }, 'Abrir o plano'))),
    section('Atividades pendentes', tasks.length
      ? h('ul', { class: 'st-list' }, tasks.map((t) => h('li', {},
          h('span', { class: 'st-grow' }, h('a', { href: url(t.kind === 'review' ? '/study/revisao/' : `/study/aulas/${t.topic}/`) }, `${{ lesson: 'Aula', practice: 'Exercícios', review: 'Revisão' }[t.kind]}: ${TOPIC_LABEL[t.topic]}`)),
          h('span', { class: 'st-tag' }, t.day < weekday(now) ? `Atrasada (${DAY_NAMES[t.day]})` : 'Hoje'), h('span', { class: 'st-muted st-small' }, `${t.minutes} min`))))
      : empty('Nada pendente até hoje.')),
    section('Revisões recomendadas',
      due.length ? h('p', {}, `${due.length} ${due.length === 1 ? 'questão vencida' : 'questões vencidas'} para revisar. `, h('a', { href: url('/study/revisao/') }, 'Revisar agora')) : empty('Nenhuma revisão vencida.'),
      low.length ? h('p', { class: 'st-muted' }, `Abaixo de 70% de acerto: ${low.map((p) => TOPIC_LABEL[p.topic]).join('; ')}.`) : null),
    section('Progresso em Matemática', h('ul', { class: 'st-list' }, progress.map((p) => h('li', {},
      h('span', { class: 'st-grow' }, lessonLink(p.topic), h('span', { class: 'st-muted st-small' }, ` ${p.answered} de ${p.total} questões respondidas, ${p.correct} certas${p.minutes ? `, ${p.minutes} min` : ''}`), meter(`Questões certas em ${TOPIC_LABEL[p.topic]}`, p.correct, p.total)),
      h('span', { class: p.lessonDone ? 'st-tag good' : 'st-tag' }, p.lessonDone ? 'Aula concluída' : 'Aula pendente'))))),
    section('Resultados recentes', data.exams.length
      ? h('ul', { class: 'st-list' }, [...data.exams].reverse().slice(0, 5).map((e) => h('li', {},
          h('a', { href: `${url('/provas/simulado/')}?r=${e.id}` }, `Simulado de ${dateTime(e.finishedAt)}`),
          h('span', {}, `${e.items.filter((i) => i.correct).length} de ${e.items.length} certas`))))
      : empty('Nenhum simulado feito ainda.')),
    section('Favoritos', data.favorites.lessons.length || data.favorites.resources.length
      ? h('ul', { class: 'st-list' },
          data.favorites.lessons.map((t) => h('li', {}, lessonLink(t), h('span', { class: 'st-tag' }, 'Aula'))),
          data.favorites.resources.flatMap((id) => {
            const m = materials.get(id);
            return m ? [h('li', {}, h('a', { href: m.href, target: '_blank', rel: 'noopener noreferrer' }, m.title, h('span', { class: 'sr-only' }, ' (abre em nova aba)')), h('span', { class: 'st-tag' }, 'Material externo'))] : [];
          }))
      : empty('Marque aulas e materiais como favoritos para achá-los aqui.')),
    section('Histórico', past.length
      ? h('ul', { class: 'st-list' }, past.slice(0, 15).map((e) => h('li', {}, h('span', {}, describe(e)), h('span', { class: 'st-muted st-small' }, dateTime(e.at)))))
      : empty(`Seu histórico aparece aqui. São ${LESSONS.length} aulas e ${QUESTIONS.length} questões para começar.`)),
  );
});
