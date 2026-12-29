// The physics behind every moving thing in Notes+. A spring has no fixed duration: it starts from where the
// thing is, with the speed it already has, so a movement can be taken over at any moment without a jump.
// Pure: no DOM, no clock.

export interface SpringConfig { stiffness: number; damping: number }

/** The three springs of the system. One behaviour per role, never one per component. */
export const SPRINGS = {
  /** The Traço changing shape: loose, with a small overshoot, like a line settling on paper. */
  stroke: { stiffness: 90, damping: 15 },
  /** Drawers and sheets a finger can hold: arrives without bouncing, in the time of --motion-panel. */
  panel: { stiffness: 700, damping: 53 },
  /** Things held by the hand (handles, the scale): tight, follows closely. */
  handle: { stiffness: 420, damping: 34 },
} as const satisfies Record<string, SpringConfig>;

const STEP = 1 / 240;

/** Advances one value: returns the new position and speed after `seconds`. */
export function advance(x: number, v: number, target: number, { stiffness, damping }: SpringConfig, seconds: number): [number, number] {
  // A tab that slept hands us a huge step: past a quarter second the answer is the same as waiting.
  let left = Math.min(Math.max(seconds, 0), 0.25);
  while (left > 0) {
    const dt = Math.min(STEP, left);
    v += (stiffness * (target - x) - damping * v) * dt;
    x += v * dt;
    left -= dt;
  }
  return [x, v];
}

export const settled = (x: number, v: number, target: number, tolerance: number): boolean =>
  Math.abs(target - x) < tolerance && Math.abs(v) < tolerance * 10;

/** How long a spring from 0 to 1 takes to stay within half a percent, in milliseconds. */
export function settleTime(config: SpringConfig): number {
  let [x, v, t, last] = [0, 0, 0, 0];
  while (t < 3) {
    [x, v] = advance(x, v, 1, config, STEP);
    t += STEP;
    if (Math.abs(1 - x) > 0.005) last = t;
  }
  return Math.round((last * 1000) / 10) * 10;
}
