// Movement by script, for what CSS cannot do: things that follow a hand, and shapes that become others.
// Every animation here can be taken over at any moment, and none runs when the system asks for less motion.
import { advance, settled, type SpringConfig } from '../../lib/notes/spring.ts';

const still = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = (): boolean => still.matches;

export interface Springs {
  /** Heads to new targets from wherever it is, at the speed it has. */
  to(targets: ArrayLike<number>, velocity?: number): void;
  /** Goes there now, without moving through the way. */
  set(values: ArrayLike<number>): void;
  readonly values: Float64Array;
}

export function springs(initial: ArrayLike<number>, config: SpringConfig, draw: (values: Float64Array) => void, done?: () => void, tolerance = 0.01): Springs {
  const x = Float64Array.from(initial);
  const v = new Float64Array(x.length);
  const target = Float64Array.from(initial);
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    let resting = true;
    for (let i = 0; i < x.length; i++) {
      const [nx, nv] = advance(x[i]!, v[i]!, target[i]!, config, dt);
      x[i] = nx; v[i] = nv;
      if (!settled(nx, nv, target[i]!, tolerance)) resting = false;
    }
    if (resting) { x.set(target); v.fill(0); frame = 0; draw(x); done?.(); return; }
    draw(x);
    frame = requestAnimationFrame(tick);
  };
  const self: Springs = {
    values: x,
    to(targets, velocity) {
      target.set(targets);
      if (velocity !== undefined) v.fill(velocity);
      if (reduced()) { self.set(targets); done?.(); return; }
      if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
    },
    set(values) {
      cancelAnimationFrame(frame);
      frame = 0;
      x.set(values); target.set(values); v.fill(0);
      draw(x);
    },
  };
  return self;
}

const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const enter = (): string => token('--ease-enter') || 'ease-out';
/** Without the token there is no movement: what is announced still happens. */
const ms = (name: string): number => Number.parseFloat(token(name)) || 0;
/** Moves an element from an offset to its place with the system's curve. Layout already happened: only the
 *  compositor works. Called again midway, it starts from where the element is on screen. */
export function slide(el: HTMLElement, fromX: number, fromY = 0): Animation | null {
  if (reduced()) return null;
  for (const a of el.getAnimations()) if (a.id === 'slide') {
    const now = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    fromX += now.m41; fromY += now.m42;
    a.cancel();
  }
  return el.animate([{ transform: `translate(${fromX}px, ${fromY}px)` }, { transform: 'none' }], { duration: ms('--motion-panel'), easing: enter(), id: 'slide' });
}

/** The folding sidebar keeps pace with the page beside it: uncovered as it opens, its colour following as it closes. */
export function unfold(el: HTMLElement, from: number): void {
  if (reduced()) return;
  const d = from - el.offsetWidth;
  // A shadow is only as wide as what casts it: enough of them, side by side, reach the page.
  const colour = getComputedStyle(el).backgroundColor;
  const at = (scale: number) => Array.from({ length: Math.max(1, Math.ceil(d / el.offsetWidth)) }, (_, i) => `${(d - i * el.offsetWidth) * scale}px 0 0 ${colour}`).join(', ');
  el.animate(d < 0 ? [{ clipPath: `inset(0 ${-d}px 0 0)` }, { clipPath: 'inset(0)' }] : [{ boxShadow: at(1) }, { boxShadow: at(0) }], { duration: ms('--motion-panel'), easing: enter() });
}

/** Reveals what was just added, once, so the eye finds it. */
export function appear(el: HTMLElement): void {
  if (!reduced()) el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: ms('--motion-normal'), easing: enter() });
}

/** Says something new in place (the state of saving): the words change, softly. */
export function say(el: HTMLElement, text: string): void {
  if (el.textContent === text) return;
  el.textContent = text;
  if (!reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms('--motion-fast') });
}
