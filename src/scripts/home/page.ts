// What answers on the Home besides the title, the demonstration and the disciplines: the row of courses with its filter and its
// arrows, the three routes, and the six lines of the end. Each is optional: without script everything is in its place, still. Nothing is stored here
// and nothing is sent.
import { way } from '../../i18n/core.ts';
import { enter, filterChips, still } from './chips.ts';

/** Once, when a part of it is first seen; what is already on screen as the page opens is left as it is. */
function first(el: Element, act: () => void, wait?: () => void): void {
  if (still.matches || el.getBoundingClientRect().top < innerHeight) return;
  wait?.();
  const seen = new IntersectionObserver(([entry]) => { if (entry!.isIntersecting) { seen.disconnect(); act(); } }, { rootMargin: '0px 0px -12% 0px' });
  seen.observe(el);
}

// The row of courses scrolls by itself, with a finger, a wheel or the keyboard; the arrows are for who has none of them at hand.
const row = document.querySelector<HTMLElement>('[data-row]')!;
const cards = [...row.children] as HTMLElement[];
const arrows = document.querySelector<HTMLElement>('[data-row-arrows]')!;
const [back, next] = [...arrows.querySelectorAll<HTMLButtonElement>('button')] as [HTMLButtonElement, HTMLButtonElement];
function ends(): void {
  const room = row.scrollWidth - row.clientWidth;
  // Kept in place when there is nowhere to go, so that a filter does not move what is around it.
  arrows.style.visibility = room < 8 ? 'hidden' : '';
  // aria-disabled, not disabled: a button that goes out while it is focused would drop the focus.
  back.setAttribute('aria-disabled', String(Math.abs(row.scrollLeft) < 8));
  next.setAttribute('aria-disabled', String(Math.abs(row.scrollLeft) > room - 8));
}
for (const b of [back, next]) b.addEventListener('click', () => {
  const one = cards.find((c) => !c.hidden)!.getBoundingClientRect().width + 20;
  row.scrollBy({ left: way * Number(b.dataset['rowTo']) * one * Math.max(1, Math.floor(row.clientWidth / one) - 1), behavior: still.matches ? 'auto' : 'smooth' });
});
arrows.hidden = false;
row.addEventListener('scroll', ends, { passive: true });
new ResizeObserver(ends).observe(row);
first(row, () => enter(cards, 60));
filterChips(document.querySelector<HTMLElement>('[data-row-filter]')!, 'show', row, (show) => {
  const [by, value] = show.split(':');
  for (const card of cards) card.hidden = Boolean(show) && card.dataset[by!] !== value;
  row.scrollTo({ left: 0, behavior: 'instant' });
  ends();
});

// The routes: the line is drawn from stop to stop the first time it is seen, and the details of the stops open where they are.
const ready = document.querySelector<HTMLElement>('.ready')!;
for (const route of ready.querySelectorAll<HTMLElement>('.route')) {
  const more = route.querySelector<HTMLButtonElement>('[data-route-more]')!;
  more.hidden = false;
  more.addEventListener('click', () => { const open = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(open)); route.toggleAttribute('data-open', open); });
  const line = route.querySelector<SVGSVGElement>('.line')!;
  const stops = [...route.querySelectorAll<HTMLElement>('.n')];
  const DRAWS = 1000;
  first(route, () => {
    for (const el of [line, ...stops]) el.style.visibility = '';
    // The drawing itself is turned round where the page reads from the right.
    line.animate([{ clipPath: 'inset(-10px 100% -10px 0)' }, { clipPath: 'inset(-10px 0 -10px 0)' }], { duration: DRAWS, easing: 'linear' });
    stops.forEach((stop, i) => stop.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { delay: (DRAWS * (i + 0.5)) / stops.length - 60, duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
  }, () => { for (const el of [line, ...stops]) el.style.visibility = 'hidden'; });
}

// The six lines of the end come from the left and go on together.
const INK: KeyframeAnimationOptions = { duration: 1500, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' };
for (const line of document.querySelectorAll<SVGPathElement>('path[data-ink]')) first(line, () => {
  const long = Math.ceil(line.getTotalLength());
  line.style.visibility = '';
  line.animate([{ strokeDasharray: long, strokeDashoffset: long }, { strokeDasharray: long, strokeDashoffset: 0 }], INK);
}, () => { line.style.visibility = 'hidden'; });
