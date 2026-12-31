import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backup, fromBase64, only, readBackup, restore, toBase64, type Read } from '../../src/lib/notes/backup.ts';
import { createLibrary, memoryBacking } from '../../src/lib/notes/db.ts';
import { newId, newPage, type Content } from '../../src/lib/notes/model.ts';
import { STRIDE, type Mark, type Stroke } from '../../src/lib/notes/ink/types.ts';

const doc = (text: string, more: object[] = []): Content => ({ kind: 'document', doc: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: newId() }, content: [{ type: 'text', text }] }, ...(more as [])] } });
const stroke = (surface: string): Stroke => ({ id: newId(), surface, order: 1, tool: 'pen', color: 'ink', width: 2, opacity: 1, points: new Float32Array(STRIDE * 2).map((_, i) => i / 3), at: 1 });
const fresh = () => { const fail = { next: false }; return { lib: createLibrary(memoryBacking(fail)), fail }; };
const bytes = new Uint8Array(70_000).map((_, i) => (i * 7) % 256);
async function full() {
  const { lib } = fresh();
  await lib.putFolder({ id: 'pasta', name: 'Provas', parent: null, createdAt: 1 });
  const saved = await lib.save(newPage({ id: 'uma', title: 'Parábolas', folder: 'pasta', tags: ['enem'] }), doc('vértice', [
    { type: 'ink', attrs: { id: newId(), surface: 'mao', use: 'write', height: 300, paper: 'ruled', spacing: 32, tone: 'auto' } },
    { type: 'pdf', attrs: { id: newId(), file: 'livro', name: 'livro.pdf', surface: 'sobre' } }]));
  assert.equal(saved.result, 'saved');
  await lib.save(newPage({ id: 'duas', title: 'Dentro', parent: 'uma' }), doc('filha'));
  await lib.change('strokes', [stroke('mao'), stroke('sobre-p2')], []);
  await lib.change('marks', [{ id: 'm1', surface: 'sobre-p1', kind: 'comment', color: 'blue', boxes: [[1, 2, 3, 4]], text: 'rever', at: 5 } satisfies Mark], []);
  await lib.putFile({ id: 'livro', page: 'uma', name: 'livro.pdf', type: 'application/pdf', size: bytes.length, data: bytes.slice().buffer, createdAt: 1 });
  return lib;
}
const read = (text: string): Read => { const r = readBackup(text); assert.ok(typeof r === 'object'); return r; };
const written = async (lib: Awaited<ReturnType<typeof full>>, study: unknown = null) => [...backup(await lib.everything(), study)].join('');

test('base64 goes and comes back, at the seams of its parts too', () => {
  for (const n of [0, 1, 2, 32765, 32766, 32767, 70_000]) assert.deepEqual(fromBase64(toBase64(bytes.subarray(0, n))), bytes.slice(0, n));
});

test('everything comes back in an empty browser, byte by byte; twice changes nothing', async () => {
  const from = await full();
  const file = read(await written(from, { version: 1 }));
  assert.equal(file.damaged, 0);
  assert.deepEqual(file.study, { version: 1 });
  const { lib } = fresh();
  assert.deepEqual(await restore(lib, file), { added: 2, same: 0, beside: 0, unreadable: 0, videos: 0, cards: 0 });
  const [a, b] = [await from.everything(), await lib.everything()];
  for (const k of ['bodies', 'folders', 'strokes', 'marks', 'files'] as const) assert.deepEqual(b[k], a[k], k);
  assert.equal((await lib.page('duas'))!.parent, 'uma');
  assert.match((await lib.texts()).find((t) => t.id === 'uma')!.text, /vertice/);
  assert.deepEqual(await restore(lib, file), { added: 0, same: 2, beside: 0, unreadable: 0, videos: 0, cards: 0 });
});

test('a page that changed since keeps both versions, each with its own handwriting', async () => {
  const lib = await full();
  const file = read(await written(lib));
  // Only the ink changed: the words of the page are the same.
  await lib.change('strokes', [stroke('mao')], []);
  assert.deepEqual(await restore(lib, file), { added: 0, same: 1, beside: 1, unreadable: 0, videos: 0, cards: 0 });
  assert.equal((await lib.strokes('mao')).length, 2);
  const copy = (await lib.pages()).find((p) => p.title === 'Parábolas (da cópia)')!;
  const opened = await lib.open(copy.id);
  assert.ok(opened && typeof opened === 'object' && opened.body.content.kind === 'document');
  const surfaces = opened.body.content.doc.content!.map((n) => n.attrs!['surface']).filter(Boolean) as string[];
  assert.equal((await lib.strokes(surfaces[0]!)).length, 1);
  assert.equal((await lib.strokes(`${surfaces[1]!}-p2`)).length, 1);
  assert.equal((await lib.marks(surfaces[1]!)).length, 1);
  assert.equal((await restore(lib, file)).beside, 0, 'not once more');
});

test('a failure in the middle leaves nothing', async () => {
  const file = read(await written(await full()));
  const { lib, fail } = fresh();
  fail.next = true;
  await assert.rejects(restore(lib, file));
  fail.next = false;
  assert.equal((await lib.pages()).length, 0);
});

test('what is not a backup is refused; what is damaged in one is left out and counted', async () => {
  for (const bad of ['', '[]', '{}', '{"format":"x","version":1}', 'null']) assert.equal(readBackup(bad), 'not-a-backup');
  const text = await written(await full());
  assert.equal(readBackup(text.replace('"version":1', '"version":2')), 'newer');
  const v = JSON.parse(text);
  v.strokes[0].points = '!!';
  v.files[0].size = 3;
  v.pages[1].id = '../x';
  v.folders[0].parent = 'pasta';
  v.pages[0].folder = 'nenhuma';
  const got = read(JSON.stringify(v));
  assert.equal(got.damaged, 3);
  const { lib } = fresh();
  await restore(lib, got);
  assert.equal((await lib.folders())[0]!.parent, null, 'a folder inside itself comes out');
  assert.equal((await lib.pages()).length, 1);
  assert.equal((await lib.pages())[0]!.folder, null);
  // A document the editor cannot read never gets in.
  const w = JSON.parse(text);
  w.bodies.find((b: { id: string }) => b.id === 'uma').content.doc.content.push({ type: 'script', text: 'alert(1)' });
  assert.equal((await restore(fresh().lib, read(JSON.stringify(w)))).unreadable, 1);
});

test('one page takes only what is its own', async () => {
  const all = only(await (await full()).everything(), ['duas']);
  assert.deepEqual([all.pages.length, all.strokes.length, all.files.length, all.marks.length], [1, 0, 0, 0]);
});
