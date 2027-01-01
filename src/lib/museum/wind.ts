// To go and come back with a wind along the way. Santos-Dumont explains it in My Airships (1904), chapter VIII, with a steamboat on a river: the
// wind is added to the speed of the air-ship one way and taken from it the other.
/** Kilometres from the park of the Aéro Club to the Eiffel Tower, and the minutes the Deutsch prize gave for both ways (chapter XII). */
export const COURSE = { way: 5.5, limit: 30 } as const;
export interface Trip { /** Minutes with the wind, against it, and both. Infinity: it does not come back. */ out: number; back: number; total: number; inTime: boolean }
/** Both speeds in kilometres per hour. */
export function trip(air: number, wind: number): Trip {
  const out = (COURSE.way / (air + wind)) * 60;
  const back = air > wind ? (COURSE.way / (air - wind)) * 60 : Infinity;
  return { out, back, total: out + back, inTime: out + back <= COURSE.limit + 1e-9 };
}
/** The least speed in the air that is in time: the root of v² − (2d/t)v − w² = 0. */
export function needed(wind: number): number {
  const half = COURSE.way / (COURSE.limit / 60);
  return half + Math.sqrt(half * half + wind * wind);
}
/** The wind the Meteorological Bureau told him of, at the height of the Tower: 6 metres per second. */
export const REPORTED = 6 * 3.6;
