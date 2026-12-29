// The mathematics behind the laboratory. Pure and tested: what a student sees move is computed here.
export const gcd = (a: number, b: number): number => { while (b) [a, b] = [b, a % b]; return Math.abs(a); };
export const lcm = (a: number, b: number): number => (a && b ? Math.abs(a * b) / gcd(a, b) : 0);

export interface Fraction { n: number; d: number }
export const simplify = ({ n, d }: Fraction): Fraction => { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
/** a + b written over the least common denominator, and simplified. */
export function addFractions(a: Fraction, b: Fraction): { d: number; an: number; bn: number; sum: Fraction } {
  const d = lcm(a.d, b.d);
  const an = (a.n * d) / a.d;
  const bn = (b.n * d) / b.d;
  return { d, an, bn, sum: simplify({ n: an + bn, d }) };
}

/** f(x) = a(x − h)² + k: its coefficients and real roots. */
export function parabola(a: number, h: number, k: number): { b: number; c: number; delta: number; roots: number[] } {
  const b = -2 * a * h;
  const c = a * h * h + k;
  // From the vertex, not from b² − 4ac: the same number without the rounding error at a double root.
  const delta = -4 * a * k;
  if (a === 0 || delta < 0) return { b, c, delta, roots: [] };
  const half = Math.sqrt(-k / a);
  return { b, c, delta, roots: half === 0 ? [h] : [h - half, h + half] };
}

/** Repeatable chance: the same seed gives the same throws. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const die = (chance: () => number): number => 1 + Math.floor(chance() * 6);
/** The 36 equally likely results of two dice, by their sum (index 0 is the sum 2). */
export const TWO_DICE = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1] as const;

export const mean = (values: readonly number[]): number => values.reduce((s, v) => s + v, 0) / values.length;
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The next challenge: the easiest one not yet solved, in the bank's order; null when all are solved. */
export function nextChallenge<Q extends { id: string; difficulty: number }>(questions: readonly Q[], solved: ReadonlySet<string>): Q | null {
  return [...questions].filter((q) => !solved.has(q.id)).sort((a, b) => a.difficulty - b.difficulty)[0] ?? null;
}
