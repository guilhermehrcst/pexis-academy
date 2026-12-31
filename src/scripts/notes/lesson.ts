// The lesson alive: where the reader is, the page of notes beside it, the examples taken step by step, the
// model to move, the challenges, and the quiet mode.
import { questionsOf, TOPIC_LABEL } from '../../content/study/index.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { h, mount, saveWarning, store } from '../study/app.ts';
import { icon } from './dom.ts';
import { beside, wasOpen } from './beside.ts';
import { lessonPageId } from '../../lib/notes/model.ts';
import { lab } from './labs.ts';
import { takeToNotes } from './take.ts';
import { appear, slide } from './motion.ts';
import { run } from './player.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-lesson]')!;
const topic = TOPIC_IDS.find((t) => t === root.dataset['lesson'])!;
const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

saveWarning(store.update((data) => { data.lessons[topic] = { openedAt: Date.now(), completedAt: data.lessons[topic]?.completedAt ?? null }; }));

/* ---- Finished, favourites. */
const toggle = <T>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
const done = $<HTMLButtonElement>('[data-done]');
const keep = $<HTMLButtonElement>('[data-keep]');
const favourites = [...root.querySelectorAll<HTMLButtonElement>('[data-favorite]')];
const act = (button: HTMLButtonElement, change: Parameters<typeof store.update>[0]) => { button.hidden = false; button.addEventListener('click', () => { saveWarning(store.update(change)); draw(); }); };
act(done, (data) => { const s = data.lessons[topic]!; data.lessons[topic] = { ...s, completedAt: s.completedAt ? null : Date.now() }; });
act(keep, (data) => { data.favorites.lessons = toggle(data.favorites.lessons, topic); });
for (const b of favourites) act(b, (data) => { data.favorites.resources = toggle(data.favorites.resources, b.dataset['favorite']!); });
function draw(): void {
  const data = store.read();
  const finished = Boolean(data.lessons[topic]?.completedAt);
  done.setAttribute('aria-pressed', String(finished));
  done.replaceChildren(...(finished ? [icon('check'), msg('courses.aulaConcluida')] : [msg('lesson.concluirAula')]));
  const kept = data.favorites.lessons.includes(topic);
  keep.setAttribute('aria-pressed', String(kept));
  keep.textContent = kept ? msg('lesson.nosFavoritos') : msg('lesson.favoritar');
  for (const b of favourites) {
    const on = data.favorites.resources.includes(b.dataset['favorite']!);
    b.setAttribute('aria-pressed', String(on));
    b.textContent = msg(on ? 'lesson.favorite' : 'lesson.addFavorite', { name: b.dataset['name']! });
  }
}
mount(draw);

/* ---- Where the reader is. */
const chapters = [...root.querySelectorAll<HTMLAnchorElement>('.ls-chapters a')];
const parts = chapters.map((a) => document.getElementById(a.hash.slice(1))!);
const frame = $('.nt-main');
const mark = () => {
  // The last part whose top has passed the upper third; at the end of the page, the last one.
  const end = frame.scrollTop + frame.clientHeight >= frame.scrollHeight - 4;
  const i = end ? parts.length - 1 : Math.max(0, parts.findLastIndex((p) => p.getBoundingClientRect().top < innerHeight / 3));
  chapters.forEach((a, n) => { if (n === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
};
let marking = 0;
frame.addEventListener('scroll', () => { if (!marking) marking = requestAnimationFrame(() => { marking = 0; mark(); }); }, { passive: true });
mark();

/* ---- Notes beside the lesson. */
const notes = beside({ root, subject: () => ({ id: lessonPageId(topic), draft: { title: TOPIC_LABEL[topic], link: { kind: 'lesson', id: topic } } }) });
// A note about a part starts by saying which part.
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-annotate]')) {
  b.hidden = false;
  b.addEventListener('click', () => {
    void notes.open().then((p) => {
      const doc = p?.document;
      if (!doc) return;
      let there = false;
      doc.view.state.doc.forEach((n) => { if (n.type.name === 'heading' && n.textContent === b.dataset['annotate']) there = true; });
      if (!there) doc.append('h2', b.dataset['annotate']!);
      doc.append('paragraph', '');
    });
  });
}

/* ---- Quiet mode: text and notes, nothing else. */
const calm = $<HTMLButtonElement>('[data-calm-toggle]');
const body = root.querySelector<HTMLElement>('.ls-body')!;
const quiet = (on: boolean) => {
  const before = body.getBoundingClientRect();
  document.documentElement.toggleAttribute('data-calm', on);
  calm.setAttribute('aria-pressed', String(on));
  calm.querySelector('span')!.textContent = on ? msg('lesson.sairDoFoco') : msg('lesson.foco');
  slide(body, before.left - body.getBoundingClientRect().left);
};
calm.hidden = false;
calm.addEventListener('click', () => quiet(!document.documentElement.hasAttribute('data-calm')));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open], .ed-pop')) return;
  if (notes.panel.contains(document.activeElement)) notes.close();
  else if (document.documentElement.hasAttribute('data-calm')) quiet(false);
});

/* ---- Worked examples: the next step only when asked for. */
for (const example of root.querySelectorAll<HTMLElement>('[data-example]')) {
  const steps = [...example.querySelectorAll<HTMLElement>('li, [data-result]')];
  let shown = 0;
  const more = h('button', { class: 'nt-btn', type: 'button', onclick: () => {
    const el = steps[shown++]!;
    el.hidden = false;
    el.tabIndex = -1;
    appear(el);
    if (shown === steps.length) { more.remove(); el.focus({ preventScroll: true }); } else label();
  } });
  const label = () => { more.textContent = shown === 0 ? msg('lesson.verOPrimeiroPasso') : shown === steps.length - 1 ? msg('lesson.verAResposta') : msg('lesson.proximoPasso'); };
  for (const el of steps) el.hidden = true;
  label();
  example.append(more);
}

// Beside an open page, the model goes into it; otherwise to the stored one.
lab($('[data-lab]'), topic, (taken) => { void ((notes.isOpen() && notes.page()) || Promise.resolve(null)).then((p) => takeToNotes(topic, taken, p?.document ?? null)); });
run($('[data-challenges]'), questionsOf(topic), { source: 'practice', label: () => TOPIC_LABEL[topic] });
if (wasOpen()) void notes.open();
