// The projects of the PCode as the page of what is kept sees them (src/scripts/study/data.ts): counted, taken away, deleted.
import { shelf, stored, type Done } from '../../lib/code/shelf.ts';
import { writeZip } from '../../lib/code/zip.ts';
import { save } from './save.ts';

const open = async () => { const backing = await stored(globalThis.indexedDB); return backing && shelf(backing); };
export async function countProjects(): Promise<number> { const s = await open(); if (!s) return 0; try { return (await s.list()).length; } finally { s.close(); } }
/** The exercises that have a day and were not solved yet. */
export async function plannedTasks(): Promise<Done[]> { const s = await open(); if (!s) return []; try { return (await s.done()).filter((d) => d.day && !d.at); } finally { s.close(); } }
export async function countSolved(): Promise<number> { const s = await open(); if (!s) return 0; try { return (await s.done()).filter((d) => d.at).length; } finally { s.close(); } }
/** One folder for each project, with its name; two of the same name are told apart. */
export async function takeProjects(name: string): Promise<boolean> {
  const s = await open();
  if (!s) return false;
  try {
    const taken = new Set<string>();
    const all = (await s.all()).flatMap((p) => {
      const plain = p.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/[. ]+$/, '').trim() || p.id.slice(0, 8);
      let folder = plain;
      for (let i = 2; taken.has(folder.toLowerCase()); i++) folder = `${plain} ${i}`;
      taken.add(folder.toLowerCase());
      return p.files.map((f) => ({ ...f, path: `${folder}/${f.path}` }));
    });
    save(name, writeZip(all, []));
    return true;
  } finally { s.close(); }
}
export async function eraseProjects(): Promise<boolean> {
  try {
    const s = await open();
    if (s) { await s.eraseAll(); s.close(); }
    for (const key of ['paulex-code-journal', 'paulex-code-prefs']) localStorage.removeItem(key);
    return true;
  } catch { return false; }
}
