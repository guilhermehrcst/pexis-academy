// Courses: the drawing beside the list becomes the subject in question, colour included, and progress is this browser's.
import { QUESTIONS } from '../../content/study/index.ts';
import { topicProgress } from '../../lib/study/stats.ts';
import { TOPIC_IDS, type TopicId } from '../../lib/study/types.ts';
import type { TracoId } from '../../lib/notes/traco.ts';
import { h, mount, store } from '../study/app.ts';
import { liveTraco } from './traco.ts';
import { msg } from '../../i18n/words/notes.ts';

const svg = document.querySelector<SVGSVGElement>('[data-traco]');
const items = [...document.querySelectorAll<HTMLElement>('[data-shape]')];
if (svg && items.length) {
  const art = liveTraco(svg);
  const say = document.querySelector<HTMLElement>('[data-shape-text]')!;
  const frame = svg.closest<HTMLElement>('[data-hue]')!;
  const go = (el: HTMLElement) => { art.to(el.dataset['shape'] as TracoId); frame.dataset['hue'] = el.closest<HTMLElement>('[data-hue]')!.dataset['hue']; say.textContent = el.dataset['about'] ?? ''; };
  for (const el of items) {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') go(el); });
    el.addEventListener('focus', () => go(el));
  }
  // Without a pointer that hovers, reading position chooses.
  if (matchMedia('(hover: none)').matches) {
    const seen = new IntersectionObserver((entries) => { const e = entries.find((x) => x.isIntersecting); if (e) go(e.target as HTMLElement); }, { rootMargin: '-45% 0px -45% 0px' });
    for (const el of items) seen.observe(el);
  }
}

const slots = [...document.querySelectorAll<HTMLElement>('[data-progress]')];
mount(() => {
  const progress = topicProgress(store.read(), QUESTIONS, [...TOPIC_IDS]);
  for (const slot of slots) {
    const ids = slot.dataset['progress']!.split(' ') as TopicId[];
    const of = progress.filter((p) => ids.includes(p.topic));
    const correct = of.reduce((n, p) => n + p.correct, 0);
    const total = of.reduce((n, p) => n + p.total, 0);
    const lessons = of.filter((p) => p.lessonDone).length;
    const text = ids.length > 1 ? msg('courses.lessons', { done: lessons, total: ids.length }) : lessons ? msg('courses.aulaConcluida') : correct ? msg('courses.right', { right: correct, total }) : '';
    slot.replaceChildren(...(text ? [text, h('span', { class: 'nt-line', 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${correct / total})` }))] : []));
  }
});
