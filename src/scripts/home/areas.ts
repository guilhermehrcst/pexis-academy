// "O que você quer aprender?": the drawing of each discipline makes itself the first time it is seen, each in its own way
// (src/lib/home/disciplines.ts), and answers with one gesture when its card is pointed at. Nothing here repeats by itself.
import { DISCIPLINES, type Again, type Stroke } from '../../lib/home/disciplines.ts';
import type { AreaId } from '../../lib/taxonomy.ts';
import { first, still } from './seen.ts';

const DRAW = 'cubic-bezier(0.6, 0, 0.2, 1)';
const GROW = 'cubic-bezier(0.22, 1, 0.36, 1)';
const LEAN = 680;

// The last hundredth is only there so that a round end does not show before its line begins.
const drawn: Keyframe[] = [{ opacity: 0, strokeDasharray: '1 1', strokeDashoffset: '1' }, { opacity: 1, offset: 0.01 }, { opacity: 1, strokeDasharray: '1 1', strokeDashoffset: '0' }];
/** From the start of a line to its end, which is where the mark is drawn: with the time of the line, it stays on its tip. */
function along(line: SVGPathElement): Keyframe[] {
  const long = line.getTotalLength();
  const end = line.getPointAtLength(long);
  return Array.from({ length: 25 }, (_, i) => { const p = line.getPointAtLength((long * i) / 24); return { transform: `translate(${(p.x - end.x).toFixed(2)}px, ${(p.y - end.y).toFixed(2)}px)` }; });
}
function frames({ how, by = 0, along: line = 0 }: Stroke, paths: readonly SVGPathElement[]): Keyframe[] {
  if (how === 'grow') return [{ opacity: 0, transform: 'scale(0.05)' }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'none' }];
  if (how === 'rise') return [{ opacity: 0, transform: 'scaleY(0)' }, { opacity: 1, offset: 0.1 }, { opacity: 1, transform: 'none' }];
  if (how === 'turn') return [{ opacity: 0, transform: `rotate(${by}deg)` }, { opacity: 1, offset: 0.2 }, { opacity: 1, transform: 'none' }];
  return how === 'travel' ? along(paths[line]!) : drawn;
}
const pivot = (path: SVGPathElement, [x, y]: readonly [number, number]): void => { path.style.transformOrigin = `${x}px ${y}px`; };
function lean(path: SVGPathElement, a: Again & { how: 'lean' }, from = 0): Animation {
  pivot(path, a.about);
  return path.animate([{ transform: 'none' }, { transform: `rotate(${a.by}deg)`, offset: 0.35 }, { transform: `rotate(${-a.by / 3}deg)`, offset: 0.7 }, { transform: 'none' }], { delay: from + (a.after ?? 0), duration: LEAN, easing: 'ease-in-out' });
}

for (const card of document.querySelectorAll<HTMLElement>('.discipline')) {
  const strokes = DISCIPLINES[card.dataset['area'] as AreaId];
  const paths = [...card.querySelectorAll<SVGPathElement>('path[data-stroke]')];
  const ends = Math.max(...strokes.map((s) => s.at + s.lasts));
  let running: Animation[] = [];
  const draw = (): void => {
    running = strokes.flatMap((s, i) => {
      const path = paths[i]!;
      if (s.from) pivot(path, s.from);
      const made = path.animate(frames(s, paths), { delay: s.at, duration: s.lasts, easing: s.how && s.how !== 'travel' ? GROW : DRAW, fill: 'backwards' });
      // The point is not there before its line.
      if (s.how === 'travel') return [made, path.animate([{ opacity: 0 }, { opacity: 1 }], { delay: s.at, duration: 120, fill: 'backwards' })];
      return s.again?.how === 'lean' && s.again.settles ? [made, lean(path, s.again, ends)] : [made];
    });
  };
  const answer = (): void => {
    if (still.matches || running.some((a) => a.playState === 'running')) return;
    running = strokes.flatMap((s, i) => {
      if (!s.again) return [];
      if (s.again.how === 'lean') return [lean(paths[i]!, s.again)];
      return [paths[i]!.animate(s.again.how === 'draw' ? drawn : along(paths[s.along!]!), { duration: 760, easing: DRAW })];
    });
  };
  // Only the ones still below the window wait to be drawn, so nothing already seen disappears.
  first(card, paths, draw);
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') answer(); });
  card.addEventListener('focusin', answer);
}
