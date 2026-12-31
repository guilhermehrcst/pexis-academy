// The frame of a page that scrolls inside the window: its place in the history, the sidebar that folds or opens over the page,
// and the theme that opens from its button. Notes+ (shell.ts) and the courses (src/scripts/learn/) share it.
import { SPRINGS } from '../../lib/notes/spring.ts';
import { reduced, slide, springs, unfold } from './motion.ts';
import { way } from '../../i18n/core.ts';

export interface FrameOptions {
  /** Its pages: an address that has this in it. */
  within: string;
  names: { fold: string; unfold: string; side: string; menu: string };
}
/** `back`: to the place this entry of the history was left at. */
export interface Frame { closeDrawer(): void; back(): void; main: HTMLElement }

export function frame({ within, names }: FrameOptions): Frame {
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
  const keep = () => { if (place() !== main.scrollTop || !ours()) history.replaceState({ ...(history.state as object | null), y: main.scrollTop, of: location.pathname }, ''); };
  /** Going back, Safari already shows the entry it goes to while this page is leaving: what is written then would be written there. */
  const ours = () => (history.state as { of?: string } | null)?.of === location.pathname;
  history.scrollRestoration = 'manual';
  document.addEventListener('DOMContentLoaded', back);
  // Safari brings a page back from memory with its frame at the top, and says so with a scroll: this comes first.
  addEventListener('pageshow', () => { back(); keep(); });
  let idle = 0;
  main.addEventListener('scroll', () => { clearTimeout(idle); if (document.readyState === 'complete') idle = window.setTimeout(keep, 150); }, { passive: true });
  addEventListener('popstate', back);
  addEventListener('pagehide', () => { if (ours()) keep(); });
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
      if (b.closest('[data-sidebar]')) b.setAttribute('aria-label', open ? names.fold : names.unfold);
    }
  }

  /** 0 closed, 1 open. */
  const drawer = springs([0], SPRINGS.panel, ([p]) => {
    side.style.transform = `translateX(${way * (p! - 1) * 104}%)`;
    scrim.style.opacity = String(Math.min(1, Math.max(0, p!)));
  }, () => { if (drawer.values[0]! < 0.5) finishClose(); }, 0.002);
  let closing = false;
  function finishClose(): void {
    if (!closing) return;
    closing = false;
    side.removeAttribute('data-over');
    side.setAttribute('role', 'region');
    side.setAttribute('aria-label', names.side);
    side.style.transform = '';
    scrim.style.opacity = '';
    label();
  }
  function openDrawer(from: HTMLElement): void {
    opener = from;
    closing = false;
    if (!isOver()) { side.setAttribute('data-over', ''); side.setAttribute('role', 'dialog'); side.setAttribute('aria-label', names.menu); if (!reduced()) drawer.set([0]); }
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
      const dx = way * (e.clientX - down.clientX);
      if (!dragging && dx > -8) return;
      dragging = true;
      const dt = Math.max(1, e.timeStamp - last.t);
      last = { x: e.clientX, t: e.timeStamp, v: (way * (e.clientX - last.x) / width / dt) * 1000 };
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

  /* ---- Only pages of the same frame take part in the page transition: one towards another is given up here, or the
     browser reports an error there. */
  addEventListener('pageswap', (e) => {
    const { viewTransition: t, activation } = e as Event & { viewTransition?: ViewTransition | null; activation?: { entry: { url: string | null } } | null };
    if (!t || activation?.entry.url?.includes(within)) return;
    t.ready.catch(() => {});
    t.skipTransition();
  });

  /* ---- Theme: public/theme.js changes it; here the new one opens from the button that asked for it. */
  document.addEventListener('paulex:theme', (e) => {
    if (reduced() || !document.startViewTransition) return;
    e.preventDefault();
    const { change, button } = (e as CustomEvent<{ change: () => void; button: HTMLElement }>).detail;
    const { left, top, width, height } = button.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    root.dataset['theming'] = '';
    const t = document.startViewTransition(change);
    t.ready.then(() => {
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    t.finished.catch(() => {}).then(() => { delete root.dataset['theming']; });
  });
  return { closeDrawer: () => closeDrawer(), back, main };
}
