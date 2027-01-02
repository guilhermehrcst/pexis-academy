import type { Layout } from '../../lib/code/layout.ts';

// What this device prefers: letters, widths, what is open. Never what is in a project.
const PREFS = 'paulex-code-prefs';
/** `size` 0: the one that suits the device. */
export interface Prefs { size: number; line: number; ligatures: boolean; wrap: boolean; minimap: boolean; live: boolean; /** The small robot of PCode is on the page. */ orbit: boolean; side: number; right: number; results: number; sideOpen: boolean; resultsOpen: boolean }
export const prefs: Prefs = { size: 0, line: 1.65, ligatures: true, wrap: false, minimap: false, live: false, orbit: true, side: 240, right: 420, results: 220, sideOpen: true, resultsOpen: true };
try {
  const was = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Record<string, unknown>;
  for (const k of Object.keys(prefs) as (keyof Prefs)[]) if (typeof was[k] === typeof prefs[k] && (typeof was[k] !== 'number' || Number.isFinite(was[k]))) (prefs as unknown as Record<string, unknown>)[k] = was[k];
} catch { /* The page is as new. */ }
export const keepPrefs = (): void => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* Only for this visit. */ } };
export const SIZES = [11, 12, 13, 14, 15, 16, 18, 20, 24] as const;
export const LINES = [1.4, 1.5, 1.65, 1.8, 2] as const;

/* Where the files of each project are, when they are in two groups: only for this device, and only the last projects. It is not in the project, which
   is the same wherever it goes. */
const PLACES = 'paulex-code-places';
const MOST = 40;
/** What src/scripts/code/data.ts erases with the projects. */
export const OWN_KEYS: readonly string[] = [PREFS, PLACES];
const places = (): Record<string, unknown> => { try { const all: unknown = JSON.parse(localStorage.getItem(PLACES) ?? '{}'); return typeof all === 'object' && all !== null && !Array.isArray(all) ? (all as Record<string, unknown>) : {}; } catch { return {}; } };
export const placeOf = (id: string): unknown => { const all = places(); return Object.hasOwn(all, id) ? all[id] : null; };
export function keepPlace(id: string, layout: Layout | null): void {
  const { [id]: was, ...rest } = places();
  if (!was && !layout) return;
  const all = { ...Object.fromEntries(Object.entries(rest).slice(-(MOST - 1))), ...(layout ? { [id]: layout } : {}) };
  try { if (Object.keys(all).length) localStorage.setItem(PLACES, JSON.stringify(all)); else localStorage.removeItem(PLACES); } catch { /* Only for this visit. */ }
}
