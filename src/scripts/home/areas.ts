// "O que você quer aprender?": the drawings of the disciplines make themselves the first time they are seen, and again when their
// card is pointed at; a level leaves only the areas that have something for it. Nothing here repeats by itself, and nothing is stored.
import { DISCIPLINES, type Stroke } from '../../lib/home/disciplines.ts';
import type { AreaId } from '../../lib/taxonomy.ts';
import { filterChips, still } from './chips.ts';

const root = document.querySelector<HTMLElement>('[data-learn]')!;
const cards = [...root.querySelectorAll<HTMLElement>('.discipline')];
const DRAW = 'cubic-bezier(0.6, 0, 0.2, 1)';
const GROW = 'cubic-bezier(0.22, 1, 0.36, 1)';

function frames({ how, from, by = 0 }: Stroke): Keyframe[] {
  if (how === 'grow') return [{ opacity: 0, transform: 'scale(0.05)' }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'none' }];
  if (how === 'rise') return [{ opacity: 0, transform: 'scaleY(0)' }, { opacity: 1, offset: 0.1 }, { opacity: 1, transform: 'none' }];
  if (how === 'turn') return [{ opacity: 0, transform: `rotate(${by}deg)` }, { opacity: 1, offset: 0.2 }, { opacity: 1, transform: 'none' }];
  void from;
  // The last hundredth is only there so that a round end does not show before its line begins.
  return [{ opacity: 0, strokeDasharray: '1 1', strokeDashoffset: '1' }, { opacity: 1, offset: 0.01 }, { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: '0' }];
}
const running = new WeakMap<HTMLElement, Animation[]>();
function draw(card: HTMLElement): void {
  if (still.matches || running.get(card)?.some((a) => a.playState === 'running')) return;
  const strokes = DISCIPLINES[card.dataset['area'] as AreaId];
  running.set(card, [...card.querySelectorAll<SVGPathElement>('path[data-stroke]')].map((path, i) => {
    const s = strokes[i]!;
    if (s.from) path.style.transformOrigin = `${s.from[0]}px ${s.from[1]}px`;
    path.style.visibility = '';
    return path.animate(frames(s), { delay: s.at, duration: s.lasts, easing: s.how ? GROW : DRAW, fill: 'backwards' });
  }));
}

// Only the ones still below the window wait to be drawn, so nothing already seen disappears.
if (!still.matches) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { seen.unobserve(target); draw(target as HTMLElement); }
  }, { threshold: 0.35 });
  for (const card of cards) if (card.getBoundingClientRect().top > innerHeight) { for (const p of card.querySelectorAll<SVGPathElement>('path')) p.style.visibility = 'hidden'; seen.observe(card); }
}
for (const card of cards) {
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') draw(card); });
  card.addEventListener('focusin', () => draw(card));
}

const levels = [...root.querySelectorAll<HTMLElement>('[data-level-of]')];
const home = new Map(cards.map((card) => [card, card.querySelector<HTMLAnchorElement>('[data-area-link]')!.getAttribute('href')!]));
filterChips(root.querySelector<HTMLElement>('[data-levels]')!, 'level', root.querySelector<HTMLElement>('.disciplines')!, (level) => {
  for (const card of cards) {
    const mine = [...card.querySelectorAll<HTMLElement>('[data-count]')];
    const count = mine.find((c) => c.dataset['count'] === level);
    card.hidden = Boolean(level) && !count;
    for (const c of mine) c.hidden = c !== count;
    const list = card.querySelector<HTMLElement>('.subjects');
    if (list) list.hidden = Boolean(level);
    card.querySelector('[data-area-link]')!.setAttribute('href', count?.dataset['href'] ?? home.get(card)!);
  }
  for (const li of levels) li.hidden = li.dataset['levelOf'] !== level;
});
root.toggleAttribute('data-ready', true);
for (const li of levels) li.hidden = true;
