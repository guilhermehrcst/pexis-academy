import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP_KEY, createStore, DATA_KEY, type StorageLike } from '../../src/lib/study/store.ts';
import { LIMITS, sanitize } from '../../src/lib/study/validate.ts';
import { emptyData } from '../../src/lib/study/types.ts';

const fake = (seed: Record<string, string> = {}): StorageLike & { map: Map<string, string>; full: boolean } => {
  const map = new Map(Object.entries(seed));
  return {
    map,
    full: false,
    getItem: (k) => map.get(k) ?? null,
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); map.set(k, v); },
    removeItem: (k) => { map.delete(k); },
  };
};
const good = { q: 'fracoes-1', at: 1, correct: true, source: 'practice' as const };
const add = (at: number) => (d: ReturnType<typeof emptyData>) => { d.attempts.push({ ...good, at }); };

test('records survive a reload', () => {
  const storage = fake();
  assert.equal(createStore(storage).update(add(1)), true);
  assert.equal(createStore(storage).read().attempts.length, 1);
});

test('two tabs: an update re-reads first, so neither loses the other\'s records', () => {
  const storage = fake();
  const a = createStore(storage);
  const b = createStore(storage);
  a.read(); b.read();
  a.update(add(1));
  b.update(add(2));
  assert.equal(a.read().attempts.length, 2);
});

test('an unreadable or partly invalid record is set aside, never silently discarded', () => {
  const bad = [
    'not json', '[]', 'null', '{"version":0}', '{"version":"2"}',
    JSON.stringify({ version: 1, attempts: [good, { ...good, correct: 'yes' }] }),
    JSON.stringify({ version: 1, attempts: {} }),
    JSON.stringify({ version: 1, lessons: [] }),
    JSON.stringify({ version: 1, favorites: 'all' }),
  ];
  for (const text of bad) {
    const storage = fake({ [DATA_KEY]: text });
    const store = createStore(storage);
    store.read();
    assert.equal(store.status(), 'recovered', text);
    assert.equal(storage.map.get(BACKUP_KEY), text, text);
    assert.equal(store.update(add(3)), true, text);
    assert.equal(storage.map.get(BACKUP_KEY), text, 'the original stays aside');
  }
});

test('a record from a newer version is never written over', () => {
  const text = '{"version":2,"anything":true}';
  const storage = fake({ [DATA_KEY]: text });
  const store = createStore(storage);
  assert.equal(store.status(), 'future');
  assert.equal(store.update(add(1)), false);
  assert.equal(storage.map.get(DATA_KEY), text);
  // Another tab, or the student, puts a current record back: the page works again without a reload.
  storage.map.set(DATA_KEY, JSON.stringify(emptyData()));
  assert.equal(store.update(add(1)), true);
  assert.equal(store.status(), 'ok');
});

test('no storage, a blocked storage and a full storage all say so and keep working in memory', () => {
  const blocked: StorageLike = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => { throw new Error('SecurityError'); } };
  for (const storage of [null, blocked]) {
    const store = createStore(storage);
    assert.equal(store.update(add(1)), false);
    assert.equal(store.status(), 'unavailable');
    assert.equal(store.read().attempts.length, 1);
  }
  const full = fake();
  const store = createStore(full);
  store.update(add(1));
  full.full = true;
  assert.equal(store.update(add(2)), false);
  assert.equal(store.status(), 'unavailable');
  assert.equal(store.read().attempts.length, 2);
  assert.equal(createStore(full).read().attempts.length, 1, 'what was saved stays saved');
});

test('erase removes the record and the backup, and nothing else of the origin', () => {
  const storage = fake({ [DATA_KEY]: 'broken', 'other.app': 'kept', 'paulex.theme': 'dark' });
  const store = createStore(storage);
  store.read();
  assert.equal(store.erase(), true);
  assert.deepEqual([...storage.map.keys()].sort(), ['other.app', 'paulex.theme']);
  assert.equal(store.hasBackup(), false);
});

test('only closed shapes come back; history is bounded', () => {
  const { data, dropped } = sanitize({
    version: 1,
    profile: { objective: 'enem', level: 'intermediario', minutes: [1, 2, 3], topics: ['fracoes'], createdAt: 1 },
    attempts: [{ ...good, q: '<img src=x>' }, { ...good, at: -1 }, { ...good, source: 'x' }],
    sessions: [{ id: 'f1', startedAt: 1, endedAt: 2, ms: 9e12, topic: null }],
    activeExam: { id: 's1', startedAt: 1, deadline: null, current: 3, items: [{ q: 'a', answer: null, marked: false }] },
    lessons: { quimica: { openedAt: 1, completedAt: null } },
    __proto__x: 1,
  });
  assert.deepEqual(data, emptyData());
  assert.equal(dropped, 7);
  const long = sanitize({ version: 1, attempts: Array.from({ length: LIMITS.attempts + 5 }, (_, at) => ({ ...good, at })) });
  assert.deepEqual([long.data.attempts.length, long.data.attempts[0]!.at], [LIMITS.attempts, 5]);
});
