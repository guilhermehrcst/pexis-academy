// What a program may put on the page, and how much: nothing it sends can hold the page, and what would not be shown is not lost in silence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axis } from '../../src/lib/code/axis.ts';
import { MOST, read, weight } from '../../src/lib/code/protocol.ts';
import { BACKUP, readBackup, readZip, writeBackup, writeZip, type Kept } from '../../src/lib/code/zip.ts';

test('the lines of a chart are few and hold every value, whatever the values', () => {
  for (const values of [[1, 2, 3], [0.1 + 0.2, 0.3], [5, 5], [0], [], [-3, 7], [1e17, 1e17 + 16], [-1e300, 1e300], [5e-324, 0], [1e-9, 2e-9], [123456.7, 123456.8], [-0.0001, -5000]]) {
    for (const zero of [false, true]) {
      const { low, high, ticks } = axis(values, zero);
      assert.ok(Number.isFinite(low) && Number.isFinite(high) && low < high, `${values}: ${low} ${high}`);
      assert.ok(ticks.length >= 2 && ticks.length <= 12, `${values}: ${ticks}`);
      for (const v of values) assert.ok(v >= low - Math.abs(low) * 1e-9 && v <= high + Math.abs(high) * 1e-9, `${v} in ${low}..${high}`);
      if (zero && values.length) assert.ok(low <= 0 && high >= 0);
    }
  }
});
test('tables and charts have a weight of their own: a loop of small ones ends, and the largest honest one is let through', () => {
  const table = (rows: number, columns: number) => read({ is: 'table', id: 1, columns: Array(columns).fill('a'), rows: Array.from({ length: rows }, () => Array(columns).fill(1)), more: 0 })!;
  assert.ok(MOST.drawn / weight(table(1, 1)) <= 300);
  assert.ok(weight(table(MOST.rows, MOST.columns)) < MOST.drawn);
  const chart = (x: unknown, ys: unknown[], more: object = {}) => read({ is: 'chart', id: 1, chart: { kind: 'line', x, series: ys.map((y, i) => ({ name: `s${i}`, y })), title: '', axes: ['t (s)', 'v (m/s)'], ...more } });
  assert.ok(weight(chart([1], [[1]])!) >= 500);
  assert.equal(chart([1], [[1.7e308]]), null);
  const long = Array(2500).fill(1);
  assert.ok(weight(chart(long, [long, long])!) >= 5500, 'every series weighs');
  assert.equal(chart(long, [long, long, long]), null, 'the points of all the series are counted together');
  for (const bad of [chart([1], []), chart([1], Array(7).fill([1])), chart([1, 2], [[1, 2], [1]]), chart([1], [[1]], { axes: ['x'] }), chart([1], [[1]], { axes: ['x', 'y'.repeat(81)] }), chart([1], [[1]], { axes: [{}, ''] }), chart([1], [[1]], { series: [null] }), chart([1], [[1]], { series: [{ name: 1, y: [1] }] })]) assert.equal(bad, null);
  // Ten thousand lines read one by one are an honest program.
  assert.ok(weight(read({ is: 'echo', id: 1, text: '12345678' })!) * 10_000 < MOST.drawn);
});
const project = (name: string, files: [string, string][], more: Partial<Kept> = {}): Kept => ({ name, language: 'python', main: files[0]![0], input: '', folders: [], files: files.map(([path, text]) => ({ path, text })), ...more });
test('the projects taken away together come back whole: names, language, main file, input, empty folders', async () => {
  const deep = 'a/b/c/d/e/f/g/h.py';
  const all = [
    project('Notas: 1º/2º', [['principal.py', 'print(1)\n'], [deep, 'x = 1\n']], { input: 'Ana\n', folders: ['vazia'] }),
    project('Notas: 1º/2º', [['index.html', '<p>']], { language: 'web' }), project('con', [['a.lua', '']], { language: 'lua' }), project('…', [['a.py', '']]),
    ...Array.from({ length: 30 }, (_, i) => project(`p${i}`, Array.from({ length: 8 }, (_, k) => [`f${k}.py`, `${i}`] as [string, string]))),
  ];
  const back = await readBackup(await writeBackup(all).arrayBuffer());
  assert.deepEqual(back!.left, []);
  assert.deepEqual(back!.projects, all);
});
test('a ZIP that is not of the PCode is not taken for one, and a false one brings nothing it should not', async () => {
  assert.equal(await readBackup(await writeZip([{ path: 'a.py', text: '' }]).arrayBuffer()), null);
  const said = (projects: unknown) => ({ path: BACKUP, text: JSON.stringify({ pcode: 1, projects }) });
  const one = { folder: 'a', name: 'A', language: 'python', main: 'x.py', input: '', folders: ['../fora', 'ok', 7] };
  const r = (await readBackup(await writeZip([said([one, { ...one, language: 'cobol' }, { ...one, folder: 'nada' }, null, { ...one, folder: '..' }]), { path: 'a/x.py', text: '1' }, { path: 'a/../../y.py', text: '2' }, { path: 'a/z.py', text: '3' }]).arrayBuffer()))!;
  assert.deepEqual(r.projects.map((p) => [p.name, p.files.map((f) => f.path), p.folders]), [['A', ['x.py', 'z.py'], ['ok']]]);
  assert.equal(r.left.length, 5);
  for (const text of ['{', '[]', 'null', '{"projects":1}']) await assert.rejects(writeZip([{ path: BACKUP, text }]).arrayBuffer().then(readBackup), /broken/);
});
test('the folder a ZIP is made of does not count in how deep a project goes', async () => {
  const deep = 'a/b/c/d/e/f/g/h.py';
  assert.deepEqual((await readZip(await writeZip([{ path: `projeto/${deep}`, text: '' }, { path: 'projeto/i.py', text: '' }]).arrayBuffer())).files.map((f) => f.path), [deep, 'i.py']);
  assert.deepEqual((await readZip(await writeZip([{ path: `projeto/a/${deep}`, text: '' }, { path: 'projeto/i.py', text: '' }]).arrayBuffer())).left, [`projeto/a/${deep}`]);
});
