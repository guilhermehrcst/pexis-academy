// A lesson's living part: that it was opened, concluded or kept as a favourite, and its exercises.
import { questionsOf } from '../../content/study/index.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { banner, h, mount, saveWarning, store } from './app.ts';
import { quiz } from './quiz.ts';

const root = document.querySelector<HTMLElement>('[data-lesson]')!;
const topic = TOPIC_IDS.find((t) => t === root.dataset['lesson'])!;
const actions = root.querySelector<HTMLElement>('[data-lesson-actions]')!;
const favourites = [...root.querySelectorAll<HTMLButtonElement>('[data-favorite]')];

saveWarning(store.update((data) => {
  data.lessons[topic] = { openedAt: Date.now(), completedAt: data.lessons[topic]?.completedAt ?? null };
}));

const toggle = <T>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

for (const button of favourites) {
  button.hidden = false;
  button.addEventListener('click', () => {
    const id = button.dataset['favorite']!;
    saveWarning(store.update((data) => { data.favorites.resources = toggle(data.favorites.resources, id); }));
    draw();
  });
}

const done = h('button', { class: 'st-btn st-primary', type: 'button', onclick: () => {
  saveWarning(store.update((data) => {
    const state = data.lessons[topic] ?? { openedAt: Date.now(), completedAt: null };
    data.lessons[topic] = { ...state, completedAt: state.completedAt ? null : Date.now() };
  }));
  draw();
} });
const keep = h('button', { class: 'st-btn', type: 'button', onclick: () => {
  saveWarning(store.update((data) => { data.favorites.lessons = toggle(data.favorites.lessons, topic); }));
  draw();
} });
actions.replaceChildren(done, keep);

function draw(): void {
  const data = store.read();
  done.textContent = data.lessons[topic]?.completedAt ? '✓ Aula concluída (desfazer)' : 'Marcar aula como concluída';
  const kept = data.favorites.lessons.includes(topic);
  keep.textContent = kept ? '★ Favorita' : '☆ Favoritar aula';
  keep.setAttribute('aria-pressed', String(kept));
  for (const button of favourites) {
    const on = data.favorites.resources.includes(button.dataset['favorite']!);
    button.textContent = on ? '★ Material favorito' : '☆ Favoritar material';
    button.setAttribute('aria-pressed', String(on));
  }
  banner();
}

mount(draw);
quiz(root.querySelector<HTMLElement>('[data-quiz]')!, questionsOf(topic), 'practice', () => 'Exercício');
