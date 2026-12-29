// Local persistence, and nothing else: one versioned record in this browser. No account, no server, no sync.
// Safe states, in order: storage unavailable -> memory only, and the page says so; a record that cannot be
// read -> set aside as a backup, never silently discarded; a record from a newer version -> read nothing and
// write nothing, so an old tab cannot destroy it.
import { emptyData, type StudyData } from './types.ts';
import { LIMITS, sanitize } from './validate.ts';

export const DATA_KEY = 'paulex.study.v1';
export const BACKUP_KEY = 'paulex.study.backup';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StoreStatus = 'ok' | 'recovered' | 'unavailable' | 'future';

export interface Store {
  read(): StudyData;
  /** Re-reads, applies and writes in one step, so another tab's newer records are not overwritten.
   *  false when nothing could be saved to the device. */
  update(change: (data: StudyData) => void): boolean;
  /** Deletes every study record of this site, the backup included. */
  erase(): boolean;
  status(): StoreStatus;
  hasBackup(): boolean;
}

const trim = (data: StudyData): void => {
  data.attempts = data.attempts.slice(-LIMITS.attempts);
  data.sessions = data.sessions.slice(-LIMITS.sessions);
  data.exams = data.exams.slice(-LIMITS.exams);
};

export function createStore(storage: StorageLike | null): Store {
  let status: StoreStatus = storage ? 'ok' : 'unavailable';
  let memory = emptyData();

  const load = (): StudyData => {
    if (!storage || status === 'unavailable') return memory;
    let text: string | null;
    try { text = storage.getItem(DATA_KEY); }
    catch { status = 'unavailable'; return memory; }
    if (text === null) { if (status === 'future') status = 'ok'; return emptyData(); }
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { parsed = undefined; }
    const record = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    const version = record?.['version'];
    if (typeof version === 'number' && version > 1) { status = 'future'; return emptyData(); }
    if (status === 'future' && version === 1) status = 'ok';
    const result = record && version === 1 ? sanitize(record) : null;
    if (result && result.dropped === 0) return result.data;
    // Unreadable or partly invalid: keep the original aside, then continue with what is sound.
    const sound = result?.data ?? emptyData();
    try {
      storage.setItem(BACKUP_KEY, text);
      storage.setItem(DATA_KEY, JSON.stringify(sound));
      status = 'recovered';
    } catch {
      status = 'unavailable';
      memory = sound;
    }
    return sound;
  };

  return {
    read: load,
    update(change) {
      const data = load();
      if (status === 'future') return false;
      change(data);
      trim(data);
      memory = data;
      if (!storage || status === 'unavailable') return false;
      try { storage.setItem(DATA_KEY, JSON.stringify(data)); return true; }
      catch { status = 'unavailable'; return false; }
    },
    erase() {
      memory = emptyData();
      if (!storage) return true;
      try {
        storage.removeItem(DATA_KEY);
        storage.removeItem(BACKUP_KEY);
        status = 'ok';
        return true;
      } catch { return false; }
    },
    status() { load(); return status; },
    hasBackup() {
      try { return storage?.getItem(BACKUP_KEY) != null; } catch { return false; }
    },
  };
}
