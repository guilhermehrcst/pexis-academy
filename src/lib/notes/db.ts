// The student's notebook on disk. One IndexedDB database; every save is one transaction, so a page is stored
// whole or not at all, and the version another tab wrote is seen in the same breath as it would be replaced.
import { fold } from './find.ts';
import { isFolder, isId, isPage, LIMITS, newId, newPage, pageTitle, references, renamed, type Body, type Content, type FileRecord, type Folder, type Page } from './model.ts';
import { NOTE_PREFIX, readNote, type NoteStorage } from './notes.ts';
import { isStroke, type Mark, type Stroke } from './ink/types.ts';
import { isItem, isItemKey, keyOfItem, type Item } from '../video/items.ts';
import { isCard, isCardKey, keyOfCard, type Card } from './cards.ts';
import { msg } from '../../i18n/words/notes.ts';
import { intl } from '../../i18n/core.ts';

export const DB_NAME = 'paulex-notes';
export const DB_VERSION = 1;
/** pages: about each page. bodies: its content. strokes: handwriting, one record a stroke. marks: on PDFs. files:
 *  images and attachments. texts: what the search reads. legacy: what came from the first Notes+. */
export const STORES = ['pages', 'bodies', 'folders', 'strokes', 'marks', 'files', 'texts', 'prefs', 'legacy'] as const;
export type Store = (typeof STORES)[number];
/** Stores whose records belong to a surface, read by it. */
export const BY_SURFACE: readonly Store[] = ['strokes', 'marks'];

/** What a transaction can do. Implemented over IndexedDB (idb.ts) and over memory (below). */
export interface Tx {
  get<T>(store: Store, key: string): Promise<T | undefined>;
  all<T>(store: Store): Promise<T[]>;
  /** Records of a surface; with `pages`, also those of a PDF's pages (surface-p1, surface-p2…). */
  of<T>(store: Store, surface: string, pages?: boolean): Promise<T[]>;
  put(store: Store, value: object): void;
  delete(store: Store, key: string): void;
  clear(store: Store): void;
}
export interface Backing {
  readonly durable: boolean;
  /** Resolves once everything is stored; rejects, with nothing stored, when anything fails. */
  run<T>(mode: 'read' | 'write', stores: readonly Store[], work: (tx: Tx) => Promise<T>): Promise<T>;
}
export const keyOf = (store: Store): string => (store === 'prefs' || store === 'legacy' ? 'key' : 'id');

/** One that cannot be read is left where it is and not shown. */
const itemsOf = async (tx: Tx): Promise<Item[]> => (await tx.all<{ key: string; value: unknown }>('prefs')).filter((r) => isItemKey(r.key) && isItem(r.value) && keyOfItem(r.value) === r.key).map((r) => r.value as Item);
const cardsOf = async (tx: Tx): Promise<Card[]> => (await tx.all<{ key: string; value: unknown }>('prefs')).filter((r) => isCardKey(r.key) && isCard(r.value) && keyOfCard(r.value.id) === r.key).map((r) => r.value as Card);

/** For tests, and for a browser that refuses to store: it lasts as long as the page, and the interface says so. */
export function memoryBacking(fail: { next: boolean } = { next: false }): Backing {
  let data = new Map<Store, Map<string, object>>(STORES.map((s) => [s, new Map()]));
  let queue: Promise<unknown> = Promise.resolve();
  return {
    durable: false,
    run(mode, stores, work) {
      const next = queue.then(async () => {
        const draft = new Map([...data].map(([k, v]) => [k, new Map(v)]));
        const at = (s: Store) => { if (!stores.includes(s)) throw new Error(`${s} is not in this transaction`); return draft.get(s)!; };
        const change = (s: Store) => { if (mode !== 'write') throw new Error('read only'); if (fail.next) throw new Error('full'); return at(s); };
        const result = await work({
          get: async <T>(s: Store, key: string) => structuredClone(at(s).get(key)) as T | undefined,
          all: async <T>(s: Store) => structuredClone([...at(s).values()]) as T[],
          of: async <T>(s: Store, surface: string, pages = false) => structuredClone([...at(s).values()].filter((v) => { const x = (v as { surface: string }).surface; return x === surface || (pages && x.startsWith(`${surface}-p`)); })) as T[],
          put: (s, value) => { change(s).set((value as Record<string, string>)[keyOf(s)]!, structuredClone(value)); },
          delete: (s, key) => { change(s).delete(key); },
          clear: (s) => { change(s).clear(); },
        });
        data = draft;
        return result;
      });
      queue = next.catch(() => {});
      return next;
    },
  };
}

export interface Migration { imported: number; unreadable: number; failed: number }
export type Saved = { result: 'saved'; page: Page } | { result: 'conflict'; page: Page; body: Body } | { result: 'failed'; reason: string };
/** What a tab was writing when it closed: kept apart, in the storage that can be written while leaving. */
export interface Journal { page: Page; content: Content; at: number; ink?: { put: (Omit<Stroke, 'points'> & { points: number[] })[]; gone: string[] } }
export const JOURNAL_PREFIX = 'paulex.journal.';

/** The words of a page for its list and for the search. null when its document cannot be read. */
type Describe = (content: Content) => string | null;
// The editor's schema is large, and most pages of the site only list titles: it is loaded when a content is read.
// Always before a transaction, never inside one, which would end while it waited.
const rich = () => import('./convert.ts');
async function describing(): Promise<Describe> {
  const { checked, toText } = await rich();
  return (content) => { if (content.kind !== 'document') return ''; const doc = checked(content.doc); return doc ? toText(doc) : null; };
}

const summary = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, 240);

/** A copy, and which of its surfaces came from which. */
export interface Copy { page: Page; surfaces: Map<string, string> }

export type Library = ReturnType<typeof createLibrary>;
export function createLibrary(backing: Backing, now: () => number = Date.now) {
  const reading = <T>(stores: readonly Store[], work: (tx: Tx) => Promise<T>) => backing.run('read', stores, work);
  const writing = <T>(stores: readonly Store[], work: (tx: Tx) => Promise<T>) => backing.run('write', stores, work);
  const why = (e: unknown): string => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));
  const write = (tx: Tx, page: Page, content: Content, text: string) => {
    tx.put('pages', page);
    tx.put('bodies', { id: page.id, version: 1, content } satisfies Body);
    tx.put('texts', { id: page.id, text: fold(`${page.title}\n${text}`) });
  };
  /** Takes with it the handwriting, marks and files that no other page shows. */
  async function erase(tx: Tx, id: string): Promise<void> {
    const body = await tx.get<Body>('bodies', id);
    tx.delete('pages', id);
    tx.delete('bodies', id);
    tx.delete('texts', id);
    for (const p of await tx.all<Page>('pages')) if (p.parent === id) tx.put('pages', { ...p, parent: null });
    if (!body) return;
    const others = (await tx.all<Body>('bodies')).filter((b) => b.id !== id && b.version === 1).map((b) => references(b.content));
    const { surfaces, files } = references(body.content);
    for (const s of surfaces) if (!others.some((o) => o.surfaces.includes(s))) for (const store of BY_SURFACE) for (const r of await tx.of<{ id: string }>(store, s, true)) tx.delete(store, r.id);
    for (const f of files) if (!others.some((o) => o.files.includes(f))) tx.delete('files', f);
  }
  /** A page of its own with the same content: its handwriting is copied, so neither writes on the other. */
  async function copy(tx: Tx, describe: Describe, page: Page, content: Content, over: Partial<Page>): Promise<Copy> {
    const names = new Map<string, string>();
    const fresh = renamed(content, (s) => { if (!names.has(s)) names.set(s, newId(now())); return names.get(s)!; });
    for (const [from, to] of names) for (const store of BY_SURFACE) for (const r of await tx.of<Stroke | Mark>(store, from, true)) tx.put(store, { ...r, id: newId(now()), surface: to + r.surface.slice(from.length) });
    const text = describe(fresh) ?? '';
    const made: Page = { ...page, ...over, id: newId(now()), excerpt: summary(text), rev: 1, createdAt: now(), updatedAt: now(), openedAt: now() };
    write(tx, made, fresh, text);
    return { page: made, surfaces: names };
  }
  const ALL: readonly Store[] = ['pages', 'bodies', 'texts', 'strokes', 'marks', 'files'];

  return {
    durable: backing.durable,

    async pages(): Promise<Page[]> { return (await reading(['pages'], (tx) => tx.all<unknown>('pages'))).filter(isPage).sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)); },
    page: (id: string) => reading(['pages'], (tx) => tx.get<Page>('pages', id)),
    /** The page and its content. `newer`: written by a later version of Notes+, not to be opened or replaced. */
    async open(id: string): Promise<{ page: Page; body: Body } | 'newer' | 'damaged' | null> {
      const [page, body] = await reading(['pages', 'bodies'], async (tx) => [await tx.get<Page>('pages', id), await tx.get<Body>('bodies', id)] as const);
      if (!page && !body) return null;
      if (body && (body.version as number) > 1) return 'newer';
      if (!isPage(page) || !body || (await describing())(body.content) === null) return 'damaged';
      return { page, body };
    },

    /** Saves over the version last seen (page.rev). When another tab saved in between, nothing is written. */
    async save(page: Page, content: Content): Promise<Saved> {
      const text = (await describing())(content);
      const next: Page = { ...page, title: page.title.slice(0, LIMITS.title), excerpt: summary(text ?? ''), rev: page.rev + 1, updatedAt: now() };
      if (text === null || !isPage(next)) return { result: 'failed', reason: 'invalid' };
      if (JSON.stringify(content).length > LIMITS.doc) return { result: 'failed', reason: 'size' };
      try {
        return await writing(['pages', 'bodies', 'texts'], async (tx): Promise<Saved> => {
          const [there, body] = [await tx.get<Page>('pages', page.id), await tx.get<Body>('bodies', page.id)];
          if (body && (body.version as number) > 1) return { result: 'failed', reason: 'newer' };
          if ((there?.rev ?? 0) !== page.rev) {
            // Deleted elsewhere, or changed: unless it already says the same, both versions have to stay.
            if (!there || !body) return { result: 'conflict', page, body: { id: page.id, version: 1, content } };
            return there.title === next.title && JSON.stringify(body.content) === JSON.stringify(content) ? { result: 'saved', page: there } : { result: 'conflict', page: there, body };
          }
          // Where it is kept, its tags and its star may have changed in another list: the content does not carry them.
          const kept: Page = there ? { ...there, title: next.title, excerpt: next.excerpt, rev: next.rev, updatedAt: next.updatedAt } : next;
          write(tx, kept, content, text);
          return { result: 'saved', page: kept };
        });
      } catch (e) { return { result: 'failed', reason: why(e) }; }
    },
    saveAsCopy: async (page: Page, content: Content, over: Partial<Page>): Promise<Copy> => { const describe = await describing(); return writing(ALL, (tx) => copy(tx, describe, page, content, over)); },
    duplicate: async (id: string): Promise<Page | null> => { const describe = await describing(); return writing(ALL, async (tx) => {
      const [page, body] = [await tx.get<Page>('pages', id), await tx.get<Body>('bodies', id)];
      return page && body ? (await copy(tx, describe, page, body.content, { title: msg('session.copia', { title: pageTitle(page) }).slice(0, LIMITS.title), link: null, favorite: false })).page : null;
    }); },

    /** What is about the page and not in it: folder, tags, star, archive, trash. */
    patch: (ids: readonly string[], change: (page: Page) => Partial<Page>) => writing(['pages'], async (tx) => {
      for (const id of ids) { const page = await tx.get<Page>('pages', id); if (page) { const next = { ...page, ...change(page), id, rev: page.rev }; if (!isPage(next)) throw new RangeError('page'); tx.put('pages', next); } }
    }),
    erase: (ids: readonly string[]) => writing([...ALL, 'legacy'], async (tx) => { for (const id of ids) await erase(tx, id); }),
    async eraseAll(): Promise<void> { await writing(STORES, async (tx) => { for (const s of STORES) tx.clear(s); }); },

    folders: async (): Promise<Folder[]> => (await reading(['folders'], (tx) => tx.all<unknown>('folders'))).filter(isFolder).sort((a, b) => intl.compare(a.name, b.name)),
    putFolder: (folder: Folder) => writing(['folders'], async (tx) => { if (!isFolder(folder)) throw new RangeError('folder'); tx.put('folders', folder); }),
    /** Its pages and folders move up to where it was. */
    removeFolder: (id: string) => writing(['folders', 'pages'], async (tx) => {
      const gone = await tx.get<Folder>('folders', id);
      if (!gone) return;
      for (const f of await tx.all<Folder>('folders')) if (f.parent === id) tx.put('folders', { ...f, parent: gone.parent });
      for (const p of await tx.all<Page>('pages')) if (p.folder === id) tx.put('pages', { ...p, folder: gone.parent });
      tx.delete('folders', id);
    }),

    strokes: async (surface: string): Promise<Stroke[]> => (await reading(['strokes'], (tx) => tx.of<unknown>('strokes', surface))).filter(isStroke).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    marks: (surface: string) => reading(['marks'], (tx) => tx.of<Mark>('marks', surface, true)),
    change: (store: 'strokes' | 'marks', put: readonly (Stroke | Mark)[], remove: readonly string[]) => writing([store], async (tx) => { for (const id of remove) tx.delete(store, id); for (const r of put) tx.put(store, r); }),
    /** A pasted or duplicated block of handwriting gets its own. */
    copySurface: (from: string, to: string) => writing([...BY_SURFACE], async (tx) => { for (const store of BY_SURFACE) for (const r of await tx.of<Stroke | Mark>(store, from, true)) tx.put(store, { ...r, id: newId(now()), surface: to + r.surface.slice(from.length) }); }),

    putFile: (file: FileRecord) => writing(['files'], async (tx) => { tx.put('files', file); }),
    file: (id: string) => reading(['files'], (tx) => tx.get<FileRecord>('files', id)),
    texts: () => reading(['texts'], (tx) => tx.all<{ id: string; text: string }>('texts')),
    pref: async <T>(key: string): Promise<T | undefined> => (await reading(['prefs'], (tx) => tx.get<{ value: T }>('prefs', key)))?.value,
    setPref: (key: string, value: unknown) => writing(['prefs'], async (tx) => { tx.put('prefs', { key, value }); }),

    /** The videos (src/lib/video/items.ts). They live among the preferences, not in a store of their own: a new store would be a
     *  new version of the database, and a tab still open on the version before could then not open the notebook. */
    items: () => reading(['prefs'], itemsOf),
    /** Reads and writes in one breath, so that two tabs do not undo one another. null takes it out. */
    changeItem: (key: string, change: (item: Item | null) => Item | null): Promise<Item | null> => writing(['prefs'], async (tx) => {
      const there = (await tx.get<{ value: unknown }>('prefs', key))?.value;
      const next = change(isItem(there) ? there : null);
      if (!next) { tx.delete('prefs', key); return null; }
      if (!isItem(next) || keyOfItem(next) !== key) throw new RangeError('item');
      tx.put('prefs', { key, value: next });
      return next;
    }),

    /** The flashcards (cards.ts), kept among the preferences for the same reason as the videos. */
    cards: () => reading(['prefs'], cardsOf),
    changeCard: (id: string, change: (card: Card | null) => Card | null): Promise<Card | null> => writing(['prefs'], async (tx) => {
      const key = keyOfCard(id);
      const there = (await tx.get<{ value: unknown }>('prefs', key))?.value;
      const next = change(isCard(there) ? there : null);
      if (!next) { tx.delete('prefs', key); return null; }
      if (!isCard(next) || next.id !== id) throw new RangeError('card');
      tx.put('prefs', { key, value: next });
      return next;
    }),

    /** Everything, as it is stored: the backup writes this, and the restore reads it (backup.ts). */
    everything: () => reading(STORES, async (tx) => ({
      pages: await tx.all<Page>('pages'), bodies: await tx.all<Body>('bodies'), folders: await tx.all<Folder>('folders'), strokes: await tx.all<Stroke>('strokes'), marks: await tx.all<Mark>('marks'), files: await tx.all<FileRecord>('files'), videos: await itemsOf(tx), cards: await cardsOf(tx),
    })),
    writeAll: (work: (tx: Tx) => Promise<void>) => writing(STORES, work),

    /** Handwriting and files left behind by blocks that were deleted: gone a week after no page shows them. */
    async sweep(week = 7 * 86_400_000): Promise<number> {
      return writing([...ALL, 'prefs'], async (tx) => {
        const bodies = await tx.all<Body>('bodies');
        // With one content this version cannot read, nothing is known to be unused.
        if (bodies.some((b) => b.version !== 1)) return 0;
        const used = bodies.map((b) => references(b.content));
        const surfaces = new Set(used.flatMap((u) => u.surfaces));
        const files = new Set(used.flatMap((u) => u.files));
        const since = (await tx.get<{ value: Record<string, number> }>('prefs', 'loose'))?.value ?? {};
        const loose: Record<string, number> = {};
        let gone = 0;
        const consider = (store: Store, id: string, group: string) => { const at = since[group] ?? now(); if (now() - at > week) { tx.delete(store, id); gone++; } else loose[group] = at; };
        for (const store of BY_SURFACE) for (const r of await tx.all<{ id: string; surface: string }>(store)) { const base = r.surface.replace(/-p\d+$/, ''); if (!surfaces.has(r.surface) && !surfaces.has(base)) consider(store, r.id, base); }
        for (const f of await tx.all<FileRecord>('files')) if (!files.has(f.id)) consider('files', f.id, f.id);
        tx.put('prefs', { key: 'loose', value: loose });
        return gone;
      });
    },

    /** Brings the pages of the first Notes+ in. The originals are read, never changed: they stay as the way back.
     *  Safe to run at every start: a page comes in once, and again only if the old version was edited since. */
    async migrate(old: NoteStorage | null): Promise<Migration> {
      const out: Migration = { imported: 0, unreadable: 0, failed: 0 };
      if (!old) return out;
      let keys: string[] = [];
      try { keys = Array.from({ length: old.length }, (_, i) => old.key(i)).filter((k): k is string => k?.startsWith(NOTE_PREFIX) ?? false); } catch { return out; }
      let known = new Map<string, number>();
      try { known = new Map((await reading(['legacy'], (tx) => tx.all<{ key: string; updatedAt: number }>('legacy'))).map((r) => [r.key, r.updatedAt])); } catch { /* each page is asked for below */ }
      for (const key of keys) {
        const raw = old.getItem(key) ?? '';
        const note = readNote(raw);
        if (!note || NOTE_PREFIX + note.id !== key) { out.unreadable++; continue; }
        if ((known.get(key) ?? -1) >= note.updatedAt) continue;
        const { checked, fromNote, lettersOfDoc, lettersOfNote, toText } = await rich();
        const describe = await describing();
        const doc = fromNote(note);
        const read = checked(doc);
        // A page is brought in only if every letter of it arrived.
        if (!read || lettersOfDoc(doc) !== lettersOfNote(note)) { out.failed++; continue; }
        const content: Content = { kind: 'document', doc };
        try {
          await writing([...ALL, 'legacy'], async (tx) => {
            const before = await tx.get<{ updatedAt: number }>('legacy', key);
            if (before && before.updatedAt >= note.updatedAt) return;
            const text = toText(read);
            const page = newPage({ id: note.id, title: note.title, link: note.lesson ? { kind: 'lesson', id: note.lesson } : null, createdAt: note.createdAt, updatedAt: note.updatedAt, openedAt: note.updatedAt, excerpt: summary(text), rev: 1 });
            const there = await tx.get<Page>('pages', note.id);
            // Edited here too: the old one comes as a page of its own.
            if (there && there.rev > 1) await copy(tx, describe, page, content, { title: msg('db.versaoAnterior', { title: pageTitle(page) }).slice(0, LIMITS.title), link: null });
            else write(tx, page, content, text);
            tx.put('legacy', { key, updatedAt: note.updatedAt });
            out.imported++;
          });
        } catch { out.failed++; }
      }
      return out;
    },

    /** Finishes what a tab was writing when it was closed. */
    async recover(journal: Journal): Promise<'saved' | 'copied' | 'nothing' | 'failed'> {
      const strokes = (journal.ink?.put ?? []).map((s) => ({ ...s, points: new Float32Array(s.points) })).filter(isStroke);
      const gone = (journal.ink?.gone ?? []).filter(isId);
      try { if (strokes.length || gone.length) await this.change('strokes', strokes, gone); } catch { return 'failed'; }
      const saved = await this.save(journal.page, journal.content);
      if (saved.result === 'saved') return saved.page.rev === journal.page.rev + 1 ? 'saved' : 'nothing';
      if (saved.result === 'failed') return 'failed';
      try { await this.saveAsCopy(journal.page, journal.content, { title: msg('db.recuperada', { title: pageTitle(journal.page) }).slice(0, LIMITS.title), link: null }); return 'copied'; } catch { return 'failed'; }
    },
  };
}
