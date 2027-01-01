// The student's notebook, in this browser (src/lib/notes/db.ts), and the toast that can undo.
import { createLibrary, JOURNAL_PREFIX, memoryBacking, type Journal, type Library, type Migration } from '../../lib/notes/db.ts';
import { idbBacking } from '../../lib/notes/idb.ts';
import { isBody, isPage } from '../../lib/notes/model.ts';
import { NOTE_PREFIX, type NoteStorage } from '../../lib/notes/notes.ts';
import { h } from '../study/app.ts';
import { appear } from './motion.ts';
import { msg } from '../../i18n/words/notes.ts';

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
  /** Says whether it was written: a full storage takes nothing. */
  write(j: Journal): boolean { try { small!.setItem(JOURNAL_PREFIX + j.page.id, JSON.stringify(j)); return true; } catch { return false; } },
  has(id: string): boolean { try { return small!.getItem(JOURNAL_PREFIX + id) !== null; } catch { return false; } },
  clear(id: string): void { try { small?.removeItem(JOURNAL_PREFIX + id); } catch { /* nothing was kept */ } },
};
/** Brings back what was written down, of every page or of one. What could not be brought stays where it is, for the next time. */
async function recover(lib: Library, only?: string): Promise<void> {
  // A notebook in memory would take it in and lose it with the tab.
  if (!small || !lib.durable) return;
  let done = 0;
  const keys = Array.from({ length: small.length }, (_, i) => small.key(i)).filter((k): k is string => k?.startsWith(JOURNAL_PREFIX) ?? false);
  for (const key of keys) {
    if (only && key !== JOURNAL_PREFIX + only) continue;
    let j: Journal | null = null;
    try { j = JSON.parse(small.getItem(key) ?? '') as Journal; } catch { /* damaged */ }
    // One that cannot be read is left where it is: it is not ours to throw away.
    if (!j || !isPage(j.page) || !isBody({ id: j.page.id, version: 1, content: j.content })) continue;
    const result = await lib.recover(j);
    if (result === 'failed') continue;
    small.removeItem(key);
    if (result !== 'nothing') done++;
  }
  if (done) { toast(msg('store.recovered', { count: done })); }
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

/** Before a page is opened: what was written in it and could not be stored is stored now. False when it still cannot be. */
export async function settled(id: string): Promise<boolean> {
  if (!journal.has(id)) return true;
  await recover(await library, id);
  return !journal.has(id);
}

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
