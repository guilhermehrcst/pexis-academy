// IndexedDB as the backing of the notebook (db.ts).
import { BY_SURFACE, DB_NAME, DB_VERSION, keyOf, STORES, type Backing, type Store } from './db.ts';

const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error ?? new Error('indexedDB')); });

function connect(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = factory.open(DB_NAME, DB_VERSION);
    // Each version adds what it needs and touches nothing else: from any older one the steps are walked in order.
    r.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) for (const s of STORES) {
        const store = r.result.createObjectStore(s, { keyPath: keyOf(s) });
        if (BY_SURFACE.includes(s)) store.createIndex('surface', 'surface');
      }
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error ?? new Error('indexedDB'));
    r.onblocked = () => no(new Error('blocked'));
  });
}

/** null when this browser does not store: a private window, a blocked site. */
export async function idbBacking(factory: IDBFactory | undefined): Promise<Backing | null> {
  if (!factory) return null;
  let db: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> => {
    db ??= connect(factory).then((d) => {
      // A newer tab wants to change the database, or the system closed it (Safari in the background): next use reopens.
      d.onversionchange = () => { d.close(); db = null; };
      d.onclose = () => { db = null; };
      return d;
    });
    db.catch(() => { db = null; });
    return db;
  };
  try { await open(); } catch { return null; }

  const begin = async (stores: readonly Store[], mode: 'read' | 'write'): Promise<IDBTransaction> => {
    const start = (d: IDBDatabase) => d.transaction([...stores], mode === 'read' ? 'readonly' : 'readwrite', { durability: mode === 'read' ? 'default' : 'strict' });
    try { return start(await open()); } catch { db = null; return start(await open()); }
  };
  return {
    durable: true,
    async run(mode, stores, work) {
      const t = await begin(stores, mode);
      const end = new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onabort = () => no(t.error ?? new Error('aborted')); });
      end.catch(() => {}); // told below
      const range = (surface: string) => IDBKeyRange.bound(`${surface}-p`, `${surface}-p\uffff`);
      try {
        const result = await work({
          get: (s, key) => done(t.objectStore(s).get(key)),
          all: (s) => done(t.objectStore(s).getAll()),
          of: async <T>(s: Store, surface: string, pages = false) => {
            const index = t.objectStore(s).index('surface');
            const own = done(index.getAll(surface));
            const more = pages ? done(index.getAll(range(surface))) : null;
            return [...await own, ...(more ? await more : [])] as T[];
          },
          put: (s, value) => { t.objectStore(s).put(value); },
          delete: (s, key) => { t.objectStore(s).delete(key); },
          clear: (s) => { t.objectStore(s).clear(); },
        });
        await end;
        return result;
      } catch (e) {
        try { t.abort(); } catch { /* it had already ended */ }
        throw e;
      }
    },
  };
}
