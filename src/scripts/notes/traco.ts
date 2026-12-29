// The Traço in motion: the line of one subject becomes the line of another. Interruptible: pointing at a
// third subject midway bends the line from where it is.
import { SPRINGS } from '../../lib/notes/spring.ts';
import { ground, pathOf, traco, type Point, type TracoId } from '../../lib/notes/traco.ts';
import { reduced, springs } from './motion.ts';

const flat = (points: readonly Point[]): number[] => points.flatMap((p) => [p[0], p[1]]);
const pairs = (values: Float64Array): Point[] => Array.from({ length: values.length / 2 }, (_, i) => [values[2 * i]!, values[2 * i + 1]!] as const);

export interface LiveTraco { to(id: TracoId): void; readonly id: TracoId }

export function liveTraco(svg: SVGSVGElement): LiveTraco {
  let id = svg.dataset['traco'] as TracoId;
  const line = svg.querySelector('.traco-line')!;
  const soil = svg.querySelector('.traco-ground')!;
  const pen = springs(flat(traco(id)), SPRINGS.stroke, (v) => line.setAttribute('d', pathOf(pairs(v))), undefined, 0.05);
  const land = springs(flat(ground(id)), SPRINGS.stroke, (v) => soil.setAttribute('d', pathOf(pairs(v), true)), undefined, 0.1);
  return {
    get id() { return id; },
    to(next) {
      if (next === id) return;
      id = next;
      svg.dataset['traco'] = next;
      pen.to(flat(traco(next)));
      land.to(flat(ground(next)));
    },
  };
}

/** The one time a line draws itself: when the workspace opens. */
export function drawOn(svg: SVGSVGElement): void {
  if (reduced()) return;
  const line = svg.querySelector<SVGPathElement>('.traco-line')!;
  const length = line.getTotalLength();
  line.animate([{ strokeDasharray: length, strokeDashoffset: length }, { strokeDasharray: length, strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' });
}
