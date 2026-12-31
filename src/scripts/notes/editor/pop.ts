// Small windows of the editor: one at a time, beside what opened them, inside the part of the screen that the
// on-screen keyboard leaves free.
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { appear } from '../motion.ts';
import type { IconId } from '../../../lib/notes/icons.ts';

export interface Pop { el: HTMLElement; close(back?: boolean): void; place(): void }
let open: Pop | null = null;
export const closePop = (): void => open?.close();

/** Beside a box, below it when there is room. */
export function put(el: HTMLElement, box: DOMRect, above = false): void {
  const view = window.visualViewport;
  const [vx, vy, vw, vh] = [view?.offsetLeft ?? 0, view?.offsetTop ?? 0, view?.width ?? innerWidth, view?.height ?? innerHeight];
  const room = vh - 16;
  el.style.maxHeight = `${room}px`;
  const { offsetWidth: w, offsetHeight: hh } = el;
  const under = box.bottom + 8;
  const over = box.top - hh - 8;
  const top = above ? (over >= vy + 8 ? over : under) : under + hh <= vy + vh - 8 ? under : over >= vy + 8 ? over : vy + vh - hh - 8;
  el.style.left = `${Math.round(Math.max(vx + 8, Math.min(vx + vw - w - 8, box.left)))}px`;
  el.style.top = `${Math.round(Math.max(vy + 8, Math.min(vy + vh - hh - 8, top)))}px`;
}

interface Options { from?: HTMLElement | null; box?: () => DOMRect; label: string; role?: string; class?: string; above?: boolean; onclose?: () => void; keep?: (target: Node) => boolean }
export function pop(content: (Node | null)[], { from = null, box, label, role = 'dialog', class: name = '', above = false, onclose, keep }: Options): Pop {
  open?.close();
  const el = h('div', { class: `ed-pop ${name}`, role, 'aria-label': label, tabindex: '-1' }, ...content);
  const place = () => { if (el.isConnected) put(el, box ? box() : from!.getBoundingClientRect(), above); };
  const outside = (e: Event) => { const t = e.target as Node; if (!el.contains(t) && !from?.contains(t) && !keep?.(t)) self.close(); };
  const scrolled = (e: Event) => { if (!el.contains(e.target as Node)) place(); };
  const self: Pop = {
    el, place,
    close(back = false) {
      if (open !== self) return;
      open = null;
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', scrolled, true);
      window.visualViewport?.removeEventListener('resize', place);
      from?.setAttribute('aria-expanded', 'false');
      el.remove();
      onclose?.();
      if (back) from?.focus({ preventScroll: true });
    },
  };
  open = self;
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); self.close(true); } });
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('scroll', scrolled, true);
  window.visualViewport?.addEventListener('resize', place);
  from?.setAttribute('aria-expanded', 'true');
  document.body.append(el);
  place();
  appear(el);
  return self;
}

export interface Item { label: string; icon?: IconId; hint?: string; run: () => void; disabled?: boolean; danger?: boolean; pressed?: boolean; line?: boolean }
/** A menu: arrows move, Escape returns to what opened it. */
export function menu(items: (Item | null | false)[], options: Options): Pop {
  const buttons = items.filter((i): i is Item => Boolean(i)).flatMap((i) => [
    i.line ? h('hr', { role: 'separator' }) : null,
    h('button', { type: 'button', role: i.pressed === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': i.pressed === undefined ? null : String(i.pressed), tabindex: '-1', disabled: i.disabled ?? false, 'data-danger': i.danger ? '' : null, onclick: () => { self.close(); i.run(); } }, i.icon ? icon(i.icon) : null, h('span', {}, i.label), i.hint ? h('kbd', {}, i.hint) : null)]);
  const self = pop(buttons, { role: 'menu', class: 'ed-menu', ...options });
  self.el.addEventListener('keydown', (e) => {
    const list = [...self.el.querySelectorAll<HTMLButtonElement>('button:enabled')];
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); list[(to + list.length) % list.length]?.focus(); }
    else if (e.key === 'Tab') self.close();
    else if (e.key.length === 1 && /\p{L}/u.test(e.key) && !e.ctrlKey && !e.metaKey) { const next = [...list.slice(at + 1), ...list].find((b) => b.textContent!.trim().toLowerCase().startsWith(e.key.toLowerCase())); next?.focus(); }
  });
  self.el.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
  return self;
}
export const button = (label: string, name: IconId, run: (e: Event) => void, more: Record<string, unknown> = {}): HTMLButtonElement =>
  h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square', 'aria-label': label, title: label, onclick: run, ...more }, icon(name));
