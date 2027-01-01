// What the gates ask, and how an answer becomes a word. No browser here: tests/gate/criteria.test.mjs holds it to what it says.
// A thing that was not measured is never approved: `null` is "not known", and it is not the same as false.

/** Web Vitals, in the limits the platform set for itself (the "good" band at the 75th percentile). */
export const LIMITS = { lcp: 2500, cls: 0.1, inp: 200 };
/** Two frames of a 60 Hz screen: a longer one is a frame the eye lost. */
export const LOST = 1000 / 60 * 1.5;

export const PROFILES = {
  celular: { width: 360, height: 800, dpr: 3, mobile: true, net: { down: 1.6, up: 0.75, rtt: 150 }, cpu: 4 },
  tablet: { width: 1024, height: 768, dpr: 2, mobile: true, net: { down: 10, up: 5, rtt: 40 }, cpu: 2 },
  fhd: { width: 1920, height: 1080, dpr: 1, mobile: false, net: { down: 10, up: 5, rtt: 40 }, cpu: 1 },
  qhd: { width: 2560, height: 1440, dpr: 1, mobile: false, net: { down: 10, up: 5, rtt: 40 }, cpu: 1 },
  '4k': { width: 3840, height: 2160, dpr: 1, mobile: false, net: { down: 10, up: 5, rtt: 40 }, cpu: 1 },
};

export const median = (list) => {
  const known = list.filter((n) => typeof n === 'number' && Number.isFinite(n)).sort((a, b) => a - b);
  if (!known.length) return null;
  const half = known.length >> 1;
  return known.length % 2 ? known[half] : (known[half - 1] + known[half]) / 2;
};
/** true, false, or null when there is nothing to compare. */
export const within = (value, limit) => (typeof value === 'number' && Number.isFinite(value) ? value <= limit : null);

export const WORDS = { approved: 'Aprovada', reserved: 'Aprovada com ressalvas', refused: 'Reprovada', unknown: 'Inconclusiva' };
/**
 * @param {{ id: string, critical: boolean, ok: boolean | null }[]} criteria
 * A critical thing that fails refuses; a critical thing not known leaves it open; any other of the two is a reservation.
 */
export function grade(criteria) {
  if (!criteria.length) return WORDS.unknown;
  const critical = criteria.filter((c) => c.critical);
  if (critical.some((c) => c.ok === false)) return WORDS.refused;
  if (!critical.length || critical.some((c) => c.ok !== true)) return WORDS.unknown;
  return criteria.every((c) => c.ok === true) ? WORDS.approved : WORDS.reserved;
}

/**
 * Packages with a known flaw that only the build runs, over files of this repository, and of which no page carries a line. Each was read
 * (docs/security.md, "Dependências"). One that is not here, whatever it is for, counts as if it reached the student.
 */
export const BUILD_ONLY = ['astro', 'svgo', 'css-select', 'css-what', 'domutils'];
/** From what npm audit says: how many flaws, high or critical, are outside that list, and how many packages of it have one. */
export function flaws(audit) {
  const all = audit?.vulnerabilities; if (!all || typeof all !== 'object') return null;
  const list = Object.entries(all).map(([name, v]) => ({ name, grave: v.severity === 'high' || v.severity === 'critical' }));
  return { reach: list.filter((v) => !BUILD_ONLY.includes(v.name)).map((v) => v.name), grave: list.filter((v) => v.grave && !BUILD_ONLY.includes(v.name)).map((v) => v.name), build: list.filter((v) => BUILD_ONLY.includes(v.name)).map((v) => v.name) };
}
