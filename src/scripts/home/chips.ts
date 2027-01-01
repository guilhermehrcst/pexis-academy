// A row of choices of which one is on, and what it filters: what goes fades out, what stays comes in one after the other. Without
// motion it only changes. Used by the courses and by the disciplines of the Home.
/** Asked again each time: it can change with the page open. What is moving then is brought to its end. */
export const still = matchMedia('(prefers-reduced-motion: reduce)');
still.addEventListener('change', () => { if (still.matches) for (const a of document.getAnimations()) if (a.playState === 'running') a.finish(); });

/** Once, when it is first seen: `parts` wait out of sight and `act` draws them. What is on screen as the page opens is left as it is, and
 *  nothing waits for who asks for less motion, be it before or after the page opened. */
export function first(el: Element, parts: readonly (HTMLElement | SVGElement)[], act: () => void): void {
  let done = false;
  const show = (on: boolean): void => { for (const p of parts) p.style.visibility = on ? '' : 'hidden'; };
  const seen = new IntersectionObserver((entries) => { if (entries.at(-1)!.isIntersecting) { done = true; seen.disconnect(); show(true); act(); } }, { rootMargin: '0px 0px -12% 0px' });
  const set = (): void => {
    if (done) return;
    const waits = !still.matches && el.getBoundingClientRect().top >= innerHeight;
    seen.disconnect();
    show(!waits);
    if (waits) seen.observe(el);
  };
  set();
  still.addEventListener('change', set);
}

/** One after the other, from a little below. */
export function enter(items: readonly Element[], step = 45): void {
  if (still.matches) return;
  items.slice(0, 8).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { delay: i * step, duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
}

/** `name`: the data attribute of the buttons that says what each one leaves. */
export function filterChips(chips: HTMLElement, name: string, list: HTMLElement, show: (value: string) => void): void {
  const buttons = [...chips.querySelectorAll<HTMLButtonElement>('button')];
  let last: Animation | undefined;
  const choose = async (button: HTMLButtonElement) => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
    button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
    last?.cancel();
    if (!still.matches) {
      const out = last = list.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
      try { await out.finished; } catch { return; } // another was chosen meanwhile
    }
    show(button.dataset[name]!);
    last?.cancel();
    enter([...list.children].filter((el) => !(el as HTMLElement).hidden));
  };
  for (const b of buttons) b.addEventListener('click', () => void choose(b));
  chips.hidden = false;
}
