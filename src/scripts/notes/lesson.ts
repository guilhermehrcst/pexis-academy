// The lesson alive: where the reader is, the page of notes beside it, the examples taken step by step, the
// model to move, the challenges, and the quiet mode.
import { questionsOf, TOPIC_LABEL } from '../../content/study/index.ts';
import { SPRINGS } from '../../lib/notes/spring.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { h, mount, saveWarning, store, url } from '../study/app.ts';
import { icon } from './dom.ts';
import { load, openEditor, type Editor } from './editor/open.ts';
import { STATUS_TEXT } from './editor/session.ts';
import { lessonPageId } from '../../lib/notes/model.ts';
import { lab } from './labs.ts';
import { takeToNotes } from './take.ts';
import { appear, reduced, say, slide, springs } from './motion.ts';
import { changed, library } from './store.ts';
import { run } from './player.ts';
import { msg } from '../../i18n/words/notes.ts';
import { way } from '../../i18n/core.ts';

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
const panel = $('[data-notes-panel]');
const split = $('[data-split]');
const toggleNotes = $<HTMLButtonElement>('[data-notes-toggle]');
const narrow = matchMedia('(max-width: 899px)');
const status = panel.querySelector<HTMLElement>('[data-notes-status]')!;
let page: Promise<Editor | null> | null = null;
async function openPage(): Promise<Editor | null> {
  const holder = panel.querySelector<HTMLElement>('[data-notes-editor]')!;
  const loaded = await load(lessonPageId(topic), { title: TOPIC_LABEL[topic], link: { kind: 'lesson', id: topic } }).catch(() => 'damaged' as const);
  if (loaded === 'newer' || loaded === 'damaged') { holder.replaceChildren(h('p', { class: 'st-notice' }, loaded === 'newer' ? msg('lesson.estaPaginaFoiEscritaPor') : msg('lesson.oConteudoDestaPaginaNao'))); return null; }
  // Sent to the trash and asked for again: it comes back.
  if (loaded.page.trashedAt !== null) { await (await library).patch([loaded.page.id], () => ({ trashedAt: null })); loaded.page = { ...loaded.page, trashedAt: null }; changed(); }
  return openEditor(holder, loaded, { status: (s) => { status.dataset['is'] = s; say(status, STATUS_TEXT[s]); }, navigate: (id) => location.assign(`${url('/notes/anotacoes/')}#${id}`) });
}
const isOpen = () => root.dataset['notes'] === 'open';
const body = root.querySelector<HTMLElement>('.ls-body')!;

const sheet = springs([1], SPRINGS.panel, ([p]) => { panel.style.transform = p! < 0.001 ? '' : `translateY(${p! * 100}%)`; }, () => { if (sheet.values[0]! > 0.5) shut(); }, 0.002);
function shut(): void {
  delete root.dataset['notes'];
  panel.style.transform = '';
  toggleNotes.setAttribute('aria-expanded', 'false');
}
function openNotes(): Promise<Editor | null> {
  page ??= openPage();
  if (!isOpen()) {
    const before = body.getBoundingClientRect().left;
    root.dataset['notes'] = 'open';
    toggleNotes.setAttribute('aria-expanded', 'true');
    if (narrow.matches) sheet.set([reduced() ? 0 : 1]);
    else { slide(panel, 60); slide(body, before - body.getBoundingClientRect().left); }
    try { sessionStorage.setItem('paulex.notes.panel', 'open'); } catch { /* opens closed next time */ }
    dispatchEvent(new Event('resize'));
  }
  if (narrow.matches) sheet.to([0]);
  return page;
}
function closeNotes(velocity?: number): void {
  void page?.then((p) => p?.flush());
  try { sessionStorage.removeItem('paulex.notes.panel'); } catch { /* nothing was kept */ }
  if (panel.contains(document.activeElement)) toggleNotes.focus({ preventScroll: true });
  if (narrow.matches) { sheet.to([1], velocity); if (reduced()) shut(); return; }
  const before = body.getBoundingClientRect().left;
  shut();
  slide(body, before - body.getBoundingClientRect().left);
}
toggleNotes.hidden = false;
toggleNotes.addEventListener('click', () => { if (isOpen()) closeNotes(); else openNotes(); });
panel.querySelector('[data-notes-close]')!.addEventListener('click', () => closeNotes());
narrow.addEventListener('change', () => { if (isOpen()) sheet.set([0]); });
// A note about a part starts by saying which part.
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-annotate]')) {
  b.hidden = false;
  b.addEventListener('click', () => {
    void openNotes().then((p) => {
      const doc = p?.document;
      if (!doc) return;
      let there = false;
      doc.view.state.doc.forEach((n) => { if (n.type.name === 'heading' && n.textContent === b.dataset['annotate']) there = true; });
      if (!there) doc.append('h2', b.dataset['annotate']!);
      doc.append('paragraph', '');
    });
  });
}

/* The divider: by hand, or with the arrow keys. */
const width = (px: number, keepIt: boolean) => {
  const max = Math.min(720, root.clientWidth - 380);
  const w = Math.round(Math.min(max, Math.max(280, px)));
  root.style.setProperty('--notes', `${w}px`);
  split.setAttribute('aria-valuenow', String(w));
  split.setAttribute('aria-valuemax', String(Math.max(280, max)));
  if (keepIt) { try { localStorage.setItem('paulex.notes.width', String(w)); } catch { /* lasts for this page */ } dispatchEvent(new Event('resize')); }
};
/** The column's width; the panel itself is wider, it runs to the edge of the window. */
const panelWidth = () => Number.parseFloat(getComputedStyle(root).gridTemplateColumns.split(' ').at(-1)!);
split.addEventListener('pointerdown', (e) => {
  split.setPointerCapture(e.pointerId);
  const start = panelWidth() + way * e.clientX;
  const move = (m: PointerEvent) => width(start - way * m.clientX, false);
  const up = () => { split.removeEventListener('pointermove', move); width(panelWidth(), true); };
  split.addEventListener('pointermove', move);
  split.addEventListener('lostpointercapture', up, { once: true });
});
split.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: 32, ArrowRight: -32 }[e.key];
  if (d) { e.preventDefault(); width(panelWidth() + way * d, true); }
});
try { const saved = Number(localStorage.getItem('paulex.notes.width')); if (saved) width(saved, false); } catch { /* default width */ }

/* The sheet on a phone or a narrow tablet: pulled down by its grip, it follows and leaves. */
const grip = panel.querySelector<HTMLElement>('[data-grip]')!;
grip.addEventListener('pointerdown', (down) => {
  grip.setPointerCapture(down.pointerId);
  const height = panel.offsetHeight;
  const from = sheet.values[0]! * height;
  let last = { y: down.clientY, t: down.timeStamp, v: 0 };
  const move = (e: PointerEvent) => {
    last = { y: e.clientY, t: e.timeStamp, v: ((e.clientY - last.y) / height / Math.max(1, e.timeStamp - last.t)) * 1000 };
    sheet.set([Math.max(0, (from + e.clientY - down.clientY) / height)]);
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('lostpointercapture', () => {
    grip.removeEventListener('pointermove', move);
    if (sheet.values[0]! > 0.4 || last.v > 1.2) closeNotes(last.v); else sheet.to([0], last.v);
  }, { once: true });
});

/* ---- Quiet mode: text and notes, nothing else. */
const calm = $<HTMLButtonElement>('[data-calm-toggle]');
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
  if (panel.contains(document.activeElement)) closeNotes();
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
lab($('[data-lab]'), topic, (taken) => { void (isOpen() && page ? page : Promise.resolve(null)).then((p) => takeToNotes(topic, taken, p?.document ?? null)); });
run($('[data-challenges]'), questionsOf(topic), { source: 'practice', label: () => TOPIC_LABEL[topic] });
try { if (sessionStorage.getItem('paulex.notes.panel') && !narrow.matches) openNotes(); } catch { /* starts closed */ }
