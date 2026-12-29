import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNoteStore, emptyNote, excerpt, following, fromText, isBlank, lessonNoteId, mark, newBlock, NOTE_LIMITS, NOTE_PREFIX, noteTitle, readNote, toMarkdown, type NoteStorage } from '../../src/lib/notes/notes.ts';

function fake(seed: Record<string, string> = {}, over: Partial<NoteStorage> = {}): NoteStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return { data, get length() { return data.size; }, key: (i) => [...data.keys()][i] ?? null, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k), ...over };
}
const page = (id: string, text: string) => emptyNote(1000, { id, title: 'T', blocks: [newBlock('p', text)] });

test('what is saved is what is read', () => {
  const storage = fake();
  const store = createNoteStore(storage);
  const note = page('a', 'x²');
  assert.equal(store.save(note, 0, 2000), 'saved');
  assert.deepEqual(createNoteStore(storage).get('a'), note);
});

test('two tabs on one page: the second save is refused, not silently merged', () => {
  const storage = fake();
  const one = createNoteStore(storage); const two = createNoteStore(storage);
  one.save(page('a', 'base'), 0, 1);
  const mine = one.get('a')!; const theirs = two.get('a')!;
  theirs.title = 'deles'; assert.equal(two.save(theirs, 1, 2), 'saved');
  mine.title = 'meu'; assert.equal(one.save(mine, 1, 3), 'conflict');
  assert.equal(createNoteStore(storage).get('a')!.title, 'deles');
});

test('two saves within one millisecond are still told apart', () => {
  const storage = fake();
  const one = createNoteStore(storage); const two = createNoteStore(storage);
  one.save(page('a', 'base'), 0, 5);
  const mine = one.get('a')!; const theirs = two.get('a')!;
  assert.equal(two.save(theirs, 5, 5), 'saved');
  assert.equal(one.save(mine, 5, 5), 'conflict');
});

test('a page deleted in another tab, or unreadable, is not written over', () => {
  const storage = fake({ [`${NOTE_PREFIX}torto`]: '{' });
  const store = createNoteStore(storage);
  assert.equal(store.save(page('sumiu', 'x'), 7, 8), 'conflict');
  assert.equal(store.save(page('torto', 'x'), 0, 1), 'conflict');
  assert.equal(storage.data.get(`${NOTE_PREFIX}torto`), '{');
});

test('a full or blocked storage is reported, never taken for a save', () => {
  const full = createNoteStore(fake({}, { setItem: () => { throw new Error('QuotaExceededError'); } }));
  assert.equal(full.save(page('a', 'x'), 0, 1), 'failed');
  assert.equal(createNoteStore(null).save(page('a', 'x'), 0, 1), 'failed');
});

test('a corrupted or newer page is left as it is, counted, and does not hide the others', () => {
  const good = JSON.stringify({ ...page('ok', 'x'), updatedAt: 3 });
  const storage = fake({ [`${NOTE_PREFIX}ok`]: good, [`${NOTE_PREFIX}torto`]: '{"version":1', [`${NOTE_PREFIX}novo`]: JSON.stringify({ ...page('novo', 'x'), version: 2 }), 'paulex.study.v1': '{}' });
  const { notes, unreadable } = createNoteStore(storage).list();
  assert.deepEqual(notes.map((n) => n.id), ['ok']);
  assert.equal(unreadable, 2);
  assert.equal(storage.data.get(`${NOTE_PREFIX}torto`), '{"version":1');
});

test('readNote refuses what it does not know', () => {
  const base = { ...page('a', 'x'), updatedAt: 1 };
  assert.ok(readNote(JSON.stringify(base)));
  for (const bad of ['null', '[]', '3', JSON.stringify({ ...base, id: '../x' }), JSON.stringify({ ...base, lesson: 'x' }), JSON.stringify({ ...base, updatedAt: 1e99 }),
    JSON.stringify({ ...base, blocks: [{ id: 'b', t: 'script', text: '' }] }), JSON.stringify({ ...base, title: 'x'.repeat(NOTE_LIMITS.title + 1) }),
    JSON.stringify({ ...base, blocks: [{ id: 'b', t: 'p', text: 'x'.repeat(NOTE_LIMITS.text + 1) }] })]) assert.equal(readNote(bad), null, bad.slice(0, 60));
});

test('erasing the pages touches nothing else', () => {
  const storage = fake({ 'paulex.theme': 'dark' });
  const store = createNoteStore(storage);
  store.save(page('a', '1'), 0, 1); store.save(page('b', '2'), 0, 1);
  assert.ok(store.eraseAll());
  assert.deepEqual([...storage.data.keys()], ['paulex.theme']);
});

test('the marks turn a paragraph into a block', () => {
  assert.deepEqual(['# a', '## a', '- a', '1. a', '[] a', '> a', '$$ a', '``` a'].map((s) => mark(s)?.t), ['h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'math', 'code']);
  assert.equal(mark('#a'), null); assert.equal(mark('a - b'), null);
  assert.equal(following('ul'), 'ul'); assert.equal(following('h2'), 'p');
});

test('a page leaves as Markdown, and a pasted list comes in as one', () => {
  const blocks = fromText('# Título\r\n\r\n- um\n- [x] feito\n2. dois\n```\na\n\nb\n```\nfim');
  assert.deepEqual(blocks.map((b) => [b.t, b.text, b.done]), [['h2', 'Título', undefined], ['ul', 'um', undefined], ['todo', 'feito', true], ['ol', 'dois', undefined], ['code', 'a\n\nb', undefined], ['p', 'fim', undefined]]);
  const md = toMarkdown(emptyNote(1, { title: 'P', blocks }));
  assert.match(md, /^# P\n\n## Título\n\n- um\n\n- \[x\] feito\n\n1\. dois/);
  assert.ok(fromText('x\n'.repeat(5000)).length <= NOTE_LIMITS.blocks);
});

test('a page exported and pasted back is the same page', () => {
  const blocks = [newBlock('h2', 'A'), newBlock('h3', 'B'), newBlock('p', 'c'), newBlock('ul', 'd'), { ...newBlock('todo', 'e'), done: true }, newBlock('quote', 'f'), newBlock('math', 'x = 1/2'), newBlock('code', 'g\n\nh'), newBlock('ol', 'i')];
  const back = fromText(toMarkdown(emptyNote(1, { title: 'P', blocks })).split('\n').slice(2).join('\n'));
  assert.deepEqual(back.map((b) => [b.t, b.text]), blocks.map((b) => [b.t, b.text]));
});

test('a page without a title is named by what it says', () => {
  const n = emptyNote(1);
  assert.ok(isBlank(n)); assert.equal(noteTitle(n), 'Sem título');
  n.blocks[0]!.text = 'Primeira linha'; assert.equal(noteTitle(n), 'Primeira linha');
  assert.equal(excerpt({ ...n, blocks: [newBlock('p', 'a'.repeat(300))] }).length, 121);
  assert.equal(lessonNoteId('funcoes'), 'aula-funcoes');
});
