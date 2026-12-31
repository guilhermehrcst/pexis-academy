// The gold foil. A particle with positive charge passes by an atom whose positive charge is either gathered in a tiny nucleus (Rutherford) or
// spread over the whole atom (Thomson). The push between charges is Coulomb's; the sizes, the charge and the speed are chosen so that the
// drawing can be followed, and the nucleus is far bigger than it should be. It shows why, not how much.
export type Atom = 'nucleus' | 'spread';
export interface Shot { path: { x: number; y: number }[]; /** Degrees between where it came from and where it goes. */ angle: number }
const RADIUS = 1;
const PUSH = 0.026;
const push = (r: number, atom: Atom): number => (atom === 'spread' && r < RADIUS ? (PUSH * r) / RADIUS ** 3 : PUSH / Math.max(r, 0.02) ** 2);
/** `aside`: how far from the middle it comes, in radii of the atom. */
export function shoot(aside: number, atom: Atom): Shot {
  let [x, y, vx, vy] = [-2.2, aside, 1, 0];
  const path = [{ x, y }];
  const pull = (): [number, number] => { const r = Math.hypot(x, y) || 1e-6; const f = push(r, atom); return [(f * x) / r, (f * y) / r]; };
  let [ax, ay] = pull();
  for (let i = 0; i < 6000 && Math.abs(x) <= 2.2 && Math.abs(y) <= 2.2; i++) {
    // Closer, slower: near the nucleus the push changes a lot in a very short way.
    const dt = Math.min(0.02, 0.05 * Math.hypot(x, y));
    x += vx * dt + (ax * dt * dt) / 2; y += vy * dt + (ay * dt * dt) / 2;
    const [bx, by] = pull();
    vx += ((ax + bx) * dt) / 2; vy += ((ay + by) * dt) / 2;
    [ax, ay] = [bx, by];
    path.push({ x, y });
  }
  return { path, angle: (Math.abs(Math.atan2(vy, vx)) * 180) / Math.PI };
}
/** Where the nth particle comes from: spread evenly over the beam, always the same way. */
export const aside = (n: number): number => (((n * 0.618_033_988_75) % 1) * 2 - 1) * 1.05;
export type Count = 'through' | 'turned' | 'back';
export const countOf = (angle: number): Count => (angle > 90 ? 'back' : angle > 10 ? 'turned' : 'through');
