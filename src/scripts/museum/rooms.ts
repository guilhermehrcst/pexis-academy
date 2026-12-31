// The museum alive (src/pages/museu/index.astro): the address is the state (src/lib/museum/state.ts), a room or an object opens in place, and each
// room brings its model when it is first seen. Nothing is asked of any other address.
import { queryOf, readState, type State } from '../../lib/museum/state.ts';
import { url } from '../study/app.ts';
import { reduced } from '../notes/motion.ts';
import { msg } from '../../i18n/words/museum.ts';

const BASE = '/museu/';
const root = document.querySelector<HTMLElement>('[data-museum]:not(html)')!;
const hall = root.querySelector<HTMLElement>('[data-hall]')!;
const rooms = new Map([...root.querySelectorAll<HTMLElement>('[data-room]')].map((el) => [el.dataset['room']!, el]));
const siteTitle = document.title;
const MODELS = {
  solar: () => import('./solar.ts'), engine: () => import('./engine.ts'), programs: () => import('./programs.ts'), balloon: () => import('./balloon.ts'), ruler: () => import('./ruler.ts'), atom: () => import('./atom.ts'),
} as const;
/** What a model gives back: told when its room is seen and when it is left, so nothing moves out of sight. */
export interface Model { seen(on: boolean): void }
const models = new Map<string, Promise<Model>>();

let state = readState(location.search, location.hash);
const objectIn = (room: HTMLElement, id: string | null): HTMLElement | null => (id ? [...room.querySelectorAll<HTMLElement>('[data-object]')].find((x) => x.dataset['object'] === id) ?? null : null);
function draw(): void {
  const room = state.exhibition ? rooms.get(state.exhibition)! : null;
  const object = room && objectIn(room, state.object);
  // An object that is not in this room: the room.
  if (state.object && !object) state = { ...state, object: null };
  root.dataset['live'] = '';
  hall.hidden = !!room;
  for (const [id, el] of rooms) {
    el.hidden = el !== room;
    el.toggleAttribute('data-one', el === room && !!object);
    for (const f of el.querySelectorAll<HTMLElement>('[data-object]')) f.toggleAttribute('data-open', f === object);
    const kind = el.dataset['model'] as keyof typeof MODELS;
    const on = el === room && !object;
    if (on && !models.has(id)) models.set(id, MODELS[kind]().then((x) => x.start(el)));
    void models.get(id)?.then((x) => x.seen(on && state.exhibition === id && !state.object));
  }
  root.querySelector<HTMLElement>('[data-gone]')!.hidden = !!room || !new URLSearchParams(location.search).has('exposicao');
  if (room) {
    const title = room.querySelector<HTMLElement>('[data-room-title]')!;
    // The title of the museum is away with the hall: what is open is the first heading, and the others follow it.
    for (const el of room.querySelectorAll('h2, h3, h4')) el.setAttribute('aria-level', String(Number(el.tagName[1]) - 1));
    object?.querySelector('h4')!.setAttribute('aria-level', '1');
    const back = room.querySelector<HTMLAnchorElement>('[data-back]')!;
    back.href = url(BASE + queryOf(object ? { exhibition: state.exhibition } : {}));
    back.querySelector('[data-back-label]')!.textContent = msg(object ? 'object.back' : 'room.back');
    document.title = `${(object?.querySelector('h4') ?? title).textContent} | ${msg('page.name')} | Paulex Edu`;
  } else document.title = siteTitle;
  document.documentElement.removeAttribute('data-wait');
}

/* ---- Going from one place to another. */
const inside = (href: string): State | null => { const u = new URL(href, location.href); return u.origin === location.origin && u.pathname === url(BASE) && (u.search || !u.hash) ? readState(u.search) : null; };
/** The picture grows from its place on the wall, where the browser knows how. */
function change(run: () => void, picture: Element | null | undefined, next: () => Element | null | undefined): void {
  if (reduced() || !('startViewTransition' in document)) { run(); return; }
  const name = (el: Element | null | undefined, on: boolean) => { if (el instanceof HTMLElement) el.style.viewTransitionName = on ? 'mu-picture' : ''; };
  name(picture, true);
  const moving = document.startViewTransition(() => { name(picture, false); run(); name(next(), true); });
  void moving.finished.finally(() => name(next(), false));
}
function go(to: State, from?: Element | null): void {
  history.replaceState({ ...(history.state as object | null), y: scrollY }, '');
  history.pushState({}, '', url(BASE + queryOf(to)));
  change(() => {
    state = to;
    draw();
    scrollTo({ top: 0, behavior: 'instant' });
    const room = state.exhibition && rooms.get(state.exhibition);
    (room ? (state.object ? objectIn(room, state.object)?.querySelector<HTMLElement>('h4') : room.querySelector<HTMLElement>('[data-room-title]')) : null)?.focus({ preventScroll: true });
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
addEventListener('popstate', () => {
  state = readState(location.search);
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
  const room = state.exhibition && rooms.get(state.exhibition);
  if (!button || !room) return;
  const title = room.querySelector('[data-room-title]')!.textContent!;
  const address = url(BASE + queryOf({ exhibition: state.exhibition }));
  void import('../learn/kept.ts').then((kept) => (button.matches('[data-note]') ? kept.toNotes(`exhibition:${state.exhibition}`, title, new URL(address, location.href).href) : kept.share(title, new URL(address, location.href).href)));
});

/* ---- Start. The address without the fragment that serves whoever has no script. */
if (state.exhibition) history.replaceState(history.state, '', url(BASE + queryOf(state)));
draw();
const y = (history.state as { y?: number } | null)?.y;
if (y) scrollTo({ top: y, behavior: 'instant' });
