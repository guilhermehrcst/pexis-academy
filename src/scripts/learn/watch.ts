// The page of a video alive (src/pages/cursos/assistir.astro): the player, where it stopped, the lessons of the playlist, and the notes
// with their moments. What is counted is time in which the video played: it says nothing of what was learned, and nothing here
// reaches the exercises, the review or the plan.
import { addressOf, clock, hashOf, pageIdOf, readHash } from '../../lib/video/address.ts';
import { coverUrl } from '../../lib/video/covers.ts';
import { finished, isDone, LIMIT, nameOf, played, resumeAt, said as saidOf, type Item, type ListItem, type VideoItem } from '../../lib/video/items.ts';
import { languageIn, practiceAddress } from '../../lib/code/practice.ts';
import { markerLine, markersOf, momentOf } from '../../lib/video/markers.ts';
import type { DocNode } from '../../lib/notes/model.ts';
import { h, url } from '../study/app.ts';
import { beside, wasOpen } from '../notes/beside.ts';
import { icon } from '../notes/dom.ts';
import { library, onChange, toast } from '../notes/store.ts';
import { change, readItems, share } from './kept.ts';
import { frame } from './shell.ts';
import { openTube, type Trouble, type Tube } from './tube.ts';
import { language } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/learn.ts';

const root = document.querySelector<HTMLElement>('[data-watch]')!;
const $ = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
const place = readHash(location.hash);
// Another video in the address of this page is another page.
addEventListener('hashchange', () => { void leaveNotes().finally(() => location.reload()); });

if (!place) {
  root.hidden = true;
  $('[data-title]').remove();
  root.before(h('div', { class: 'lw-empty' }, h('h1', {}, msg('watch.empty')), h('p', {}, msg('watch.emptyWhy')), h('p', {}, h('a', { class: 'nt-btn nt-solid', href: url('/cursos/?ver=videoaulas') }, msg('nav.videos')))));
}

const list = place?.list ?? null;
/** The video on: known from the address, from where the playlist was left, or only when the player says it. */
let video = place?.video ?? null;
let items = new Map<string, Item>();
let tube: Tube | null = null;
let playing = false;
let lessons: string[] = [];

/* ---- What is known of it before the player says anything: what the team wrote, and what this browser kept. */
const team = (what: { video?: string | null; list?: string | null }): HTMLElement | undefined => {
  const path = `/cursos/assistir/${hashOf(what)}`;
  return [...document.querySelector<HTMLTemplateElement>('[data-suggest]')!.content.querySelectorAll<HTMLElement>('[data-cover]')].find((li) => li.dataset['go'] === path);
};
const listed = list ? team({ list }) : undefined;
const itemOf = (): VideoItem | null => { const i = video ? items.get(`video:${video}`) : undefined; return i?.kind === 'video' ? i : null; };
const listOf = (): ListItem | null => { const i = list ? items.get(`playlist:${list}`) : undefined; return i?.kind === 'playlist' ? i : null; };
/** What saving, keeping for later and preferring are about: the playlist when there is one, as its card is what one looks for. */
const kept = (): string => (list ? `playlist:${list}` : `video:${video}`);
const listTitle = (): string => { const i = listOf(); return listed?.querySelector('b')?.textContent ?? (i ? nameOf(i) : ''); };
function title(): string {
  const own = itemOf();
  return (own && nameOf(own)) || (video && team({ video })?.querySelector('b')?.textContent) || (!lessons.length && listTitle()) || (lessons.includes(video ?? '') ? msg('watch.lesson', { count: lessons.indexOf(video!) + 1 }) : msg('watch.heading'));
}

/* ---- Drawing. */
const start = $<HTMLButtonElement>('[data-start]');
const again = $('[data-again]');
const poster = $('[data-poster]');
const controls = $('[data-controls]');
const official = $<HTMLAnchorElement>('[data-official]');
const says = $('[data-says]');
const markButton = $<HTMLButtonElement>('[data-mark]');
/** Where it starts: the moment in the address, else where this browser left it. */
const from = (): number => (place!.at && place!.video === video ? place!.at : ((i) => (i && resumeAt(i) >= 5 ? resumeAt(i) : 0))(itemOf()));

let shown = '';
function drawPoster(): void {
  const id = video ?? listed?.dataset['cover'] ?? null;
  if (!id || id === shown) return;
  shown = id;
  const image = $<HTMLImageElement>('[data-poster-image]');
  // Not every video has the large one: YouTube then answers with a small grey picture.
  image.onload = () => { if (image.naturalWidth < 200 && image.src !== coverUrl(id)) image.src = coverUrl(id); else image.hidden = image.naturalWidth < 200; };
  image.onerror = () => { if (image.src !== coverUrl(id)) image.src = coverUrl(id); else image.hidden = true; };
  image.src = coverUrl(id, 'large');
}
function drawLessons(): void {
  const box = $('[data-lessons]');
  box.hidden = !list;
  if (!list) return;
  const ids = lessons.length ? lessons : listOf()?.videos ?? [];
  const done = finished([...items.values()]);
  $('[data-lessons-wait]').hidden = ids.length > 0;
  const ol = $('[data-lessons-list]');
  ol.hidden = !ids.length;
  $('[data-lessons-count]').textContent = ids.length ? msg('watch.progress', { done: ids.filter((id) => done.has(id)).length, count: ids.length }) : '';
  if (ol.children.length !== ids.length || [...ol.children].some((li, i) => (li as HTMLElement).dataset['video'] !== ids[i])) ol.replaceChildren(...ids.map((id, i) => h('li', { 'data-video': id },
    h('button', { type: 'button', onclick: () => goTo(id) },
      h('span', { class: 'lw-thumb', 'aria-hidden': 'true' }, h('img', { alt: '', width: '120', height: '68', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src: coverUrl(id) })),
      h('span', { class: 'lw-lesson' }, h('b', {}, msg('watch.lesson', { count: i + 1 })), h('span', { 'data-name': true }), h('small', {}))))));
  [...ol.children].forEach((li, i) => {
    const id = ids[i]!;
    const own = items.get(`video:${id}`);
    const button = li.querySelector('button')!;
    if (id === video) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    li.querySelector('[data-name]')!.textContent = own ? nameOf(own) : '';
    const small = li.querySelector('small')!;
    small.replaceChildren(...(id === video && playing ? [msg('watch.now')] : done.has(id) ? [icon('check'), msg('card.isDone')] : own?.kind === 'video' && own.position >= 5 ? [msg('card.left', { time: clock(own.position) })] : []));
  });
  const all = $<HTMLButtonElement>('[data-done-list]');
  all.hidden = false;
  const isAll = Boolean(listOf() && isDone(listOf()!, done));
  all.setAttribute('aria-pressed', String(isAll));
  all.querySelector('span')!.textContent = msg(isAll ? 'watch.isDoneList' : 'watch.doneList');
}
function draw(): void {
  if (!place) return;
  root.dataset['list'] = list ? 'some' : 'none';
  $('[data-title]').textContent = title();
  document.title = `${title()} | Paulex Edu`;
  const own = itemOf();
  const author = own?.said?.author || listed?.querySelector('[data-by]')?.textContent || (video && team({ video })?.querySelector('[data-by]')?.textContent) || '';
  $('[data-by-line]').hidden = !author;
  $('[data-author]').textContent = author;
  if (!tube) {
    drawPoster();
    const at = from();
    $('[data-start-text]').textContent = at ? msg('watch.resume', { time: clock(at) }) : msg('watch.play');
    start.hidden = false;
    again.hidden = !at;
  }
  const doneButton = $<HTMLButtonElement>('[data-done]');
  doneButton.hidden = !video;
  const isOver = own?.doneAt != null;
  doneButton.setAttribute('aria-pressed', String(isOver));
  doneButton.querySelector('span')!.textContent = msg(isOver ? 'watch.isDone' : 'watch.done');
  const whole = items.get(kept());
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-keep]')) {
    const field = b.dataset['keep'] as 'saved' | 'favorite' | 'later';
    const on = whole?.[field] ?? false;
    b.hidden = false;
    b.setAttribute('aria-pressed', String(on));
    if (field === 'saved') b.querySelector('span')!.textContent = msg(on ? 'watch.saved' : 'watch.save');
    else { const name = msg(field === 'favorite' ? (on ? 'card.isFavorite' : 'card.favorite') : (on ? 'card.isLater' : 'card.later')); b.title = name; b.setAttribute('aria-label', name); }
  }
  $('[data-share]').hidden = false;
  official.hidden = false;
  // Only a lesson whose name says it is of programming, or of a language: the PCode opens with that one, and a way back here.
  const practice = $<HTMLAnchorElement>('[data-practice]');
  const language = languageIn(title()) ?? languageIn(listTitle());
  practice.hidden = !language;
  if (language) practice.href = url(practiceAddress(language, { path: `/cursos/assistir/${hashOf({ video, list })}`, title: title() }));
  official.href = addressOf({ video, list });
  const time = $('[data-time]');
  time.hidden = !own || own.played < 60;
  if (own) time.textContent = msg('watch.time', { time: clock(own.played) });
  $<HTMLAnchorElement>('[data-open-page]').href = `${url('/notes/anotacoes/')}${video ? `#${pageIdOf(video)}` : ''}`;
  const at = lessons.indexOf(video ?? '');
  $<HTMLButtonElement>('[data-previous]').hidden = !list;
  $<HTMLButtonElement>('[data-next]').hidden = !list;
  $<HTMLButtonElement>('[data-previous]').disabled = at <= 0;
  $<HTMLButtonElement>('[data-next]').disabled = at < 0 || at >= lessons.length - 1;
  controls.dataset['playing'] = String(playing);
  $('[data-toggle-play]').setAttribute('aria-label', msg(playing ? 'watch.pause' : 'watch.playOn'));
  drawLessons();
}
async function read(): Promise<void> {
  try { items = await readItems(); } catch { /* the video plays, and nothing of it is remembered */ }
}

/* ---- Time: only what passes while it plays, whatever the speed; kept now and then, and whenever it stops. */
let since = 0;
let spent = 0;
let lastKept = 0;
const now = (): number => performance.now();
function count(): void { if (playing) { const t = now(); spent += Math.min(70, (t - since) / 1000); since = t; } }
function keep(over = false): Promise<unknown> {
  if (!tube || !video) return Promise.resolve();
  count();
  const [id, seconds, at, long] = [video, spent, tube.at(), tube.duration()];
  if (tube.video() !== id) { spent = 0; return Promise.resolve(); }
  spent = 0;
  lastKept = now();
  return change(`video:${id}`, (i) => { const v = played(i as VideoItem, seconds, over && long ? long : at, long); return over && v.doneAt === null ? { ...v, doneAt: Date.now() } : v; }, true).then(read);
}
let ticking = 0;
function tick(): void {
  count();
  notice();
  drawTime();
  if (now() - lastKept > 5000) void keep();
}
const drawTime = (): void => {
  const ready = Boolean(tube && video);
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-mark]')) b.disabled = !ready;
  $('[data-mark-text]').textContent = ready ? msg('watch.mark', { time: clock(tube!.at()) }) : msg('watch.markWait');
};
addEventListener('pagehide', () => void keep());
document.addEventListener('visibilitychange', () => { if (document.hidden) void keep(); });

/* ---- The player says which video is on, and what it is called: it goes from one to the next by itself. */
let telling = '';
function notice(): void {
  if (!tube) return;
  const id = tube.video();
  const ids = list ? tube.list().slice(0, LIMIT.videos) : [];
  if (ids.length && ids.join() !== lessons.join()) { lessons = ids; void change(`playlist:${list}`, (i) => ({ ...(i as ListItem), videos: ids, openedAt: Date.now() }), true).then(read).then(draw); }
  if (!id) return;
  const what = tube.said();
  const told = `${id} ${what?.title ?? ''}`;
  if (told === telling) return;
  telling = told;
  const other = id !== video;
  if (other) { video = id; spent = 0; since = now(); history.replaceState(history.state, '', hashOf({ video: id, list })); }
  const said = what ? saidOf(what.title, what.author, Date.now()) : null;
  void change(`video:${id}`, (i) => ({ ...(i as VideoItem), openedAt: Date.now(), list: list ?? (i as VideoItem).list, said: said ?? i.said }), true)
    .then(() => (list ? change(`playlist:${list}`, (i) => ({ ...(i as ListItem), now: id, openedAt: Date.now() }), true) : true))
    .then(read).then(() => { draw(); if (other) void turned(); void drawMarkers(); });
}

/* ---- Starting. */
const trouble = $('[data-trouble]');
const WHAT: Readonly<Record<Trouble, Parameters<typeof msg>[0]>> = { address: 'error.address', html5: 'error.html5', gone: 'error.gone', blocked: 'error.blocked', identity: 'error.identity', late: 'error.late' };
function wrong(what: Trouble): void {
  playing = false;
  clearInterval(ticking);
  trouble.hidden = false;
  $('[data-trouble-text]').textContent = msg(WHAT[what]);
  $('[data-retry]').hidden = what === 'gone' || what === 'blocked';
  const at = lessons.indexOf(video ?? '');
  $('[data-skip]').hidden = !tube || at < 0 || at >= lessons.length - 1;
  if (!tube) { poster.hidden = false; start.disabled = false; $('[data-player]').replaceChildren(); }
  root.removeAttribute('data-opening');
  says.textContent = '';
  draw();
}
async function begin(which: string | null, at: number): Promise<void> {
  trouble.hidden = true;
  start.disabled = true;
  again.hidden = true;
  root.setAttribute('data-opening', '');
  $('[data-start-text]').textContent = msg('watch.loading');
  says.textContent = msg('watch.loading');
  await openTube($('[data-player]'), { video: which, list, at }, language.slice(0, 2), {
    ready(made) {
      tube = made;
      const inside = made.frame();
      inside.title = msg('watch.player');
      root.removeAttribute('data-opening');
      root.setAttribute('data-started', '');
      poster.hidden = true;
      controls.hidden = false;
      $('[data-notice]').hidden = true;
      says.textContent = '';
      const speed = $<HTMLSelectElement>('[data-speed]');
      speed.replaceChildren(...made.speeds().map((r) => h('option', { value: String(r) }, `${r.toLocaleString(language)}×`)));
      speed.value = String(made.speed());
      void library.then((lib) => lib.pref<number>('speed')).then((r) => { if (r && r !== 1 && made.speeds().includes(r)) made.setSpeed(r); }).catch(() => {});
      $('[data-toggle-play]').focus({ preventScroll: true });
      made.play();
      notice();
      drawTime();
      draw();
    },
    state(s) {
      const was = playing;
      if (was) count();
      playing = s === 'playing' || (s === 'waiting' && was);
      clearInterval(ticking);
      if (s === 'playing') { trouble.hidden = true; since = now(); ticking = window.setInterval(tick, 1000); }
      notice();
      if (s === 'ended') void keep(true).then(draw); else if (was && !playing) void keep().then(draw); else draw();
      drawTime();
    },
    speed(rate) { $<HTMLSelectElement>('[data-speed]').value = String(rate); },
    trouble: wrong,
  });
}
start.addEventListener('click', () => void begin(video, from()));
again.addEventListener('click', () => { again.hidden = true; void begin(video, 0); });
$('[data-retry]').addEventListener('click', () => { const at = tube ? tube.at() : from(); tube?.destroy(); tube = null; void begin(video, at); });
$('[data-skip]').addEventListener('click', () => tube?.playAt(lessons.indexOf(video ?? '') + 1));
function goTo(id: string): void {
  if (tube) { const i = lessons.indexOf(id); void keep(); if (id === video) tube.play(); else if (i >= 0) tube.playAt(i); } else { video = id; draw(); const own = itemOf(); void begin(id, own && resumeAt(own) >= 5 ? resumeAt(own) : 0); }
  frame.main.scrollTo({ top: 0 });
}

/* ---- The buttons under the player. */
$('[data-toggle-play]').addEventListener('click', () => { if (playing) tube?.pause(); else tube?.play(); });
$('[data-previous]').addEventListener('click', () => { void keep(); tube?.playAt(lessons.indexOf(video ?? '') - 1); });
$('[data-next]').addEventListener('click', () => { void keep(); tube?.playAt(lessons.indexOf(video ?? '') + 1); });
for (const b of root.querySelectorAll<HTMLButtonElement>('button[data-by]')) b.addEventListener('click', () => { if (tube) { tube.seek(tube.at() + Number(b.dataset['by'])); window.setTimeout(drawTime, 300); } });
$<HTMLSelectElement>('[data-speed]').addEventListener('change', (e) => { const r = Number((e.target as HTMLSelectElement).value); tube?.setSpeed(r); void library.then((lib) => lib.setPref('speed', r)).catch(() => {}); });
const full = $<HTMLButtonElement>('[data-full]');
full.hidden = !document.fullscreenEnabled;
full.addEventListener('click', () => { void tube?.frame().requestFullscreen().catch(() => {}); });
official.addEventListener('click', () => { tube?.pause(); });

$('[data-done]').addEventListener('click', () => { const over = itemOf()?.doneAt != null; void change(`video:${video}`, (i) => ({ ...i, doneAt: over ? null : Date.now() })); });
$('[data-done-list]').addEventListener('click', (e) => { const over = (e.currentTarget as HTMLElement).getAttribute('aria-pressed') === 'true'; void change(`playlist:${list}`, (i) => ({ ...i, doneAt: over ? null : Date.now() })); });
const TOLD = { saved: ['said.saved', 'said.unsaved'], favorite: ['said.favorite', 'said.unfavorite'], later: ['said.later', 'said.unlater'] } as const;
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-keep]')) b.addEventListener('click', () => {
  const field = b.dataset['keep'] as keyof typeof TOLD;
  const on = !(items.get(kept())?.[field] ?? false);
  void change(kept(), (i) => ({ ...i, [field]: on })).then((ok) => { if (ok) toast(msg(TOLD[field][on ? 0 : 1])); });
});
$('[data-share]').addEventListener('click', () => void share(title(), `${location.origin}${url('/cursos/assistir/')}${hashOf({ video, list })}`));

/* ---- The notes: a page for each video, called as the video is. */
/** The video whose page is open beside it. */
let noted: string | null = null;
const notes = beside({
  root,
  subject: () => { noted = video; return video ? { id: pageIdOf(video), draft: { title: title() } } : null; },
  waiting: msg('watch.notesWait'),
  more: { tap(href) {
    const m = momentOf(href);
    if (!m) return false;
    if (m.video !== video && !lessons.includes(m.video)) return false;
    if (m.video !== video) { goTo(m.video); return true; }
    jump(m.at);
    return true;
  } },
});
function jump(at: number): void { if (tube) { tube.seek(at); tube.play(); } else void begin(video, at); }
async function leaveNotes(): Promise<void> { await keep(); await (await notes.page())?.flush(); }

let wrote = 0;
notes.panel.addEventListener('input', () => { wrote = now(); });
const turnLine = $('[data-turn]');
/** The player went on to another lesson. Whoever is writing is not taken from the page they are in: it is offered. */
async function turned(): Promise<void> {
  if (noted === video) { turnLine.hidden = true; return; }
  if (notes.isOpen() && noted && (notes.panel.contains(document.activeElement) || now() - wrote < 60_000)) { turnLine.hidden = false; return; }
  turnLine.hidden = true;
  await notes.turn();
}
$('[data-turn-go]').addEventListener('click', () => { turnLine.hidden = true; void notes.turn(); });

markButton.addEventListener('click', () => {
  if (!tube || !video) return;
  const [id, at] = [video, Math.floor(tube.at())];
  void (async () => {
    if (notes.page() && noted !== id) { turnLine.hidden = true; await notes.turn(); }
    const page = await notes.open();
    if (noted !== id) return;
    page?.document?.add([markerLine(id, at)], true);
  })();
});

/* ---- The moments written in the notes, as buttons. */
const markers = $('[data-markers]');
async function drawMarkers(): Promise<void> {
  if (!video) return;
  const id = video;
  const open = noted === id ? await notes.page() : null;
  let doc: DocNode | null = open?.document?.json() ?? null;
  if (!doc) { const there = await (await library).open(pageIdOf(id)).catch(() => null); if (there && typeof there === 'object' && there.page.trashedAt === null && there.body.content.kind === 'document') doc = there.body.content.doc; }
  if (id !== video) return;
  const found = doc ? markersOf(doc, id) : [];
  markers.hidden = !found.length;
  $('[data-markers-none]').hidden = found.length > 0;
  markers.replaceChildren(...found.map((m) => h('li', {}, h('button', { type: 'button', 'aria-label': `${msg('watch.goTo', { time: clock(m.at) })}. ${m.label}`, onclick: () => jump(m.at) }, h('b', {}, clock(m.at)), h('span', {}, m.label || msg('watch.unnamedMark'))))));
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open], .ed-pop') && notes.panel.contains(document.activeElement)) notes.close(); });

if (place) {
  await read();
  // A playlist goes on from the video it was left at.
  if (!video) video = listOf()?.now ?? null;
  lessons = listOf()?.videos ?? [];
  draw();
  drawTime();
  void drawMarkers();
  if (wasOpen()) void notes.open();
  onChange((what) => { void read().then(draw); if (!what.page || (video && what.page === pageIdOf(video))) void drawMarkers(); });
}
