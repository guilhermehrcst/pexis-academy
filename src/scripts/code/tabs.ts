// Tabs as they are expected to be: one stop for the Tab key, and arrows from one to the next.
import type { IconId } from '../../lib/notes/icons.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';

export function tabList<T extends string>(label: string, list: readonly (readonly [T, string, IconId?])[], choose: (id: T) => void, upright = false): HTMLElement {
  const el = h('div', { class: 'cl-tablist', role: 'tablist', 'aria-label': label, 'aria-orientation': upright ? 'vertical' : null }, ...list.map(([id, text, name], i) => h('button', { type: 'button', role: 'tab', 'data-tab': id, id: `cl-tab-${id}`, 'aria-controls': `cl-view-${id}`, 'aria-selected': String(i === 0), tabindex: i === 0 ? '0' : '-1', title: name ? text : null, 'aria-label': name ? text : null, onclick: () => choose(id) }, name ? icon(name) : text, name ? null : h('b', {}))));
  el.addEventListener('keydown', (e) => {
    const all = [...el.querySelectorAll<HTMLElement>('[role="tab"]:not([hidden])')];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, ...(upright ? { ArrowDown: at + 1, ArrowUp: at - 1 } : {}), Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined || at < 0) return;
    e.preventDefault();
    const next = all[(to + all.length) % all.length]!;
    next.focus();
    next.click();
  });
  if (!upright) {
    el.addEventListener('scroll', () => sides(el), { passive: true });
    // A list that was closed has no place to measure: what is chosen in it is brought in sight when it opens. A count makes a tab wider.
    const watch = new ResizeObserver((all) => { if (all.some((e) => e.target === el)) reveal(el); sides(el); });
    for (const t of [el, ...el.children]) watch.observe(t);
  }
  return el;
}
/** The sides where there are more tabs than what is seen (code.css draws the sign). */
const sides = (list: HTMLElement): void => { const left = list.scrollWidth - list.clientWidth - list.scrollLeft; list.dataset['more'] = [list.scrollLeft > 1 ? 'start' : '', left > 1 ? 'end' : ''].join(' ').trim(); };
/** The chosen tab whole, and clear of the signs. */
function reveal(list: HTMLElement): void {
  const on = list.querySelector('[aria-selected="true"]')?.getBoundingClientRect(), at = list.getBoundingClientRect();
  if (!on || list.scrollWidth <= list.clientWidth) return;
  list.scrollLeft += Math.min(0, on.left - at.left - SIGN) || Math.max(0, on.right - at.right + SIGN);
}
const SIGN = 26;
export const select = (list: HTMLElement, id: string): void => { for (const t of list.querySelectorAll<HTMLElement>('[role="tab"]')) { const on = t.dataset['tab'] === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; } reveal(list); };
export const asView = (id: string, el: HTMLElement): HTMLElement => { el.id = `cl-view-${id}`; el.setAttribute('role', 'tabpanel'); el.setAttribute('aria-labelledby', `cl-tab-${id}`); return el; };
