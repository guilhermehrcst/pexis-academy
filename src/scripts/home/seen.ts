// What is made the first time it is seen, and who asks for less motion. Used by everything that moves on the Home.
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
