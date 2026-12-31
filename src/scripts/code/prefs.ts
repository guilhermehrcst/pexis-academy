// What this device prefers: letters, widths, what is open. Never what is in a project.
const PREFS = 'paulex-code-prefs';
/** `size` 0: the one that suits the device. */
export interface Prefs { size: number; line: number; ligatures: boolean; wrap: boolean; minimap: boolean; live: boolean; side: number; right: number; results: number; sideOpen: boolean; resultsOpen: boolean }
export const prefs: Prefs = { size: 0, line: 1.65, ligatures: true, wrap: false, minimap: false, live: false, side: 240, right: 420, results: 220, sideOpen: true, resultsOpen: true };
try {
  const was = JSON.parse(localStorage.getItem(PREFS) ?? '{}') as Record<string, unknown>;
  for (const k of Object.keys(prefs) as (keyof Prefs)[]) if (typeof was[k] === typeof prefs[k] && (typeof was[k] !== 'number' || Number.isFinite(was[k]))) (prefs as unknown as Record<string, unknown>)[k] = was[k];
} catch { /* The page is as new. */ }
export const keepPrefs = (): void => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* Only for this visit. */ } };
export const SIZES = [11, 12, 13, 14, 15, 16, 18, 20, 24] as const;
export const LINES = [1.4, 1.5, 1.65, 1.8, 2] as const;
