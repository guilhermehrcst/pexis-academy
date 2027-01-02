// The projects of the PCode as the page of what is kept sees them (src/scripts/study/data.ts): counted, taken away, deleted.
import { shelf, stored, type Done } from '../../lib/code/shelf.ts';
import { JOURNAL } from '../../lib/code/journal.ts';
import { writeBackup } from '../../lib/code/zip.ts';
import { OWN_KEYS } from './prefs.ts';
import { save } from './save.ts';

const open = async () => { const backing = await stored(globalThis.indexedDB); return backing && shelf(backing); };
export async function countProjects(): Promise<number> { const s = await open(); if (!s) return 0; try { return (await s.list()).length; } finally { s.close(); } }
/** The exercises that have a day and were not solved yet. */
export async function plannedTasks(): Promise<Done[]> { const s = await open(); if (!s) return []; try { return (await s.done()).filter((d) => d.day && !d.at); } finally { s.close(); } }
export async function countSolved(): Promise<number> { const s = await open(); if (!s) return 0; try { return (await s.done()).filter((d) => d.at).length; } finally { s.close(); } }
/** The projects as they are, in one ZIP that comes back whole (src/lib/code/zip.ts). */
export async function takeProjects(name: string): Promise<boolean> {
  const s = await open();
  if (!s) return false;
  try { save(name, writeBackup(await s.all())); return true; } finally { s.close(); }
}
export async function eraseProjects(): Promise<boolean> {
  try {
    const s = await open();
    if (s) { await s.eraseAll(); s.close(); }
    for (const key of Object.keys(localStorage)) if (OWN_KEYS.includes(key) || key.startsWith(JOURNAL)) localStorage.removeItem(key);
    return true;
  } catch { return false; }
}
