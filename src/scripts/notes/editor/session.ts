// Keeping a page: when it is written, when it says so, and what happens when it cannot be.
import { LIMITS, pageTitle, type Content, type Page } from '../../../lib/notes/model.ts';
import type { Stroke } from '../../../lib/notes/ink/types.ts';
import { changed, journal, keepStored, library, onChange, toast } from '../store.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { msg as own } from '../../../i18n/words/notes.ts';

export type Status = 'new' | 'saving' | 'saved' | 'failed' | 'temporary';
export const STATUS_TEXT: Readonly<Record<Status, string>> = {
  new: msg('session.novaPagina'), saving: msg('session.salvando'), saved: msg('session.salvoNesteNavegador'), failed: msg('session.naoFoiPossivelSalvarExporte'),
  temporary: msg('session.esteNavegadorNaoGuardaDados'),
};
export interface Writer {
  /** The content as it is on screen now. */
  content(): Content;
  /** Nothing in it yet: a page is not stored until there is something to store. */
  blank(): boolean;
  /** Another tab changed the page while nothing was being written here. */
  replace(page: Page, content: Content): void;
  /** The handwriting, which is stored stroke by stroke and before the page that shows it. */
  ink: { flush(): Promise<void>; pending(): { put: Stroke[]; gone: string[] } };
  /** The page became a copy, with handwriting of its own. */
  rename(surfaces: Map<string, string>): void;
}
export interface Session {
  page: Page;
  touch(): void;
  setTitle(title: string): void;
  /** Resolves true once everything written until now is stored. */
  flush(): Promise<boolean>;
  /** Ends the keeping. False when what was written is nowhere but on the screen: then nothing ended, and it must stay there. */
  close(): Promise<boolean>;
}

const QUIET = 400;
/** Someone who never stops typing is saved all the same. */
const LONGEST = 3000;
const RETRY = 8000;

export function session(initial: Page, writer: Writer, status: (s: Status) => void): Session {
  let page = initial;
  let version = 0; // of what is on screen
  let stored = 0; // the one last stored
  let timer = 0;
  let first = 0;
  let running: Promise<boolean> | null = null;
  const dirty = () => version !== stored;

  async function write(): Promise<boolean> {
    const lib = await library;
    while (dirty()) {
      if (page.rev === 0 && !page.title.trim() && writer.blank()) return true;
      const at = version;
      await writer.ink.flush();
      const content = writer.content();
      const sent = page;
      let done = await lib.save(sent, content);
      if (done.result === 'conflict') {
        // Another tab saved (or removed) this page meanwhile. Both versions stay: this one becomes a copy.
        try {
          const copy = await lib.saveAsCopy(page, content, { title: own('session.copia', { title: pageTitle(page) }).slice(0, LIMITS.title), link: null });
          writer.rename(copy.surfaces);
          if (lib.durable) journal.clear(sent.id);
          done = { result: 'saved', page: copy.page };
          toast(msg('session.estaPaginaMudouEmOutra'));
        } catch { done = { result: 'failed', reason: 'copy' }; }
      }
      if (done.result !== 'saved') {
        status('failed');
        clearTimeout(timer);
        timer = window.setTimeout(() => void flush(), RETRY);
        return false;
      }
      // A title typed while this was being stored is newer than the one that came back.
      const typed = page.title;
      page = done.page.id === sent.id ? { ...done.page, title: at === version ? done.page.title : typed } : done.page;
      stored = at;
      // Of a notebook that is only in memory, what was written down before is still the only copy.
      if (lib.durable) journal.clear(page.id);
      keepStored();
      changed({ page: page.id });
    }
    status(lib.durable ? 'saved' : 'temporary');
    return true;
  }
  function flush(): Promise<boolean> {
    clearTimeout(timer);
    first = 0;
    running ??= write().catch(() => { status('failed'); clearTimeout(timer); timer = window.setTimeout(() => void flush(), RETRY); return false; }).finally(() => { running = null; });
    return running;
  }
  /** Writes down what is not stored yet where the answer comes at once. True when nothing is left to lose. */
  const note = (): boolean => {
    if (!dirty() || (page.rev === 0 && !page.title.trim() && writer.blank())) return true;
    const { put, gone } = writer.ink.pending();
    return journal.write({ page, content: writer.content(), at: Date.now(), ...(put.length || gone.length ? { ink: { put: put.map((s) => ({ ...s, points: Array.from(s.points, (n) => Math.round(n * 100) / 100) })), gone } } : {}) });
  };
  const leaving = () => {
    if (document.visibilityState !== 'hidden' && !closing || !dirty()) return;
    // The database answers after the page may be gone.
    note();
    void flush();
  };
  let closing = false;
  const hide = () => { closing = true; leaving(); closing = false; };
  // Both: Firefox closes a tab without waiting for what was written in the second, and a phone may never fire the first.
  window.addEventListener('beforeunload', hide);
  window.addEventListener('pagehide', hide);
  document.addEventListener('visibilitychange', leaving);
  const stop = onChange(async (what) => {
    if (what.page !== page.id || dirty()) return;
    const there = await (await library).open(page.id).catch(() => null);
    if (!there || typeof there !== 'object' || dirty() || there.page.rev === page.rev) return;
    page = there.page;
    writer.replace(page, there.body.content);
  }, 'notes:elsewhere');
  status(page.rev ? 'saved' : 'new');
  void library.then((lib) => { if (!lib.durable) status('temporary'); });

  return {
    get page() { return page; },
    set page(p) { page = p; },
    touch() {
      version++;
      status('saving');
      const now = Date.now();
      first ||= now;
      clearTimeout(timer);
      timer = window.setTimeout(() => void flush(), Math.min(QUIET, Math.max(0, first + LONGEST - now)));
    },
    setTitle(title) { page = { ...page, title }; this.touch(); },
    async flush() { while (dirty() && await flush()) { /* what was typed meanwhile too */ if (page.rev === 0 && writer.blank() && !page.title.trim()) break; } return !dirty(); },
    async close() {
      if (!await this.flush() && !note()) return false;
      clearTimeout(timer);
      stop();
      window.removeEventListener('beforeunload', hide);
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', leaving);
      return true;
    },
  };
}
