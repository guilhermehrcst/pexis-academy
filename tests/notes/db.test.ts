import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLibrary, memoryBacking } from '../../src/lib/notes/db.ts';
import { emptyContent, isBody, isPage, newId, newPage, pagesIn, references, tree, type Content, type Folder } from '../../src/lib/notes/model.ts';
import { NOTE_PREFIX, type Note, type NoteStorage } from '../../src/lib/notes/notes.ts';
import { STRIDE, type Stroke } from '../../src/lib/notes/ink/types.ts';

const say = (text: string, more: object[] = []): Content => ({ kind: 'document', doc: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: newId() }, content: [{ type: 'text', text }] }, ...(more as [])] } });
const stroke = (surface: string, over: Partial<Stroke> = {}): Stroke => ({ id: newId(), surface, order: 1, tool: 'pen', color: 'ink', width: 2, opacity: 1, points: new Float32Array(STRIDE * 2).fill(1), at: 1, ...over });
const inkBlock = (surface: string) => ({ type: 'ink', attrs: { id: newId(), surface, use: 'write', height: 300, paper: 'ruled', spacing: 32 } });
const oldStorage = (notes: Record<string, unknown>): NoteStorage & { data: Map<string, string> } => {
  const data = new Map(Object.entries(notes).map(([k, v]) => [NOTE_PREFIX + k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { data, get length() { return data.size; }, key: (i) => [...data.keys()][i] ?? null, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
};
const note = (id: string, text: string, over: Partial<Note> = {}): Note => ({ version: 1, id, title: `T ${id}`, lesson: null, createdAt: 10, updatedAt: 20, blocks: [{ id: 'a', t: 'p', text }], ...over });

test('a page is saved, read, and found by what it says', async () => {
  const lib = createLibrary(memoryBacking());
  const saved = await lib.save(newPage({ title: 'Funções' }), say('Vértice da parábola'));
  assert.equal(saved.result, 'saved');
  const [page] = await lib.pages();
  assert.equal(page!.rev, 1);
  assert.equal(page!.excerpt, 'Vértice da parábola');
  const open = await lib.open(page!.id);
  assert.ok(open && typeof open === 'object');
  assert.match((await lib.texts())[0]!.text, /vertice da parabola/);
});

test('two tabs: the second never overwrites; the same words are not a conflict', async () => {
  const lib = createLibrary(memoryBacking());
  const first = await lib.save(newPage({ title: 'a' }), say('um'));
  assert.ok(first.result === 'saved');
  const mine = say('dois');
  assert.equal((await lib.save(first.page, mine)).result, 'saved');
  assert.equal((await lib.save(first.page, mine)).result, 'saved', 'already there');
  const other = await lib.save(first.page, say('três'));
  assert.equal(other.result, 'conflict');
  assert.equal((await lib.page(first.page.id))!.excerpt, 'dois');
  await lib.saveAsCopy(first.page, say('três'), { title: 'a (cópia)' });
  assert.deepEqual((await lib.pages()).map((p) => p.excerpt).sort(), ['dois', 'três']);
});

test('two saves at once, in the same millisecond: one wins, the other is told', async () => {
  const lib = createLibrary(memoryBacking(), () => 1000);
  const first = await lib.save(newPage(), say('um'));
  assert.ok(first.result === 'saved');
  const both = await Promise.all([lib.save(first.page, say('A')), lib.save(first.page, say('B'))]);
  assert.deepEqual(both.map((r) => r.result).sort(), ['conflict', 'saved']);
});

test('a page deleted elsewhere is not brought back in silence', async () => {
  const lib = createLibrary(memoryBacking());
  const first = await lib.save(newPage(), say('um'));
  assert.ok(first.result === 'saved');
  await lib.erase([first.page.id]);
  assert.equal((await lib.save(first.page, say('dois'))).result, 'conflict');
  assert.equal((await lib.pages()).length, 0);
});

test('a save that fails stores nothing and says so', async () => {
  const fail = { next: false };
  const lib = createLibrary(memoryBacking(fail));
  const first = await lib.save(newPage({ title: 'a' }), say('um'));
  assert.ok(first.result === 'saved');
  fail.next = true;
  assert.equal((await lib.save(first.page, say('dois'))).result, 'failed');
  await assert.rejects(lib.patch([first.page.id], () => ({ favorite: true })));
  fail.next = false;
  assert.equal((await lib.page(first.page.id))!.excerpt, 'um');
  assert.equal((await lib.save(first.page, { kind: 'document', doc: { type: 'doc', content: [{ type: 'script' }] } })).result, 'failed');
});

test('star, folder and tags do not collide with what is being written', async () => {
  const lib = createLibrary(memoryBacking());
  const first = await lib.save(newPage(), say('um'));
  assert.ok(first.result === 'saved');
  await lib.patch([first.page.id], () => ({ favorite: true, tags: ['prova'] }));
  assert.equal((await lib.save(first.page, say('dois'))).result, 'saved');
  const page = (await lib.page(first.page.id))!;
  assert.deepEqual([page.favorite, page.tags, page.excerpt], [true, ['prova'], 'dois']);
});

test('migration: every readable page comes, once, and the originals stay as they were', async () => {
  const old = oldStorage({ um: note('um', 'texto um', { lesson: 'funcoes' }), dois: note('dois', '<b>dois</b>'), ruim: '{oops', novo: { ...note('novo', 'x'), version: 2 } });
  const before = new Map(old.data);
  const lib = createLibrary(memoryBacking());
  assert.deepEqual(await lib.migrate(old), { imported: 2, unreadable: 2, failed: 0 });
  assert.deepEqual(old.data, before, 'nothing in the old storage changed');
  const um = (await lib.page('um'))!;
  assert.deepEqual([um.title, um.link, um.createdAt, um.updatedAt, um.excerpt], ['T um', { kind: 'lesson', id: 'funcoes' }, 10, 20, 'texto um']);
  assert.equal((await lib.migrate(old)).imported, 0, 'a second start brings nothing again');
  await lib.erase(['um']);
  assert.equal((await lib.migrate(old)).imported, 0, 'what was deleted does not come back');
});

test('migration: a page edited by an old tab comes again, and never over what was written since', async () => {
  const lib = createLibrary(memoryBacking());
  await lib.migrate(oldStorage({ um: note('um', 'antes') }));
  await lib.migrate(oldStorage({ um: note('um', 'depois', { updatedAt: 30 }) }));
  assert.equal((await lib.page('um'))!.excerpt, 'depois');
  await lib.save((await lib.page('um'))!, say('meu'));
  await lib.migrate(oldStorage({ um: note('um', 'terceira', { updatedAt: 40 }) }));
  assert.deepEqual((await lib.pages()).map((p) => p.excerpt).sort(), ['meu', 'terceira']);
});

test('migration that cannot store fails without harm and works the next time', async () => {
  const fail = { next: true };
  const lib = createLibrary(memoryBacking(fail));
  const old = oldStorage({ um: note('um', 'texto') });
  assert.deepEqual(await lib.migrate(old), { imported: 0, unreadable: 0, failed: 1 });
  fail.next = false;
  assert.equal((await lib.migrate(old)).imported, 1);
});

test('recovery: what was being written returns; if the page moved on, as a copy; if it was saved, nothing', async () => {
  const lib = createLibrary(memoryBacking());
  const first = await lib.save(newPage({ title: 'a' }), say('um'));
  assert.ok(first.result === 'saved');
  const two = say('dois');
  assert.equal(await lib.recover({ page: first.page, content: two, at: 1 }), 'saved');
  assert.equal(await lib.recover({ page: first.page, content: say('outra'), at: 1 }), 'copied');
  assert.deepEqual((await lib.pages()).map((p) => p.title).sort(), ['a', 'a (recuperada)']);
});

test('a copy has its own handwriting; deleting one leaves the other', async () => {
  const lib = createLibrary(memoryBacking());
  const s = newId();
  const file = newId();
  await lib.putFile({ id: file, page: 'x', name: 'a.png', type: 'image/png', size: 1, data: new ArrayBuffer(1), createdAt: 1 });
  const saved = await lib.save(newPage(), say('um', [inkBlock(s), { type: 'image', attrs: { id: newId(), file, alt: '', width: 100 } }, { type: 'pdf', attrs: { id: newId(), file, name: 'a', surface: 'p1' } }]));
  assert.ok(saved.result === 'saved');
  await lib.change('strokes', [stroke(s), stroke(s), stroke('p1-p3')], []);
  const copy = (await lib.duplicate(saved.page.id))!;
  const open = await lib.open(copy.id);
  assert.ok(open && typeof open === 'object');
  const names = references(open.body.content).surfaces;
  assert.ok(!names.includes(s) && !names.includes('p1'));
  assert.equal((await lib.strokes(names[0]!)).length, 2);
  assert.equal((await lib.strokes(`${names[1]}-p3`)).length, 1);
  await lib.erase([saved.page.id]);
  assert.equal((await lib.strokes(s)).length, 0);
  assert.equal((await lib.strokes(names[0]!)).length, 2);
  assert.ok(await lib.file(file), 'the copy still shows the image');
  await lib.erase([copy.id]);
  assert.equal(await lib.file(file), undefined);
});

test('what no page shows is swept only after a week', async () => {
  let now = 1e12;
  const lib = createLibrary(memoryBacking(), () => now);
  const s = newId();
  await lib.save(newPage(), say('um', [inkBlock(s)]));
  await lib.change('strokes', [stroke(s), stroke('solta'), stroke('solta')], []);
  assert.equal(await lib.sweep(), 0);
  now += 6 * 86_400_000;
  assert.equal(await lib.sweep(), 0);
  now += 2 * 86_400_000;
  assert.equal(await lib.sweep(), 2);
  assert.equal((await lib.strokes(s)).length, 1);
});

test('folders, trash, archive, tags and order', async () => {
  const lib = createLibrary(memoryBacking());
  const f = (id: string, parent: string | null): Folder => ({ id, name: id, parent, createdAt: 1 });
  await lib.putFolder(f('mat', null)); await lib.putFolder(f('geo', 'mat'));
  const make = async (title: string, over: object) => { const r = await lib.save(newPage({ title, ...over }), say(title)); assert.ok(r.result === 'saved'); return r.page.id; };
  await make('Item 10', { folder: 'geo' }); await make('Item 9', { folder: 'mat', tags: ['prova'] }); const c = await make('Lixo', { folder: 'mat' }); await make('Velha', { archivedAt: 5 });
  await lib.patch([c], () => ({ trashedAt: 9 }));
  const names = async (view: Parameters<typeof pagesIn>[2]) => pagesIn(await lib.pages(), await lib.folders(), view, 'title').map((p) => p.title);
  assert.deepEqual(await names({ kind: 'folder', id: 'mat' }), ['Item 9', 'Item 10'], 'folders hold what is below them, numbers in order');
  assert.deepEqual(await names({ kind: 'all' }), ['Item 9', 'Item 10']);
  assert.deepEqual(await names({ kind: 'trash' }), ['Lixo']);
  assert.deepEqual(await names({ kind: 'archived' }), ['Velha']);
  assert.deepEqual(await names({ kind: 'tag', id: 'prova' }), ['Item 9']);
  await lib.removeFolder('geo');
  assert.deepEqual(await names({ kind: 'folder', id: 'mat' }), ['Item 9', 'Item 10'], 'pages of a removed folder move up');
});

test('subpages stand under their page; a loop still shows every page', () => {
  const p = (id: string, parent: string | null) => newPage({ id, parent, title: id });
  assert.deepEqual(tree([p('b', 'a'), p('a', null), p('c', 'b')]).map((t) => `${t.page.id}${t.depth}`), ['a0', 'b1', 'c2']);
  assert.equal(tree([p('a', 'b'), p('b', 'a')]).length, 2);
});

test('records from outside are checked field by field', () => {
  assert.ok(isPage(newPage()));
  for (const over of [{ title: 'x'.repeat(201) }, { kind: 'site' }, { rev: -1 }, { tags: [1] }, { link: { kind: 'lesson', id: 'nada' } }, { id: 'A B' }, { trashedAt: 'ontem' }]) assert.ok(!isPage({ ...newPage(), ...over }), JSON.stringify(over).slice(0, 60));
  for (const kind of ['document', 'notebook', 'board'] as const) assert.ok(isBody({ id: 'a', version: 1, content: emptyContent(kind) }));
  assert.ok(!isBody({ id: 'a', version: 2, content: emptyContent('board') }));
  assert.ok(!isBody({ id: 'a', version: 1, content: { kind: 'notebook', sheets: [] } }));
});
