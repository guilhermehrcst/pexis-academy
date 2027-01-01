// What is wider than its place and scrolls sideways can be reached by keyboard, with a name, while it is wider, and is no stop on the
// way when it fits.
export function scrollable(boxes: Iterable<HTMLElement>, name: (box: HTMLElement) => string): void {
  const mark = (box: HTMLElement): void => {
    const over = box.scrollWidth > box.clientWidth + 1;
    if (over === box.hasAttribute('data-over')) return;
    box.toggleAttribute('data-over', over);
    if (over) { box.tabIndex = 0; box.setAttribute('role', 'group'); box.setAttribute('aria-label', name(box)); }
    else for (const a of ['tabindex', 'role', 'aria-label']) box.removeAttribute(a);
  };
  const seen = new ResizeObserver((all) => { for (const e of all) mark(e.target instanceof HTMLElement && e.target.hasAttribute('data-scrolls') ? e.target : e.target.parentElement!); });
  for (const box of boxes) { box.setAttribute('data-scrolls', ''); seen.observe(box); for (const inside of box.children) seen.observe(inside); }
}
