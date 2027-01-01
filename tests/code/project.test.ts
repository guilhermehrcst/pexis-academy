import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addFile, addFolder, badName, badPath, cleanPath, foldersOf, freePath, isUntouched, LIMITS, mend, move, newProject, remove, search, type Project } from '../../src/lib/code/project.ts';
import { memory, shelf } from '../../src/lib/code/shelf.ts';
import { LANGUAGES } from '../../src/lib/code/languages.ts';

const project = (paths: string[]) => newProject('python', 'p', paths.map((p) => [p, ''] as const));

test('names no device takes, or that hide what they are, are refused', () => {
  for (const [name, why] of [['', 'empty'], ['  ', 'empty'], ['..', 'dots'], ['.', 'dots'], ['a.', 'dots'], ['a ', 'dots'], ['a/b', 'characters'], ['a\\b', 'characters'], ['a\u202etxt.py', 'characters'], ['a\u0000', 'characters'], ['CON', 'reserved'], ['nul.txt', 'reserved'], ['__proto__', 'reserved'], ['x'.repeat(81), 'long']] as const) assert.equal(badName(name), why, JSON.stringify(name));
  for (const name of ['principal.py', 'Exercício 1.lua', '.editorconfig', 'ação', '数据.txt']) assert.equal(badName(name), null, name);
  assert.equal(badPath(Array(9).fill('a').join('/')), 'deep');
});
test('a path stays inside the project', () => {
  for (const path of ['../a', 'a/../../b', '/etc/passwd', 'C:\\x', 'c:x', '', './', '..\\..\\a']) assert.equal(cleanPath(path), null, path);
  assert.equal(cleanPath('./a//b/../c.py'), 'a/c.py');
  assert.equal(cleanPath('a\\b.py'), 'a/b.py');
});
test('files: added once, whatever the capitals; limits hold', () => {
  const p = project(['a.py']);
  assert.equal(addFile(p, { path: 'A.PY', text: '' }), 'taken');
  assert.equal(addFile(p, { path: 'big.txt', text: 'x'.repeat(LIMITS.file + 1) }), 'big');
  assert.equal(addFile(p, { path: 'x.exe', text: '', bytes: new Uint8Array(3) }), 'kind');
  const many = project(Array.from({ length: LIMITS.files }, (_, i) => `f${i}.py`));
  assert.equal(addFile(many, { path: 'more.py', text: '' }), 'many');
  const full = project(['x.py']);
  for (let i = 0; i < 10; i++) assert.equal(addFile(full, { path: `f${i}`, text: 'x'.repeat(LIMITS.file) }), null);
  assert.equal(addFile(full, { path: 'last', text: 'x' }), 'full');
});
test('moving a folder takes what it holds, the main file and the tabs; never into itself, never over another', () => {
  const p = project(['src/a.py', 'src/lib/b.py', 'c.py']);
  p.main = 'src/a.py'; p.open = ['src/a.py', 'c.py']; p.active = 'src/a.py';
  assert.equal(move(p, 'src', 'src/lib/x'), 'dots');
  assert.equal(move(p, 'src/a.py', 'C.py'), 'taken');
  assert.equal(move(p, 'src', 'code'), null);
  assert.deepEqual(p.files.map((f) => f.path), ['code/a.py', 'code/lib/b.py', 'c.py']);
  assert.deepEqual([p.main, p.active, p.open], ['code/a.py', 'code/a.py', ['code/a.py', 'c.py']]);
  remove(p, 'code');
  assert.deepEqual([p.files.length, p.main, p.active], [1, 'c.py', 'c.py']);
  assert.equal(freePath(p, 'c.py'), 'c 2.py');
  assert.equal(addFolder(p, 'vazia'), null);
  assert.deepEqual(foldersOf(p), ['vazia']);
});
test('a record that was damaged is mended or refused, never trusted', () => {
  assert.equal(mend(null), null);
  assert.equal(mend({ id: 1, files: [] }), null);
  const m = mend({ id: 'abc', language: 'cobol', files: [{ path: '../x', text: 'a' }, { path: 'ok.py', text: 'b' }, { path: 'y' }, null], main: 'gone.py', open: ['ok.py', 'no'], settings: { seconds: 9999, keepDb: 'yes' }, link: { path: 'https://evil.example/', title: 'x' } })!;
  assert.deepEqual([m.files.map((f) => f.path), m.main, m.open, m.settings, m.link, m.language], [['ok.py'], 'ok.py', ['ok.py'], { seconds: 10, keepDb: false }, null, 'python']);
});
test('search says where, in every text of the project', () => {
  const p = newProject('python', 'p', [['b.py', 'x\nSoma = 1'], ['a.py', 'soma']]);
  assert.deepEqual(search(p, 'soma').map((h) => [h.path, h.line, h.column]), [['a.py', 1, 1], ['b.py', 2, 1]]);
  assert.deepEqual(search(p, ''), []);
});
test('the shelf: an older copy never replaces a newer one, nor brings back what was deleted', async () => {
  const s = shelf(memory(), () => 5);
  const p = newProject('lua', 'p');
  assert.deepEqual(await s.keep(p), { result: 'kept', rev: 1 });
  assert.deepEqual(await s.keep(p), { result: 'newer' }, 'another page kept it since');
  assert.deepEqual(await s.keep({ ...p, rev: 1, name: 'q' }), { result: 'kept', rev: 2 });
  assert.deepEqual((await s.list()).map((x) => [x.name, x.files]), [['q', 1]]);
  await s.remove(p.id);
  assert.deepEqual(await s.keep({ ...p, rev: 2 }), { result: 'gone' });
  await s.tried('t', false); await s.tried('t', true); await s.tried('t', false);
  assert.deepEqual(await s.done(), [{ id: 't', at: 5, tries: 3 }], 'right once is right');
  const slip = { language: 'python', name: 'NameError', project: 'x', path: 'a.py', line: 1 };
  await s.slip({ ...slip, message: "name 'a' is not defined" }); await s.slip({ ...slip, message: "name 'b' is not defined" });
  assert.deepEqual((await s.slips()).map((x) => x.times), [2], 'the same kind of mistake');
  await s.eraseAll();
  assert.deepEqual([await s.list(), await s.done(), await s.slips()], [[], [], []]);
});
test('every language starts with a file of its own, and only what runs has a runtime', () => {
  for (const l of LANGUAGES) { const p = newProject(l.id, 'x'); assert.ok(p.files.some((f) => f.path === p.main && f.text), l.id); assert.equal(l.runs, l.runtimes.length > 0, l.id); }
  assert.deepEqual(LANGUAGES.filter((l) => l.runs).map((l) => l.id), ['python', 'lua', 'javascript', 'typescript', 'web', 'sql']);
});
test('only a project nobody touched is given again to who asks for a new one', () => {
  const fresh = () => newProject('python', 'Novo projeto');
  const touched: [string, (p: Project) => void][] = [
    ['a letter', (p) => { p.files[0]!.text += ' '; }], ['a name', (p) => { p.name = 'Meu'; }], ['a file', (p) => { addFile(p, { path: 'b.py', text: '' }); }], ['a folder', (p) => { p.folders.push('x'); }],
    ['an input', (p) => { p.input = '1'; }], ['a limit', (p) => { p.settings.seconds = 30; }], ['tables', (p) => { p.db = new ArrayBuffer(1); }], ['an exercise', (p) => { p.task = 'x'; }],
    ['a lesson', (p) => { p.link = { path: '/notes/aulas/funcoes/', title: 'x' }; }], ['another file of the same size', (p) => { p.files[0]!.path = 'outro.py'; }], ['another language', (p) => { p.language = 'lua'; }],
  ];
  assert.ok(isUntouched(fresh(), fresh()));
  assert.ok(isUntouched({ ...fresh(), rev: 4, updatedAt: 1, open: [], active: null }, fresh()), 'having been opened is not having been touched');
  for (const [what, touch] of touched) { const p = fresh(); touch(p); assert.ok(!isUntouched(p, fresh()), what); }
});
