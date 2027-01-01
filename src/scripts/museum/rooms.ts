// The museum alive (src/pages/museu/index.astro): the address is the state (src/lib/museum/state.ts), a room, an object or a page of a volume opens in
// place, and each brings its model when it is first seen. Nothing is asked of any other address.
import { placeOf, queryOf, readPlace, readState, type Place, type State } from '../../lib/museum/state.ts';
import { url } from '../study/app.ts';
import { reduced } from '../notes/motion.ts';
import { msg } from '../../i18n/words/museum.ts';

const BASE = '/museu/';
const root = document.querySelector<HTMLElement>('[data-museum]:not(html)')!;
const hall = root.querySelector<HTMLElement>('[data-hall]')!;
const rooms = new Map([...root.querySelectorAll<HTMLElement>('[data-room]')].map((el) => [el.dataset['room']!, el]));
const leaves = new Map([...root.querySelectorAll<HTMLElement>('[data-page]')].map((el) => [el.id, el]));
const siteTitle = document.title;
const MODELS = {
  solar: () => import('./solar.ts'), engine: () => import('./engine.ts'), programs: () => import('./programs.ts'), balloon: () => import('./balloon.ts'), ruler: () => import('./ruler.ts'), atom: () => import('./atom.ts'), wind: () => import('./wind.ts'),
} as const;
/** What a model gives back: told when its room is seen and when it is left, so nothing moves out of sight. */
export interface Model { seen(on: boolean): void }
const models = new Map<string, Promise<Model>>();

/** Where the visitor is. A page of a volume is not in a room. */
interface Here extends State { place: Place | null }
const here = (query: string, hash = ''): Here => { const place = readPlace(query, hash); return { ...(place ? { exhibition: null, object: null } : readState(query, hash)), place }; };
const addressOf = (s: Here): string => (s.place ? placeOf(s.place) : queryOf(s));
const leafOf = (p: Place | null): HTMLElement | null => (p ? leaves.get(`${p.volume}-${p.page}`)! : null);
/** What is open and is not the hall. */
const open = (): HTMLElement | null => leafOf(state.place) ?? (state.exhibition ? rooms.get(state.exhibition)! : null);
const titleOf = (el: HTMLElement): HTMLElement => el.querySelector<HTMLElement>('[data-room-title], [data-page-title]')!;

let state = here(location.search, location.hash);
/** A model comes when its room or its page is first seen, and is told when it is left. */
function use(id: string, el: HTMLElement, kind: keyof typeof MODELS, on: boolean): void {
  if (on && !models.has(id)) models.set(id, MODELS[kind]().then((x) => x.start(el)));
  void models.get(id)?.then((x) => x.seen(on && open() === el && !state.object));
}
const objectIn = (room: HTMLElement, id: string | null): HTMLElement | null => (id ? [...room.querySelectorAll<HTMLElement>('[data-object]')].find((x) => x.dataset['object'] === id) ?? null : null);
function draw(): void {
  const room = state.exhibition ? rooms.get(state.exhibition)! : null;
  const object = room && objectIn(room, state.object);
  // An object that is not in this room: the room.
  if (state.object && !object) state = { ...state, object: null };
  root.dataset['live'] = '';
  const leaf = leafOf(state.place);
  hall.hidden = !!room || !!leaf;
  for (const [id, el] of leaves) {
    el.hidden = el !== leaf;
    if (el.querySelector('[data-wind]')) use(id, el, 'wind', el === leaf);
  }
  for (const [id, el] of rooms) {
    el.hidden = el !== room;
    el.toggleAttribute('data-one', el === room && !!object);
    for (const f of el.querySelectorAll<HTMLElement>('[data-object]')) f.toggleAttribute('data-open', f === object);
    use(id, el, el.dataset['model'] as keyof typeof MODELS, el === room && !object);
  }
  root.querySelector<HTMLElement>('[data-gone]')!.hidden = !!room || !!leaf || !/[?&](exposicao|volume)=/.test(location.search);
  // The title of the museum is away with the hall: what is open is the first heading, and the others follow it.
  for (const el of (room ?? leaf)?.querySelectorAll('h2, h3, h4') ?? []) el.setAttribute('aria-level', String(Number(el.tagName[1]) - 1));
  if (leaf) document.title = `${titleOf(leaf).textContent} | ${msg('page.name')} | Paulex Edu`;
  else if (room) {
    const title = titleOf(room);
    object?.querySelector('h4')!.setAttribute('aria-level', '1');
    const back = room.querySelector<HTMLAnchorElement>('[data-back]')!;
    back.href = url(BASE + queryOf(object ? { exhibition: state.exhibition } : {}));
    back.querySelector('[data-back-label]')!.textContent = msg(object ? 'object.back' : 'room.back');
    document.title = `${(object?.querySelector('h4') ?? title).textContent} | ${msg('page.name')} | Paulex Edu`;
  } else document.title = siteTitle;
  document.documentElement.removeAttribute('data-wait');
}

/* ---- Going from one place to another. */
const inside = (href: string): Here | null => { const u = new URL(href, location.href); return u.origin === location.origin && u.pathname === url(BASE) && (u.search || !u.hash) ? here(u.search) : null; };
/** The picture grows from its place on the wall, where the browser knows how. */
function change(run: () => void, picture: Element | null | undefined, next: () => Element | null | undefined): void {
  if (reduced() || !('startViewTransition' in document)) { run(); return; }
  const name = (el: Element | null | undefined, on: boolean) => { if (el instanceof HTMLElement) el.style.viewTransitionName = on ? 'mu-picture' : ''; };
  name(picture, true);
  const moving = document.startViewTransition(() => { name(picture, false); run(); name(next(), true); });
  void moving.finished.finally(() => name(next(), false));
}
function go(to: Here, from?: Element | null): void {
  history.replaceState({ ...(history.state as object | null), y: scrollY }, '');
  history.pushState({}, '', url(BASE + addressOf(to)));
  // A page is turned to the side it is on (volume.css).
  const turned = state.place && to.place ? to.place.page - state.place.page : 0;
  if (turned) document.documentElement.dataset['turn'] = turned > 0 ? 'next' : 'previous'; else delete document.documentElement.dataset['turn'];
  change(() => {
    state = to;
    draw();
    scrollTo({ top: 0, behavior: 'instant' });
    const seen = open();
    (seen && (state.object ? objectIn(seen, state.object)?.querySelector<HTMLElement>('h4') : titleOf(seen)))?.focus({ preventScroll: true });
  }, from, () => (state.object ? root.querySelector('[data-open] img') : null));
}
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
  const to = a && !a.target ? inside(a.href) : null;
  if (!a || !to) return;
  e.preventDefault();
  go(to, a.matches('[data-see]') ? a.querySelector('img') : null);
});
// The arrows turn the page, unless they are moving something else.
document.addEventListener('keydown', (e) => {
  const side = e.key === 'ArrowRight' ? 'next' : e.key === 'ArrowLeft' ? 'previous' : null;
  if (!side || !state.place || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (e.target as Element).closest('input, select, textarea, [data-sums], [contenteditable]')) return;
  const a = leafOf(state.place)!.querySelector<HTMLAnchorElement>(`.vo-turn [data-leaf="${side}"]`);
  if (a) { e.preventDefault(); go(inside(a.href)!); }
});
addEventListener('popstate', () => {
  state = here(location.search);
  draw();
  const y = (history.state as { y?: number } | null)?.y;
  scrollTo({ top: y ?? 0, behavior: 'instant' });
});
history.scrollRestoration = 'manual';
addEventListener('pagehide', () => history.replaceState({ ...(history.state as object | null), y: scrollY }, ''));

/* ---- What can be done with a room: a page of the notebook about it, and its address. */
for (const el of root.querySelectorAll<HTMLElement>('[data-doing]')) el.hidden = false;
root.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLButtonElement>('[data-note], [data-share]');
  const seen = open();
  if (!button || !seen) return;
  const title = titleOf(seen).textContent!;
  const address = url(BASE + addressOf({ ...state, object: null }));
  const key = state.place ? `volume:${state.place.volume}:${state.place.page}` : `exhibition:${state.exhibition}`;
  void import('../learn/kept.ts').then((kept) => (button.matches('[data-note]') ? kept.toNotes(key, title, new URL(address, location.href).href) : kept.share(title, new URL(address, location.href).href)));
});

/* ---- Start. The address without the fragment that serves whoever has no script. */
if (open()) history.replaceState(history.state, '', url(BASE + addressOf(state)));
draw();
const y = (history.state as { y?: number } | null)?.y;
if (y) scrollTo({ top: y, behavior: 'instant' });
