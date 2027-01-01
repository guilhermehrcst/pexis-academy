// Where the lines of a chart go. What comes here was chosen by a program: the number of lines is counted, never reached by adding, which between
// numbers that are almost the same would not end.
const nice = (span: number): number => { const p = 10 ** Math.floor(Math.log10(span)); const f = span / p; return (f > 5 ? 10 : f > 2 ? 5 : f > 1 ? 2 : 1) * p; };
export interface Axis { low: number; high: number; ticks: number[] }
/** `zero`: what is drawn from the ground, as a bar, has the ground in it. */
export function axis(values: readonly number[], zero = false): Axis {
  let least = Infinity;
  let most = -Infinity;
  for (const v of zero ? [0, ...values] : values) { if (v < least) least = v; if (v > most) most = v; }
  if (!values.length) [least, most] = [0, 1];
  // Apart by less than what a number of this size can tell, they are the same.
  const size = Math.max(Math.abs(least), Math.abs(most));
  if (most - least <= Math.max(size * 1e-10, 1e-300)) { const around = Math.max(1, size * 1e-3); least -= around; most += around; }
  const step = nice((most - least) / 5);
  const [from, to] = [Math.floor(least / step), Math.ceil(most / step)];
  return { low: from * step, high: to * step, ticks: Array.from({ length: Math.min(12, to - from + 1) }, (_, i) => Number(((from + i) * step).toPrecision(12))) };
}
