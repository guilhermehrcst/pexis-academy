// The student's notebook, in this browser (src/lib/notes/db.ts), and the toast that can undo.
import { createLibrary, JOURNAL_PREFIX, memoryBacking, type Journal, type Library, type Migration } from '../../lib/notes/db.ts';
import { idbBacking } from '../../lib/notes/idb.ts';
import { isBody, isPage } from '../../lib/notes/model.ts';
import { NOTE_PREFIX, type NoteStorage } from '../../lib/notes/notes.ts';
import { h } from '../study/app.ts';
import { appear } from './motion.ts';

/** The small storage: the first Notes+ kept its pages in it, and it is the only one that can be written while a page closes. */
const small = ((): NoteStorage | null => { try { return window.localStorage; } catch { return null; } })();

/** Tabs tell each other what changed. */
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('paulex.notes') : null;
export type Change = { page?: string; surface?: string };
/** Tells this page and the other tabs that something was stored. */
export function changed(what: Change = {}): void {
  document.dispatchEvent(new CustomEvent('notes:changed', { detail: what }));
  channel?.postMessage(what);
}
channel?.addEventListener('message', (e: MessageEvent<Change>) => {
  document.dispatchEvent(new CustomEvent('notes:elsewhere', { detail: e.data }));
  document.dispatchEvent(new CustomEvent('notes:changed', { detail: e.data }));
});
export const onChange = (run: (what: Change) => void, only: 'notes:changed' | 'notes:elsewhere' = 'notes:changed'): (() => void) => {
  const listen = (e: Event) => run((e as CustomEvent<Change>).detail);
  document.addEventListener(only, listen);
  return () => document.removeEventListener(only, listen);
};

/* ---- What was being written when a tab closed. */
export const journal = {
  write(j: Journal): void { try { small?.setItem(JOURNAL_PREFIX + j.page.id, JSON.stringify(j)); } catch { /* full: the save under way is what is left */ } },
  clear(id: string): void { try { small?.removeItem(JOURNAL_PREFIX + id); } catch { /* nothing was kept */ } },
};
async function recover(lib: Library): Promise<void> {
  if (!small) return;
  let done = 0;
  const keys = Array.from({ length: small.length }, (_, i) => small.key(i)).filter((k): k is string => k?.startsWith(JOURNAL_PREFIX) ?? false);
  for (const key of keys) {
    let j: Journal | null = null;
    try { j = JSON.parse(small.getItem(key) ?? '') as Journal; } catch { /* damaged */ }
    // One that cannot be read is left where it is: it is not ours to throw away.
    if (!j || !isPage(j.page) || !isBody({ id: j.page.id, version: 1, content: j.content })) continue;
    const result = await lib.recover(j);
    if (result === 'failed') continue;
    small.removeItem(key);
    if (result !== 'nothing') done++;
  }
  if (done) { toast(done === 1 ? 'O que você estava escrevendo quando a página fechou foi recuperado.' : `${done} páginas que estavam sendo escritas foram recuperadas.`); }
}

export let migration: Migration = { imported: 0, unreadable: 0, failed: 0 };
/** Everything that reads the notebook waits for this: by then old pages are in and lost work is back. */
export const library: Promise<Library> = (async () => {
  let factory: IDBFactory | undefined;
  try { factory = window.indexedDB; } catch { /* blocked */ }
  const lib = createLibrary(await idbBacking(factory) ?? memoryBacking());
  try {
    migration = await lib.migrate(small);
    await recover(lib);
  } catch { /* the notebook opens with what it has */ }
  if (migration.imported) changed();
  return lib;
})();

/** Deletes for good, the copy in the storage of the first Notes+ included: deleted means gone. */
export async function erasePages(ids: readonly string[]): Promise<void> {
  await (await library).erase(ids);
  for (const id of ids) { try { small?.removeItem(NOTE_PREFIX + id); } catch { /* its own copy stays behind; the migration will not bring it back */ } journal.clear(id); }
  changed();
}
export async function eraseEverything(): Promise<boolean> {
  try {
    await (await library).eraseAll();
    if (small) for (const key of Array.from({ length: small.length }, (_, i) => small.key(i))) if (key?.startsWith(NOTE_PREFIX) || key?.startsWith(JOURNAL_PREFIX)) small.removeItem(key);
    changed();
    return true;
  } catch { return false; }
}

let asked = false;
/** Once something is stored, asks the browser not to clear it by itself when space is short. It may say no. */
export function keepStored(): void {
  if (asked) return;
  asked = true;
  navigator.storage?.persist?.().catch(() => {});
}

let current: { el: HTMLElement; timer: number } | null = null;
export function toast(text: string, action?: { label: string; run: () => void }): void {
  if (current) { clearTimeout(current.timer); current.el.remove(); }
  const close = () => { el.remove(); current = null; };
  const el: HTMLElement = h('div', { class: 'nt-toast', role: 'status' }, h('span', {}, text), action ? h('button', { type: 'button', onclick: () => { action.run(); close(); } }, action.label) : null);
  document.body.append(el);
  appear(el);
  current = { el, timer: window.setTimeout(close, action ? 9000 : 5000) };
}
