// The courses area alive (src/components/CourseLibrary.astro). The address says what is shown (src/lib/learn/state.ts): every click is
// a link, kept by the history, and going back finds the page as it was. The cards are the ones of the page: they are hidden and put
// in order, not brought from anywhere. What is the student's is read from this browser.
import { INTERESTS, MINE, isMine, isStart, matches, PATHS, queryOf, readState, related, toggled, type Facets, type PlaceId, type State, type ThemeId } from '../../lib/learn/state.ts';
import { addressOf, clock, hashOf, readAddress, searchAddress } from '../../lib/video/address.ts';
import { finished, going, isDone, latest, nameOf, partOf, shows, type Item, type View } from '../../lib/video/items.ts';
import { coverSet, coverUrl } from '../../lib/video/covers.ts';
import { h, store, url } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { reduced } from '../notes/motion.ts';
import { library, onChange } from '../notes/store.ts';
import { change, readItems } from './kept.ts';
import { keyOfCard, openMenu } from './menu.ts';
import { frame, onSearch, setWords } from './shell.ts';
import { msg } from '../../i18n/words/learn.ts';

const root = document.querySelector<HTMLElement>('[data-course-library]')!;
const $ = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
const words = (el: HTMLElement, name: string): string[] => (el.dataset[name] ?? '').split(' ').filter(Boolean);

interface Entry { el: HTMLElement; key: string; facets: Facets }
const entries: Entry[] = [...root.querySelectorAll<HTMLElement>('li[data-kind]')].map((el) => ({ el, key: el.dataset['item']!, facets: { kind: el.dataset['kind'] as Facets['kind'], paths: words(el, 'paths'), exams: words(el, 'exams'), themes: words(el, 'themes'), sources: words(el, 'sources'), languages: words(el, 'languages'), words: el.dataset['words']! } }));
const byKey = new Map(entries.map((e) => [e.key, e]));
const shelves = [...root.querySelectorAll<HTMLElement>('[data-shelf]')];
const shelf = (id: string): HTMLElement => shelves.find((s) => s.dataset['shelf'] === id)!;
/** The order of the page, and the one of an answer: what is a course first. */
const EXPLORE = shelves.map((s) => s.dataset['shelf']!);
const ANSWER = ['cursos', 'videoaulas', 'trilhas', 'materiais'];

let state: State = readState(location.search);
let items = new Map<string, Item>();
let interests: ThemeId[] = [];
/** Read, still being read, or not possible to read. */
let kept: 'yes' | 'soon' | 'no' = 'soon';

/* ---- Cards. */
/** Another copy of a card that is in the page: it says what it repeats, so that no card is counted twice. */
function copyOf(key: string): HTMLElement | null {
  const from = byKey.get(key)?.el;
  if (!from) return null;
  const el = from.cloneNode(true) as HTMLElement;
  for (const name of ['data-item', 'data-resource-id', 'data-kind', 'data-words']) el.removeAttribute(name);
  el.dataset['copyOf'] = key;
  el.hidden = false;
  return el;
}
const model = root.querySelector<HTMLElement>('li.video')!;
/** What the student brought, or what a search found: drawn on the card of a video. */
export function drawCard(of: { kind: 'video' | 'playlist'; id: string; title: string; by: string; cover: string | null; list?: string | null }): HTMLElement {
  const el = model.cloneNode(true) as HTMLElement;
  for (const name of [...el.getAttributeNames()]) if (name.startsWith('data-') && !name.startsWith('data-astro')) el.removeAttribute(name);
  el.dataset['copyOf'] = `${of.kind}:${of.id}`;
  el.dataset['source'] = addressOf(of.kind === 'video' ? { video: of.id, list: of.list ?? null } : { list: of.id });
  const cover = el.querySelector<HTMLElement>('.cover')!;
  cover.removeAttribute('data-hue');
  cover.querySelector('.line')?.remove();
  const image = cover.querySelector('img')!;
  if (of.cover) { image.srcset = coverSet(of.cover); image.src = coverUrl(of.cover); } else image.remove();
  const link = el.querySelector<HTMLAnchorElement>('.title a')!;
  link.removeAttribute('lang');
  link.textContent = of.title;
  link.href = url(`/cursos/assistir/${hashOf(of.kind === 'video' ? { video: of.id, list: of.list ?? null } : { list: of.id })}`);
  el.querySelector('.by')!.textContent = of.by;
  el.querySelector('.facts')!.replaceChildren(`${msg(of.kind === 'video' ? 'card.video' : 'card.playlist')}, YouTube`);
  el.querySelector('[data-card-menu]')!.setAttribute('aria-label', msg('card.menu', { title: of.title }));
  el.querySelector('.lc-state')?.remove();
  return el;
}
const cardFor = (item: Item): HTMLElement | null => copyOf(`${item.kind}:${item.id}`) ?? (item.kind === 'course' || item.kind === 'work' ? null : drawCard({
  kind: item.kind, id: item.id, title: nameOf(item) || msg(item.kind === 'video' ? 'card.unnamed' : 'card.unnamedList'), by: item.said?.author ?? '', cover: item.kind === 'video' ? item.id : item.now ?? item.videos[0] ?? null, list: item.kind === 'video' ? item.list : null,
}));

/** On each card, what this browser knows of it. */
function drawStates(within: ParentNode = root): void {
  const done = finished([...items.values()]);
  for (const el of within.querySelectorAll<HTMLElement>('li[data-item], li[data-copy-of]')) {
    const item = items.get(keyOfCard(el));
    el.querySelector('.lc-state')?.remove();
    el.querySelector('.lc-bar')?.remove();
    if (!item) continue;
    let says = '';
    if (isDone(item, done)) says = msg('card.isDone');
    else if (item.kind === 'playlist' && item.videos.length && item.videos.some((id) => done.has(id))) says = msg('card.lessons', { done: item.videos.filter((id) => done.has(id)).length, count: item.videos.length });
    else if (item.kind === 'video' && item.position >= 1) says = msg('card.left', { time: clock(item.position) });
    else if (item.openedAt) says = msg('card.opened');
    if (says) el.querySelector('.text')!.append(h('p', { class: 'lc-state' }, isDone(item, done) ? icon('check') : null, h('span', {}, says)));
    const part = item.kind === 'video' ? partOf(item) : item.kind === 'playlist' && item.videos.length ? item.videos.filter((id) => done.has(id)).length / item.videos.length : 0;
    if (part > 0) el.querySelector('.cover')?.append(h('span', { class: 'lc-bar' }, h('i', { style: `transform:scaleX(${part.toFixed(3)})` })));
  }
}
const fill = (id: string, cards: (HTMLElement | null)[]): number => { const real = cards.filter((c) => c !== null); root.querySelector(`[data-fill="${id}"]`)!.replaceChildren(...real); return real.length; };

/* ---- What is shown. */
const VIEW: Readonly<Record<(typeof MINE)[number], View>> = { continuar: 'doing', historico: 'history', biblioteca: 'saved', favoritos: 'favorite', depois: 'later' };
const NONE = { continuar: 'mine.continueNone', historico: 'mine.historyNone', biblioteca: 'mine.libraryNone', favoritos: 'mine.favoritesNone', depois: 'mine.laterNone' } as const;
const PLACE = { cursos: 'nav.courses', videoaulas: 'nav.videos', playlists: 'nav.playlists', trilhas: 'nav.trails', materiais: 'shelf.materials', continuar: 'nav.continue', historico: 'nav.history', biblioteca: 'nav.library', favoritos: 'nav.favorites', depois: 'nav.later' } as const satisfies Record<PlaceId, string>;

const fine = $<HTMLFormElement>('[data-fine]');
const FINE = ['theme', 'source', 'language'] as const;
const pick = (name: (typeof FINE)[number]): HTMLSelectElement => fine.querySelector<HTMLSelectElement>(`[name="${name}"]`)!;
const optionOf = (name: (typeof FINE)[number], value: string | null): HTMLOptionElement | undefined => (value ? [...pick(name).options].find((o) => o.value === value) : undefined);
/** An institution may be called by the start of its name: harvard is harvard-university, while only one starts so. */
function readHere(): State {
  const s = readState(location.search);
  if (!s.source || optionOf('source', s.source)) return s;
  const like = [...pick('source').options].filter((o) => o.value.startsWith(`${s.source}-`));
  return like.length === 1 ? { ...s, source: like[0]!.value } : s;
}
const chips = [...root.querySelectorAll<HTMLAnchorElement>('[data-filter]')];
const places = [...document.querySelectorAll<HTMLAnchorElement>('[data-sidebar] a.nt-item')].filter((a) => new URL(a.href).pathname === url('/cursos/'));
const stateOf = (a: HTMLAnchorElement): State => readState(new URL(a.href).search);
/** What each chip is for, before its address changes with what is chosen. */
const chipOf = new Map(chips.map((a) => { const s = stateOf(a); return [a, s.path ? { key: 'path', value: s.path } as const : s.exam ? { key: 'exam', value: s.exam } as const : s.theme ? { key: 'theme', value: s.theme } as const : null]; }));
const placeOf = new Map(places.map((a) => [a, queryOf(stateOf(a))]));
const nameOfFilter = (s: State): string[] => [
  ...chips.filter((a) => { const c = chipOf.get(a); return c && c.key !== 'theme' && s[c.key] === c.value; }).map((a) => a.textContent!.trim()),
  ...FINE.flatMap((name) => (s[name] ? [optionOf(name, s[name])?.textContent!.trim() ?? s[name]] : [])),
];
function titleOf(s: State): string {
  const parts = [...(s.place ? [msg(PLACE[s.place])] : []), ...nameOfFilter(s)].filter(Boolean);
  if (s.words) parts.unshift(msg('found.for', { words: s.words }));
  return parts.join(' · ');
}
const siteTitle = document.title;

function draw(): void {
  const mine = isMine(state.place);
  const mode = isStart(state) ? 'explore' : mine ? 'mine' : 'found';
  const before = root.dataset['mode'];
  root.dataset['live'] = '';
  root.dataset['mode'] = mode;
  const holder = $('[data-shelves]');
  if (before !== mode) for (const id of mode === 'found' ? ANSWER : EXPLORE) holder.append(shelf(id));

  let count = 0;
  for (const e of entries) { e.el.hidden = mode === 'found' && !matches(e.facets, state); if (mode === 'found' && !e.el.hidden) count++; }
  // The works are shown in /biblioteca/.
  const all = [...items.values()].filter((i) => i.kind !== 'work');
  if (mode === 'explore') drawMine(all);
  if (mode === 'mine') {
    const done = finished(all);
    const free = isStart({ ...state, place: null });
    // The one left first is the one to go on with; a video of a playlist that is there is not said twice.
    const wanted = state.place === 'continuar' ? going(all, 200) : latest(all).filter((i) => shows(i, VIEW[state.place as keyof typeof VIEW], done));
    count = kept === 'soon' ? fill('mine', Array.from({ length: 4 }, () => h('li', { class: 'lc-wait', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))) : fill('mine', wanted.filter((i) => { const e = byKey.get(`${i.kind}:${i.id}`); return free || (e && matches(e.facets, { ...state, place: null })); }).map(cardFor));
  } else fill('mine', []);
  for (const s of shelves) {
    const id = s.dataset['shelf']!;
    s.hidden = mode === 'mine' ? id !== 'mine'
      : mode === 'found' ? !ANSWER.includes(id) || !entries.some((e) => !e.el.hidden && s.contains(e.el))
      : ['mine', 'materiais'].includes(id) || (['continue', 'related'].includes(id) && !s.querySelector('li'));
  }

  const answer = $('[data-answer]');
  answer.hidden = mode === 'explore';
  const title = titleOf(state);
  $('[data-answer-title]').textContent = title;
  $('[data-answer-count]').textContent = count && !(mine && kept === 'soon') ? msg('found.count', { count }) : '';
  $('[data-clear]').hidden = isStart({ ...state, place: null });
  $<HTMLAnchorElement>('[data-clear]').href = url(`/cursos/${queryOf({ place: state.place })}`);
  const why = $('[data-answer-why]');
  why.hidden = !mine;
  why.textContent = mine ? msg(kept === 'no' ? 'mine.error' : 'mine.local') : '';
  const none = $('[data-none]');
  none.hidden = mode === 'explore' || count > 0;
  const plain = mine && isStart({ ...state, place: null });
  $('[data-none-title]').textContent = plain ? msg(NONE[state.place as keyof typeof NONE]) : emptyPath() ?? msg('found.none');
  $('[data-none-why]').hidden = plain;
  $('[data-tools]').hidden = state.place !== 'videoaulas' && state.place !== 'playlists';
  for (const name of FINE) pick(name).value = optionOf(name, state[name]) ? state[name]! : '';
  // The page that tells about what was chosen, the closest to it: the exam, then the subject, then the level.
  const chosen = [chips.find((a) => { const c = chipOf.get(a); return c?.key === 'exam' && c.value === state.exam; }), optionOf('theme', state.theme), chips.find((a) => { const c = chipOf.get(a); return c?.key === 'path' && c.value === state.path; })].find((el) => el?.dataset['guide']);
  const guide = $<HTMLAnchorElement>('[data-guide-link]');
  guide.hidden = !chosen || mine;
  if (chosen) { guide.href = chosen.dataset['guide']!; guide.textContent = msg('found.guide', { name: chosen.textContent!.trim() }); }
  // What the area is made of: the one chosen leaves only it, and chosen again gives the whole area back.
  for (const list of root.querySelectorAll<HTMLElement>('[data-parts]')) {
    const area = list.dataset['parts'] as ThemeId;
    const links = [...list.querySelectorAll<HTMLAnchorElement>('[data-part]')];
    list.hidden = mine || (state.theme !== area && !links.some((a) => a.dataset['part'] === state.theme));
    if (list.hidden) continue;
    for (const a of links) {
      const on = a.dataset['part'] === state.theme;
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      a.href = url(`/cursos/${queryOf({ ...state, theme: on ? area : a.dataset['part'] as ThemeId })}`);
    }
  }
  const beyond = $('[data-beyond]');
  beyond.hidden = mode !== 'found' || !state.words;
  const link = $<HTMLAnchorElement>('[data-beyond-link]');
  link.href = url(`/buscar/${queryOf({ words: state.words })}`);
  link.textContent = state.words ? msg('found.siteWords', { words: state.words }) : msg('found.site');
  const outside = root.querySelector<HTMLAnchorElement>('[data-outside-search]');
  if (outside && state.words) outside.href = searchAddress(state.words);

  document.title = title ? `${title} | Paulex Edu` : siteTitle;
  setWords(state.words);
  for (const a of chips) {
    const c = chipOf.get(a);
    const on = c ? state[c.key] === c.value : !state.path && !state.exam && !state.theme && !state.source && !state.language && !state.words;
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    a.href = url(`/cursos/${queryOf(c ? toggled(state, c.key, c.value as never) : { place: state.place })}`);
  }
  for (const a of places) if (placeOf.get(a) === queryOf(state)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  drawStates();
  document.documentElement.removeAttribute('data-wait');
}
/** A path that has no course yet says so in its own words, which are in the page. */
const emptyPath = (): string | null => (state.path && queryOf({ ...state, place: null }) === queryOf({ path: state.path }) ? root.querySelector(`[data-empty-for="${state.path}"]`)?.textContent ?? null : null);

/** The shelves of Explore that come from what the student did. */
function drawMine(all: Item[]): void {
  const doing = going(all, 4);
  fill('continue', doing.map(cardFor));
  const used = all.filter((i) => i.openedAt || i.saved || i.favorite || i.later || i.doneAt !== null);
  const known = used.flatMap((i) => byKey.get(`${i.kind}:${i.id}`) ?? (i.kind === 'video' && i.list ? byKey.get(`playlist:${i.list}`) ?? [] : []));
  const lessons = Object.values(store.read().lessons).some((s) => s?.openedAt);
  const subjects = [...new Set([...known.map((e) => e.el.dataset['subject'] ?? ''), ...used.map((i) => i.subject ?? ''), ...(lessons ? ['matematica'] : [])])].filter(Boolean);
  fill('related', related(entries.filter((e) => e.facets.kind !== 'materiais').map((e) => ({ key: e.key, subject: e.el.dataset['subject'] ?? null, themes: e.facets.themes })), { subjects, themes: interests, seen: new Set(used.map((i) => `${i.kind}:${i.id}`)) }).map(copyOf));
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-interest]')) { b.hidden = false; b.setAttribute('aria-pressed', String(interests.includes(b.dataset['interest'] as ThemeId))); }
}

/* ---- Going from one place to another. */
function go(path: string, focus = true): void {
  history.replaceState({ ...(history.state as object | null), y: frame.main.scrollTop }, '');
  history.pushState({}, '', url(path));
  state = readHere();
  frame.closeDrawer();
  draw();
  frame.main.scrollTo({ top: 0, behavior: 'instant' });
  const chosen = root.querySelector('[data-filter][aria-current]:not([data-filter="tudo"])');
  chosen?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  if (focus && root.dataset['mode'] !== 'explore') $('[data-answer-title]').focus({ preventScroll: true });
  if (!reduced()) $('[data-shelves]').animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
const inside = (href: string): string | null => { const u = new URL(href, location.href); return u.origin === location.origin && u.pathname === url('/cursos/') ? `/cursos/${u.search}` : null; };
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
  const to = a && !a.target ? inside(a.href) : null;
  if (!a || !to) return;
  e.preventDefault();
  go(to, !a.closest('[data-course-filters]'));
});
onSearch((path) => { const to = inside(url(path)); if (to) go(to); else location.assign(url(path)); });
addEventListener('popstate', () => { state = readHere(); draw(); frame.back(); });

/* ---- The filters that are not in the row. */
const more = $<HTMLButtonElement>('[data-more-filters]');
const showFine = (open: boolean): void => { fine.hidden = !open; more.setAttribute('aria-expanded', String(open)); };
more.hidden = false;
more.addEventListener('click', () => { showFine(!!fine.hidden); if (!fine.hidden) pick('theme').focus({ preventScroll: true }); });
fine.addEventListener('submit', (e) => e.preventDefault());
fine.addEventListener('change', (e) => { const el = e.target as HTMLSelectElement; go(`/cursos/${queryOf({ ...state, [el.name]: el.value || null })}`, false); });

/* ---- The cards answer. */
root.addEventListener('click', (e) => {
  const target = e.target as Element;
  const button = target.closest<HTMLButtonElement>('[data-card-menu]');
  if (button) { openMenu(button, items.get(keyOfCard(button.closest('li')!))); return; }
  const interest = target.closest<HTMLButtonElement>('[data-interest]')?.dataset['interest'] as ThemeId | undefined;
  if (interest) {
    interests = interests.includes(interest) ? interests.filter((x) => x !== interest) : [...interests, interest];
    void library.then((lib) => lib.setPref(INTERESTS, interests)).catch(() => {});
    draw();
  }
});
/** A course lives elsewhere: that it was opened is all that is known, and all that is kept. */
const opened = (e: MouseEvent): void => {
  if (e.type === 'auxclick' && e.button !== 1) return;
  const li = (e.target as Element).closest('.title a')?.closest<HTMLElement>('li');
  const key = li ? keyOfCard(li) : '';
  if (key.startsWith('course:')) void change(key, (i) => ({ ...i, openedAt: Date.now() }));
};
root.addEventListener('click', opened);
root.addEventListener('auxclick', opened);

/* ---- A video or a playlist by its address. */
const add = $<HTMLFormElement>('[data-add]');
add.addEventListener('submit', (e) => {
  e.preventDefault();
  const field = add.querySelector('input')!;
  const wrong = add.querySelector<HTMLElement>('.wrong')!;
  const place = readAddress(field.value);
  wrong.textContent = place ? '' : wrong.dataset['text']!;
  if (place) field.removeAttribute('aria-invalid'); else field.setAttribute('aria-invalid', 'true');
  if (!place) { field.focus(); return; }
  const key = place.list ? `playlist:${place.list}` : `video:${place.video}`;
  // One of the team's is already here: it is only opened.
  const keep = byKey.has(key) ? Promise.resolve(true) : change(key, (i) => ({ ...i, saved: true, from: items.has(key) ? i.from : 'address' }));
  void keep.then(() => location.assign(url(`/cursos/assistir/${hashOf(place)}`)));
});
if (__VIDEO_API__) void import('./remote.ts').then((m) => m.remote(__VIDEO_API__, root, drawCard));

/* ---- Start. An old address has the path only after the #. */
const old = PATHS.find((p) => location.hash === `#cursos-${p}`);
state = { ...readHere(), ...(old && !state.path ? { path: old } : {}) };
// Whatever words the address used, the ones of today are what is copied and kept.
if (queryOf(state) !== location.search) history.replaceState(history.state, '', url(`/cursos/${queryOf(state)}`));
showFine(FINE.some((name) => state[name] && !(name === 'theme' && chips.some((a) => chipOf.get(a)?.value === state.theme))));
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-card-menu]')) b.hidden = false;
draw();
async function read(): Promise<void> {
  try { items = await readItems(); interests = ((await (await library).pref<ThemeId[]>(INTERESTS)) ?? []).filter((x) => typeof x === 'string'); kept = 'yes'; } catch { kept = 'no'; }
  draw();
}
void read().then(() => { if (document.readyState !== 'loading') frame.back(); });
onChange(() => void read());
