// The last picture of the Home: six lines, one for each area of knowledge, arrive apart, run together for a while and leave in
// another order. Drawn by calculation at build time; tests/home-motion.test.ts reads it.
import { AREA_ORDER, type AreaId } from '../taxonomy.ts';

export const WEAVE = { width: 1440, height: 420, stroke: 16 } as const;
const LEAVES = [3, 5, 1, 4, 0, 2];
export function weave(): { area: AreaId; d: string }[] {
  const { width: w, height: h, stroke } = WEAVE;
  const apart = (row: number) => 40 + (row * (h - 80)) / 5;
  return AREA_ORDER.map((area, i) => {
    const [from, mid, to] = [apart(i), h / 2 + (i - 2.5) * stroke, apart(LEAVES[i]!)].map((y) => Math.round(y)) as [number, number, number];
    return { area, d: `M-20 ${from}C${w * 0.22} ${from} ${w * 0.2} ${mid} ${w * 0.4} ${mid}H${w * 0.6}C${w * 0.8} ${mid} ${w * 0.78} ${to} ${w + 20} ${to}` };
  });
}
