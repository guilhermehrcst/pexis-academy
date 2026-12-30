// What every Notes+ page has: the sidebar, the theme, the recent pages and the search.
import { pageTitle } from '../../lib/notes/model.ts';
import { SPRINGS } from '../../lib/notes/spring.ts';
import { h, url } from '../study/app.ts';
import { library, onChange } from './store.ts';
import { reduced, slide, springs, unfold } from './motion.ts';
import { openFinder } from './finder.ts';

const root = document.documentElement;
const side = document.querySelector<HTMLElement>('[data-sidebar]')!;
const scrim = document.querySelector<HTMLElement>('[data-scrim]')!;
const main = document.querySelector<HTMLElement>('.nt-main')!;
const toggles = [...document.querySelectorAll<HTMLButtonElement>('[data-side-toggle]')];
const wide = window.matchMedia('(min-width: 1100px)');

/* ---- The page scrolls inside its frame, so what the browser does only for a whole window is done here. */
// The place in the page belongs to its entry in the history: back, forward and reload return to it.
const place = (): number | undefined => (history.state as { y?: number } | null)?.y;
const back = () => { const y = place(); if (y !== undefined) main.scrollTo({ top: y, behavior: 'instant' }); };
const keep = () => { if (place() !== main.scrollTop) history.replaceState({ ...(history.state as object | null), y: main.scrollTop }, ''); };
history.scrollRestoration = 'manual';
document.addEventListener('DOMContentLoaded', back);
// Safari brings a page back from memory with its frame at the top, and says so with a scroll: this comes first.
addEventListener('pageshow', () => { back(); keep(); });
let idle = 0;
main.addEventListener('scroll', () => { clearTimeout(idle); if (document.readyState === 'complete') idle = window.setTimeout(keep, 150); }, { passive: true });
addEventListener('popstate', back);
addEventListener('pagehide', keep);
// With nothing focused, the keys that scroll a window scroll the page.
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.target !== document.body || e.ctrlKey || e.metaKey || e.altKey || main.inert) return;
  const screen = main.clientHeight * 0.875;
  const by = { ArrowDown: 40, ArrowUp: -40, PageDown: screen, PageUp: -screen, ' ': e.shiftKey ? -screen : screen, Home: -main.scrollHeight, End: main.scrollHeight }[e.key];
  if (by === undefined) return;
  e.preventDefault();
  main.scrollBy({ top: by, behavior: Math.abs(by) === 40 ? 'instant' : 'auto' });
});
/** In a short window the places scroll too: the one the reader is in is shown. */
const here = () => side.querySelector('.nt-side-scroll [data-inside]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
here();

/* ---- Sidebar. Wide: it folds and the page moves over, laid out once. Narrow: a drawer held by a spring. */
const isOver = () => side.hasAttribute('data-over');
const isOpen = () => (wide.matches ? root.dataset['side'] !== 'rail' : isOver());
let opener: HTMLElement | null = null;
const inert = (on: boolean) => { main.inert = on; };

function label(): void {
  const open = isOpen();
  for (const b of toggles) {
    b.hidden = false;
    b.setAttribute('aria-expanded', String(open));
    if (b.closest('[data-sidebar]')) b.setAttribute('aria-label', open ? 'Recolher barra lateral' : 'Abrir barra lateral');
  }
}

/** 0 closed, 1 open. */
const drawer = springs([0], SPRINGS.panel, ([p]) => {
  side.style.transform = `translateX(${(p! - 1) * 104}%)`;
  scrim.style.opacity = String(Math.min(1, Math.max(0, p!)));
}, () => { if (drawer.values[0]! < 0.5) finishClose(); }, 0.002);
let closing = false;
function finishClose(): void {
  if (!closing) return;
  closing = false;
  side.removeAttribute('data-over');
  side.setAttribute('role', 'region');
  side.setAttribute('aria-label', 'Barra lateral');
  side.style.transform = '';
  scrim.style.opacity = '';
  label();
}
function openDrawer(from: HTMLElement): void {
  opener = from;
  closing = false;
  if (!isOver()) { side.setAttribute('data-over', ''); side.setAttribute('role', 'dialog'); side.setAttribute('aria-label', 'Menu'); if (!reduced()) drawer.set([0]); }
  scrim.style.pointerEvents = 'auto';
  inert(true);
  drawer.to([1]);
  label();
  here();
  side.querySelector<HTMLElement>('[data-side-toggle]')!.focus({ preventScroll: true });
}
function closeDrawer(velocity?: number): void {
  if (!isOver()) return;
  closing = true;
  inert(false);
  scrim.style.pointerEvents = '';
  opener?.focus({ preventScroll: true });
  drawer.to([0], velocity);
}
function fold(): void {
  const before = main.getBoundingClientRect().left;
  const width = side.offsetWidth;
  const next = isOpen() ? 'rail' : 'open';
  root.dataset['side'] = next;
  try { localStorage.setItem('paulex.side', next); } catch { /* the choice lasts for this page */ }
  slide(main, before - main.getBoundingClientRect().left);
  unfold(side, width);
  label();
}
for (const b of toggles) b.addEventListener('click', () => { if (wide.matches) fold(); else if (isOver() && !closing) closeDrawer(); else openDrawer(b); });
scrim.addEventListener('click', () => closeDrawer());
wide.addEventListener('change', () => { if (isOver()) { closing = true; inert(false); scrim.style.pointerEvents = ''; finishClose(); } label(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOver() && !closing) closeDrawer(); });
// The drawer keeps the keyboard while it is open.
side.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !isOver()) return;
  const stops = [...side.querySelectorAll<HTMLElement>('a, button')].filter((el) => el.offsetParent);
  const edge = e.shiftKey ? stops[0] : stops.at(-1);
  if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? stops.at(-1) : stops[0])?.focus(); }
});
// Pushed away by a finger: it follows, then leaves with the speed it was given.
side.addEventListener('pointerdown', (down) => {
  if (!isOver() || down.pointerType === 'mouse') return;
  const width = side.offsetWidth;
  let last = { x: down.clientX, t: down.timeStamp, v: 0 };
  let dragging = false;
  const move = (e: PointerEvent) => {
    const dx = e.clientX - down.clientX;
    if (!dragging && dx > -8) return;
    dragging = true;
    const dt = Math.max(1, e.timeStamp - last.t);
    last = { x: e.clientX, t: e.timeStamp, v: ((e.clientX - last.x) / width / dt) * 1000 };
    drawer.set([Math.min(1, 1 + (dx + 8) / width)]);
  };
  const up = () => {
    side.removeEventListener('pointermove', move);
    side.removeEventListener('pointerup', up);
    side.removeEventListener('pointercancel', up);
    if (!dragging) return;
    if (drawer.values[0]! < 0.6 || last.v < -0.8) closeDrawer(last.v); else drawer.to([1], last.v);
  };
  side.addEventListener('pointermove', move);
  side.addEventListener('pointerup', up);
  side.addEventListener('pointercancel', up);
});
label();

/* ---- The catalogue takes no part in the page transition: one towards it is given up here, or the browser
   reports an error there. */
addEventListener('pageswap', (e) => {
  const { viewTransition: t, activation } = e as Event & { viewTransition?: ViewTransition | null; activation?: { entry: { url: string | null } } | null };
  if (!t || activation?.entry.url?.includes('/notes/')) return;
  t.ready.catch(() => {});
  t.skipTransition();
});

/* ---- Theme: the new one opens from the button that asked for it. */
const select = document.querySelector<HTMLSelectElement>('[data-theme-select]')!;
const themes = document.querySelector<HTMLElement>('[data-themes]')!;
const buttons = [...themes.querySelectorAll<HTMLButtonElement>('[data-theme-set]')];
const press = () => { for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset['themeSet'] === select.value)); };
for (const b of buttons) b.addEventListener('click', () => {
  if (select.value === b.dataset['themeSet']) return;
  const { left, top, width, height } = b.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const change = () => { select.value = b.dataset['themeSet']!; select.dispatchEvent(new Event('change')); press(); };
  if (reduced() || !document.startViewTransition) { change(); return; }
  root.dataset['theming'] = '';
  const t = document.startViewTransition(change);
  t.ready.then(() => {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  t.finished.catch(() => {}).then(() => { delete root.dataset['theming']; });
});
themes.hidden = false;
// theme.js reads the saved choice on DOMContentLoaded, which comes after module scripts.
if (document.readyState === 'complete') press(); else document.addEventListener('DOMContentLoaded', () => press());

/* ---- Recent pages. */
const recent = document.querySelector<HTMLElement>('[data-recent]')!;
async function drawRecent(): Promise<void> {
  const list = (await (await library).pages()).filter((p) => p.trashedAt === null && p.archivedAt === null).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  recent.hidden = !list.length;
  recent.querySelector('ul')!.replaceChildren(...list.map((n) => h('li', {}, h('a', { class: 'nt-item', href: `${url('/notes/anotacoes/')}#${n.id}` }, h('span', {}, pageTitle(n))))));
}
const recents = () => { drawRecent().catch(() => {}); };
recents();
onChange(recents);

/* ---- Search. */
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-find-open]')) {
  b.hidden = false;
  if (/Mac|iPad|iPhone/.test(navigator.platform)) b.querySelector('kbd')!.textContent = '⌘ K';
  b.addEventListener('click', () => { closeDrawer(); openFinder(); });
}
document.addEventListener('keydown', (e) => {
  if (!e.defaultPrevented && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openFinder(); }
});

/* ---- Without a connection. After everything else, and not for who asked the browser to spare data. */
const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
if (import.meta.env.PROD && 'serviceWorker' in navigator && !saving) {
  const ask = () => setTimeout(() => { navigator.serviceWorker.register(url('/notes/sw.js'), { scope: url('/notes/'), updateViaCache: 'none' }).catch(() => { /* the site works as it did, with a connection */ }); }, 1500);
  if (document.readyState === 'complete') ask(); else addEventListener('load', ask, { once: true });
}
