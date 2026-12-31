// What moves on the Home besides the demonstration: lines that draw themselves the first time they are seen, the ring of
// the nine tools, the drawing beside the areas, the row of courses, and the narrow menu. Each is optional: without script
// everything is in its place, still. Nothing is stored and nothing is sent.
import type { TracoId } from '../../lib/notes/traco.ts';
import { liveTraco } from '../notes/traco.ts';
import { way } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/home.ts';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const all = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];

// Lines. Only the ones still below the window wait to be drawn, so nothing already seen disappears.
if (!still.matches) {
  const pen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      pen.unobserve(target);
      const line = target as SVGPathElement;
      const long = Math.ceil(line.getTotalLength());
      line.style.visibility = '';
      line.animate([{ strokeDasharray: long, strokeDashoffset: long }, { strokeDasharray: long, strokeDashoffset: 0 }], { duration: 1500, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' });
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  for (const line of all<SVGPathElement>('path[data-ink]')) {
    if (line.getBoundingClientRect().top < innerHeight) continue;
    line.style.visibility = 'hidden';
    pen.observe(line);
  }
}

// The ring: the dark part of the line goes from tool to tool, and the sentence with it.
const eco = document.querySelector<HTMLElement>('[data-eco]')!;
const now = eco.querySelector<SVGPathElement>('[data-eco-now]')!;
const tools = [...eco.querySelectorAll<HTMLElement>('[data-eco-tool]')];
const pause = eco.querySelector<HTMLButtonElement>('[data-eco-play]')!;
const ring = matchMedia('(min-width: 760px)');
const REACH = 0.055;
let at = 0;
let turn = 0;
let long = 0;
let wanted = !still.matches;
let seen = false;
let held = false;
let timer = 0;
/** Always forwards, over the end of the line too: the ring is closed. */
function visit(i: number): void {
  if (i === at) return;
  if (i < at) turn++;
  at = i;
  tools.forEach((t, n) => t.toggleAttribute('data-now', n === i));
  place();
}
function place(): void {
  long ||= now.getTotalLength();
  now.style.strokeDasharray = `${2 * REACH * long} ${(1 - 2 * REACH) * long}`;
  now.style.strokeDashoffset = `${-(turn + Number(tools[at]!.dataset['ecoTool']) - REACH) * long}`;
}
function tick(): void {
  window.clearInterval(timer);
  if (wanted && seen && !held && ring.matches && !document.hidden) timer = window.setInterval(() => visit((at + 1) % tools.length), 2600);
}
function want(on: boolean): void {
  wanted = on;
  eco.toggleAttribute('data-paused', !on);
  pause.setAttribute('aria-label', on ? msg('page.pausarAAnimacao') : msg('page.reproduzirAAnimacao'));
  tick();
}
tools.forEach((tool, i) => {
  const link = tool.querySelector('a')!;
  const hold = (on: boolean) => () => { held = on; if (on) visit(i); tick(); };
  link.addEventListener('pointerenter', hold(true));
  link.addEventListener('pointerleave', hold(false));
  link.addEventListener('focus', hold(true));
  link.addEventListener('blur', hold(false));
});
pause.addEventListener('click', () => want(!wanted));
pause.hidden = false;
place();
want(wanted);
still.addEventListener('change', () => want(!still.matches));
ring.addEventListener('change', tick);
document.addEventListener('visibilitychange', tick);
new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; tick(); }, { threshold: 0.3 }).observe(eco);

// One drawing for the six areas: it becomes the one pointed at, and its ground takes that area's colour.
const ground = document.querySelector<HTMLElement>('[data-area-art]')!;
const art = liveTraco(ground.querySelector('svg')!);
for (const area of all<HTMLElement>('[data-area]')) for (const type of ['pointerenter', 'focusin']) area.addEventListener(type, () => { art.to(area.dataset['area'] as TracoId); ground.dataset['hue'] = area.dataset['area']; });

// The row of courses scrolls by itself; the arrows are for who has no finger on it.
const row = document.querySelector<HTMLElement>('[data-row]')!;
const arrows = document.querySelector<HTMLElement>('[data-row-arrows]')!;
const [back, next] = [...arrows.querySelectorAll<HTMLButtonElement>('button')] as [HTMLButtonElement, HTMLButtonElement];
function ends(): void {
  const room = row.scrollWidth - row.clientWidth;
  arrows.hidden = room < 8;
  // aria-disabled, not disabled: a button that goes out while it is focused would drop the focus.
  back.setAttribute('aria-disabled', String(Math.abs(row.scrollLeft) < 8));
  next.setAttribute('aria-disabled', String(Math.abs(row.scrollLeft) > room - 8));
}
for (const b of [back, next]) b.addEventListener('click', () => row.scrollBy({ left: way * Number(b.dataset['rowTo']) * (row.firstElementChild!.getBoundingClientRect().width + 20), behavior: still.matches ? 'auto' : 'smooth' }));
row.addEventListener('scroll', ends, { passive: true });
new ResizeObserver(ends).observe(row);
