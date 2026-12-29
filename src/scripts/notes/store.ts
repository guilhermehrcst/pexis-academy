// The student's pages, in this browser (src/lib/notes/notes.ts), and the toast that can undo.
import { createNoteStore, type NoteStorage } from '../../lib/notes/notes.ts';
import { h } from '../study/app.ts';
import { appear } from './motion.ts';

const storage = ((): NoteStorage | null => {
  try { const s = window.localStorage; void s.length; s.setItem('paulex.probe', '1'); s.removeItem('paulex.probe'); return s; } catch {
    // Full, but readable: what is there must still be seen. Saving will say that it failed.
    try { return window.localStorage.length ? window.localStorage : null; } catch { return null; }
  }
})();
export const notes = createNoteStore(storage);

let current: { el: HTMLElement; timer: number } | null = null;
export function toast(text: string, action?: { label: string; run: () => void }): void {
  if (current) { clearTimeout(current.timer); current.el.remove(); }
  const close = () => { el.remove(); current = null; };
  const el: HTMLElement = h('div', { class: 'nt-toast', role: 'status' }, h('span', {}, text), action ? h('button', { type: 'button', onclick: () => { action.run(); close(); } }, action.label) : null);
  document.body.append(el);
  appear(el);
  current = { el, timer: window.setTimeout(close, action ? 9000 : 4000) };
}
