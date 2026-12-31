// What a balloon can lift. Both numbers are Santos-Dumont's (My Airships, 1904): the 630 cubic metres of hydrogen of his No. 6 lifted 690 kg, and
// common illuminating gas lifts about half as much.
export const LIFT = { hydrogen: 690 / 630, illuminating: 690 / 630 / 2 } as const;
export type Gas = keyof typeof LIFT;
/** Kilograms, everything included: envelope, basket, motor and people. */
export const lift = (volume: number, gas: Gas): number => volume * LIFT[gas];
export type Fate = 'up' | 'level' | 'down';
/** A couple of kilograms either way is a balloon in balance. */
export function fate(volume: number, load: number, gas: Gas): { lift: number; spare: number; fate: Fate } {
  const up = lift(volume, gas);
  const spare = up - load;
  return { lift: up, spare, fate: Math.abs(spare) <= 2 ? 'level' : spare > 0 ? 'up' : 'down' };
}
/** His aircraft: the volume he gives, and what it carried. `brazil`: varnished envelope 14, net 1.8, basket 6, guide rope 8, grapnel 3, himself 50
 *  and ballast 30. `six`: all it could lift, as he says it. */
export const AIRCRAFT = {
  brazil: { volume: 113, load: 112.8, gas: 'hydrogen' },
  six: { volume: 630, load: 690, gas: 'hydrogen' },
} as const satisfies Record<string, { volume: number; load: number; gas: Gas }>;
