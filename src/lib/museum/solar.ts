// The Solar System in numbers, and where each planet is on its orbit after some days. Read on 2026-12-31:
//   OpenStax, Astronomy 2e, appendix F: distance, period, eccentricity, mass, Mercury's and Venus's diameter and rotation.
//   NASA, "Facts" of each planet and of the Sun: the other diameters and rotations, and the time light takes.
// What it is not: a map of today's sky. Every planet starts where the drawing reads well; from there each one goes at its own pace, on
// its own ellipse (Kepler's equation). The tilt of the orbits and the pull between planets are left out.
export const PLANET_IDS = ['mercurio', 'venus', 'terra', 'marte', 'jupiter', 'saturno', 'urano', 'netuno'] as const;
export type PlanetId = (typeof PLANET_IDS)[number];
export interface Planet {
  id: PlanetId;
  /** Kilometres. */ diameter: number;
  /** Earths. */ mass: number;
  /** Astronomical units, the mean distance. */ au: number;
  /** Earth days around the Sun. */ year: number;
  /** Hours around itself. */ day: number;
  backwards?: true;
  eccentricity: number;
  /** Minutes light takes from the Sun. */ light: number;
  /** Radians, where it starts. */ start: number;
}
const YEAR = 365.25;
export const PLANETS: readonly Planet[] = [
  { id: 'mercurio', diameter: 4879, mass: 0.055, au: 0.39, year: 88, day: 59 * 24, eccentricity: 0.206, light: 3.2, start: 2.2 },
  { id: 'venus', diameter: 12104, mass: 0.815, au: 0.72, year: 224.7, day: 243 * 24, backwards: true, eccentricity: 0.007, light: 6, start: 5.4 },
  { id: 'terra', diameter: 12756, mass: 1, au: 1, year: 365.2, day: 23.9, eccentricity: 0.017, light: 8, start: 0.7 },
  { id: 'marte', diameter: 6779, mass: 0.11, au: 1.52, year: 687, day: 24.6, eccentricity: 0.093, light: 13, start: 3.7 },
  { id: 'jupiter', diameter: 140_000, mass: 318, au: 5.2, year: 11.86 * YEAR, day: 9.9, eccentricity: 0.048, light: 43, start: 0.1 },
  { id: 'saturno', diameter: 117_000, mass: 95.2, au: 9.54, year: 29.46 * YEAR, day: 10.7, eccentricity: 0.056, light: 80, start: 2.6 },
  { id: 'urano', diameter: 50_700, mass: 14.5, au: 19.19, year: 84.01 * YEAR, day: 17, eccentricity: 0.046, light: 160, start: 4.4 },
  { id: 'netuno', diameter: 49_200, mass: 17.2, au: 30.06, year: 164.82 * YEAR, day: 16, eccentricity: 0.01, light: 240, start: 5.7 },
];
export const SUN = { diameter: 1_400_000 } as const;
/** Millions of kilometres in one astronomical unit. */
export const AU = 149.6;

/** The eccentric anomaly, from how much of the year has gone (Newton's method). */
export function anomaly(mean: number, e: number): number {
  let E = e < 0.8 ? mean : Math.PI;
  for (let i = 0; i < 12; i++) { const d = (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-10) break; }
  return E;
}
/** Where it is, in astronomical units, with the Sun at 0, 0. */
export function place(p: Planet, days: number): { x: number; y: number } {
  const mean = p.start + (2 * Math.PI * days) / p.year;
  const E = anomaly(mean, p.eccentricity);
  return { x: p.au * (Math.cos(E) - p.eccentricity), y: p.au * Math.sqrt(1 - p.eccentricity ** 2) * Math.sin(E) };
}
export const laps = (p: Planet, days: number): number => Math.floor(days / p.year);

export const SCALES = ['close', 'near', 'true'] as const;
export type Scale = (typeof SCALES)[number];
/** How far from the middle something `au` away is drawn, from 0 to 1. `true` and `near` (to Mars) keep the proportion; `close` draws the
 *  orbits side by side, evenly, and only their order is right. null: outside the drawing. */
export function reach(au: number, scale: Scale): number | null {
  if (scale === 'true') return au / 31;
  if (scale === 'near') return au > 1.8 ? null : au / 1.8;
  const at = PLANETS.map((p) => p.au);
  const i = at.findIndex((x) => x >= au);
  const step = (n: number): number => (n + 2) / (PLANETS.length + 1.35);
  if (i < 0) return step(at.length - 1) * (au / at.at(-1)!);
  if (i === 0) return step(0) * (au / at[0]!);
  return step(i - 1) + (step(i) - step(i - 1)) * ((au - at[i - 1]!) / (at[i]! - at[i - 1]!));
}

/** The drawing goes from -100 to 100, seen from above. */
const drawn = (x: number, y: number, scale: Scale): { x: number; y: number } | null => {
  const r = Math.hypot(x, y);
  const at = reach(r, scale);
  return at === null ? null : { x: (x / r) * at * 100, y: (-y / r) * at * 100 };
};
export const dot = (p: Planet, days: number, scale: Scale): { x: number; y: number } | null => { const q = place(p, days); return drawn(q.x, q.y, scale); };
export function orbit(p: Planet, scale: Scale): string {
  const points = Array.from({ length: 96 }, (_, i) => dot(p, (p.year * i) / 96, scale));
  return points.includes(null) ? '' : `M${points.map((q) => `${q!.x.toFixed(2)} ${q!.y.toFixed(2)}`).join('L')}Z`;
}
