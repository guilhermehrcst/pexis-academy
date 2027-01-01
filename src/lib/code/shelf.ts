// Where projects live: an IndexedDB of its own, apart from the notebook's, so that neither can harm the other. Without one (a private
// window), memory: everything works and nothing stays, and the page says so.
import { plan, type Version, type Why } from './history.ts';
import { mend, type Project } from './project.ts';

export const DB_NAME = 'paulex-code';
export const DB_VERSION = 1;
export const STORES = ['projects', 'summaries', 'done', 'errors', 'versions'] as const;
type Store = (typeof STORES)[number];
export interface Summary { id: string; name: string; language: string; updatedAt: number; task: string | null; link: string | null; files: number }
/** `day`: when the student means to do it (YYYY-MM-DD). */
export interface Done { id: string; at: number; tries: number; day?: string }
/** One kind of mistake, and how many times it came: only what a run or a check truly said. */
export interface Slip { id: string; language: string; name: string; message: string; times: number; last: number; project: string; path: string | null; line: number | null }
interface Row { id: string }
export interface Backing { readonly lasting: boolean; tx<T>(stores: readonly Store[], write: boolean, run: (t: Tx) => Promise<T>): Promise<T>; close(): void }
export interface Tx { get(store: Store, id: string): Promise<unknown>; all(store: Store): Promise<unknown[]>; /** The rows whose key starts so, in order. */ range(store: Store, prefix: string): Promise<unknown[]>; put(store: Store, row: Row): void; del(store: Store, id: string): void; clear(store: Store): void }

export function memory(): Backing {
  const data = new Map<Store, Map<string, unknown>>(STORES.map((s) => [s, new Map()]));
  return { lasting: false, close() {}, tx: async (_s, _w, run) => run({ get: async (s, id) => structuredClone(data.get(s)!.get(id)), all: async (s) => structuredClone([...data.get(s)!.values()]), range: async (s, prefix) => structuredClone([...data.get(s)!].filter(([id]) => id.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, row]) => row)), put: (s, row) => { data.get(s)!.set(row.id, structuredClone(row)); }, del: (s, id) => { data.get(s)!.delete(id); }, clear: (s) => { data.get(s)!.clear(); } }) };
}
const asked = <T>(r: IDBRequest<T>): Promise<T> => new Promise((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
export async function stored(factory: IDBFactory | undefined): Promise<Backing | null> {
  if (!factory) return null;
  let db: Promise<IDBDatabase> | null = null;
  const connect = (): Promise<IDBDatabase> => {
    db ??= new Promise<IDBDatabase>((done, fail) => {
      const open = factory.open(DB_NAME, DB_VERSION);
      open.onupgradeneeded = () => { for (const s of STORES) if (!open.result.objectStoreNames.contains(s)) open.result.createObjectStore(s, { keyPath: 'id' }); };
      const t = setTimeout(() => fail(new Error('late')), 8000);
      open.onblocked = () => fail(new Error('blocked'));
      asked(open).then((d) => {
        clearTimeout(t);
        // A newer page wants to change the database, or the system closed it: the next use opens it again.
        d.onversionchange = () => { d.close(); db = null; };
        d.onclose = () => { db = null; };
        done(d);
      }, fail);
    });
    db.catch(() => { db = null; });
    return db;
  };
  const begin = async (stores: readonly Store[], write: boolean): Promise<IDBTransaction> => {
    const start = (d: IDBDatabase) => d.transaction([...stores], write ? 'readwrite' : 'readonly');
    try { return start(await connect()); } catch { db = null; return start(await connect()); }
  };
  try {
    await connect();
    return {
      lasting: true, close: () => { void db?.then((d) => d.close(), () => {}); db = null; },
      async tx(stores, write, run) {
        const t = await begin(stores, write);
        const end = new Promise<void>((done, fail) => { t.oncomplete = () => done(); t.onabort = () => fail(t.error ?? new Error('aborted')); t.onerror = () => fail(t.error); });
        end.catch(() => { /* told by the await below */ });
        try {
          const result = await run({ get: (s, id) => asked(t.objectStore(s).get(id)), all: (s) => asked(t.objectStore(s).getAll()), range: (s, prefix) => asked(t.objectStore(s).getAll(IDBKeyRange.bound(prefix, `${prefix}\uffff`))), put: (s, row) => { t.objectStore(s).put(row); }, del: (s, id) => { t.objectStore(s).delete(id); }, clear: (s) => { t.objectStore(s).clear(); } });
          await end;
          return result;
        } catch (e) { try { t.abort(); } catch { /* it had ended */ } throw e; }
      },
    };
  } catch { return null; }
}

export type Kept = { result: 'kept'; rev: number } | { result: 'newer' } | { result: 'gone' };
export type Shelf = ReturnType<typeof shelf>;
export function shelf(backing: Backing, now: () => number = Date.now) {
  const summary = (p: Project): Summary => ({ id: p.id, name: p.name, language: p.language, updatedAt: p.updatedAt, task: p.task, link: p.link?.path ?? null, files: p.files.length });
  return {
    lasting: backing.lasting,
    list: () => backing.tx(['summaries'], false, async (t) => ((await t.all('summaries')) as Summary[]).sort((a, b) => b.updatedAt - a.updatedAt)),
    get: (id: string) => backing.tx(['projects'], false, async (t) => mend(await t.get('projects', id))),
    all: () => backing.tx(['projects'], false, async (t) => (await t.all('projects')).map(mend).filter((p) => p !== null)),
    /** `rev` is the one this page read: if another page kept the project since, nothing is written. */
    keep: (p: Project): Promise<Kept> => backing.tx(['projects', 'summaries'], true, async (t): Promise<Kept> => {
      const there = (await t.get('projects', p.id)) as Project | undefined;
      if (there && there.rev !== p.rev) return { result: 'newer' };
      if (!there && p.rev > 0) return { result: 'gone' };
      const next = { ...p, rev: p.rev + 1, updatedAt: now() };
      t.put('projects', next);
      t.put('summaries', summary(next));
      return { result: 'kept', rev: next.rev };
    }),
    remove: (id: string) => backing.tx(['projects', 'summaries', 'versions'], true, async (t) => { t.del('projects', id); t.del('summaries', id); for (const v of (await t.range('versions', `${id}:`)) as Version[]) t.del('versions', v.id); }),
    versions: (project: string) => backing.tx(['versions'], false, async (t) => ((await t.range('versions', `${project}:`)) as Version[]).reverse()),
    /** The project as it is now, beside the versions before it. Says whether there was something new to keep. */
    remember: (p: Pick<Project, 'id' | 'files'>, why: Why): Promise<boolean> => backing.tx(['versions'], true, async (t) => { const { add, drop } = plan((await t.range('versions', `${p.id}:`)) as Version[], p, why, now()); for (const id of drop) t.del('versions', id); if (add) t.put('versions', add); return add !== null; }),
    done: () => backing.tx(['done'], false, async (t) => (await t.all('done')) as Done[]),
    /** A try at an exercise; the first time it is right is the one that is kept. */
    tried: (id: string, right: boolean) => backing.tx(['done'], true, async (t) => { const d = (await t.get('done', id)) as Done | undefined; t.put('done', { ...d, id, at: d?.at || (right ? now() : 0), tries: (d?.tries ?? 0) + 1 } as Done); }),
    /** The day an exercise is meant for, or none. */
    plan: (id: string, day: string | null) => backing.tx(['done'], true, async (t) => { const { day: _, ...d } = ((await t.get('done', id)) as Done | undefined) ?? { id, at: 0, tries: 0 }; if (day) t.put('done', { ...d, day } as Done); else if (d.tries || d.at) t.put('done', d); else t.del('done', id); }),
    slips: () => backing.tx(['errors'], false, async (t) => ((await t.all('errors')) as Slip[]).sort((a, b) => b.times - a.times || b.last - a.last)),
    slip: (s: Omit<Slip, 'id' | 'times' | 'last'>) => backing.tx(['errors'], true, async (t) => { const id = `${s.language}:${s.name}:${shape(s.message)}`.slice(0, 300); const was = (await t.get('errors', id)) as Slip | undefined; t.put('errors', { ...s, message: s.message.slice(0, 300), id, times: (was?.times ?? 0) + 1, last: now() } as Slip); }),
    forget: (id: string) => backing.tx(['errors'], true, async (t) => t.del('errors', id)),
    eraseAll: () => backing.tx(STORES, true, async (t) => { for (const s of STORES) t.clear(s); }),
    close: () => backing.close(),
  };
}
/** The same mistake with another name in it is the same kind of mistake. */
const shape = (message: string): string => message.split('\n')[0]!.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '_').replace(/\d+/g, '0');
