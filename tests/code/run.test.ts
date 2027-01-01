import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flawsOf, guardLoops, link, LinkError } from '../../src/lib/code/link.ts';
import { read } from '../../src/lib/code/protocol.ts';
import { PAGE_SANDBOX, pagePolicy, SANDBOX, WORKER_POLICY } from '../../src/lib/code/frame.ts';
import { ALGORITHMS, binary, bubble, linear, RUN, selection } from '../../src/lib/code/algorithms.ts';
import { languageIn, practiceAddress } from '../../src/lib/code/practice.ts';
import { TASKS } from '../../src/content/code/tasks.ts';
import { EXAMPLES } from '../../src/content/code/examples.ts';

test('the frames: an origin that is nobody\'s, no way out, nothing asked of the network', () => {
  for (const s of [SANDBOX, PAGE_SANDBOX]) assert.doesNotMatch(s, /same-origin|navigation|popups|modals|downloads|storage/);
  for (const p of [WORKER_POLICY, pagePolicy(['x'])]) {
    for (const closed of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "frame-src 'none'", "object-src 'none'"]) assert.ok(p.includes(closed), closed);
    assert.doesNotMatch(p, /https?:|\*|'self'/);
  }
  assert.doesNotMatch(pagePolicy(['x']), /script-src[^;]*'unsafe/, 'a page runs only the scripts that were prepared');
});
test('what a frame says is read field by field; what is not one of the messages is dropped', () => {
  for (const bad of [null, 1, 'out', {}, { is: 'open', path: '/x' }, { is: 'out', id: 1, parts: 'x' }, { is: 'out', id: -1, parts: [] }, { is: 'out', id: 1, parts: [['html', '<img>']] }, { is: 'end', id: 1, ok: 'yes', error: null }, { is: 'table', id: 1, columns: ['a'], rows: [[1, 2]], more: 0 }, { is: 'table', id: 1, columns: ['a'], rows: [[{}]], more: 0 }, { is: 'chart', id: 1, chart: { kind: 'line', x: [1], series: [{ name: '', y: [Infinity] }], title: '', axes: ['', ''] } }, { is: 'db', id: 1, bytes: 'x' }]) assert.equal(read(bad), null, JSON.stringify(bad));
  assert.deepEqual(read({ is: 'out', id: 1, parts: [['out', 'a']], extra: 1 }), { is: 'out', id: 1, parts: [['out', 'a']] });
});
test('modules: only files of the project, each after what it needs', () => {
  const files = new Map([['a.js', "import { b } from './lib/b.js';\nexport default 'b';"], ['lib/b.js', "import '../c';"], ['c.ts', 'const s = "import \'x\'";']]);
  assert.deepEqual(link(files, ['a.js']).map((m) => m.path), ['c.ts', 'lib/b.js', 'a.js']);
  const why = (text: string) => { try { link(new Map([['a.js', text], ['b.js', "import './a.js'"]]), ['a.js']); return 'fine'; } catch (e) { return (e as LinkError).why; } };
  assert.deepEqual(["import 'lodash'", "import 'https://x.y/z.js'", "import 'data:text/javascript,1'", "import '//x.y'", "import '../a.js'", "import './no.js'", "import './b.js'", 'import(x)', "export * from 'lodash'"].map(why), ['package', 'outside', 'outside', 'outside', 'missing', 'missing', 'cycle', 'dynamic', 'package']);
});
test('loops ask before each turn, on the lines they had, and mean what they meant', () => {
  const text = 'let n = 0;\nfuera: for (let i = 0; i < 3; i++) {\n  for (const j of [1, 2]) { if (j === 2) continue fuera; n += j; }\n}\nlet k = 0; do k++; while (k < 4)\nwhile (k > 0) k--;\nreturn [n, k, turns.length];';
  const guarded = guardLoops(text, 'turn');
  assert.equal(guarded.split('\n').length, text.split('\n').length);
  const turns: number[] = [];
  assert.deepEqual(new Function('turn', 'turns', guarded)(() => () => { turns.push(1); }, turns), [3, 0, turns.length]);
  assert.ok(turns.length >= 14);
  let left = 50;
  assert.throws(() => new Function('turn', guardLoops('for(;;){}', 'turn'))(() => () => { if (!left--) throw new Error('stop'); }), /stop/);
  assert.equal(flawsOf('a.js', 'const a = ;\n', false)[0]?.line, 1);
  assert.deepEqual(flawsOf('a.ts', 'const a: number = 1;', true), []);
});
test('the algorithms end where the algorithm ends', () => {
  const numbers = (steps: ReturnType<typeof bubble>) => steps.at(-1)!.cells!.map((c) => +c.text);
  for (const sort of [bubble, selection]) for (const values of [[5, 1, 4], [1, 2, 3], [2, 2, 1], [1]]) assert.deepEqual(numbers(sort(values)), [...values].sort((a, b) => a - b));
  for (const find of [linear, binary]) { assert.ok(find([1, 3, 5], 5).at(-1)!.cells!.some((c) => c.role === 'found')); assert.ok(!find([1, 3, 5], 4).at(-1)!.cells!.some((c) => c.role === 'found')); }
  for (const id of ALGORITHMS) { const steps = RUN[id](); assert.ok(steps.length >= 3, id); assert.deepEqual(RUN[id](), steps, 'the same each time'); }
});
test('a lesson leads to the PCode only when its name says it is of programming', () => {
  for (const [title, language] of [['Curso de Python: aula 1', 'python'], ['JavaScript para iniciantes', 'javascript'], ['Programação em Lua', 'lua'], ['HTML5 e CSS3', 'web'], ['Banco de dados com SQL', 'sql'], ['Algoritmos e lógica de programação', 'python'], ['Linguagem C do zero', 'c'], ['C++ moderno', 'cpp'], ['A lua e as marés', null], ['Função quadrática', null], ['Citologia', null]] as const) assert.equal(languageIn(title), language, title);
  assert.equal(practiceAddress('python', { path: '/cursos/assistir/#v=a&list=b', title: 'A & B' }), '/code/#linguagem=python&de=%2Fcursos%2Fassistir%2F%23v%3Da%26list%3Db&titulo=A+%26+B');
});
test('every exercise and example has its words, once, in its place', () => {
  const words = JSON.parse(readFileSync(new URL('../../src/locales/pt-BR/tasks.json', import.meta.url), 'utf8')) as Record<string, string>;
  assert.equal(new Set([...TASKS, ...EXAMPLES].map((t) => t.id)).size, TASKS.length + EXAMPLES.length);
  for (const t of TASKS) { for (const key of ['title', 'goal', 'say', 'why', ...Array.from({ length: t.hints }, (_, i) => `hint${i + 1}`)]) assert.ok(words[`${t.id}.${key}`], `${t.id}.${key}`); assert.ok(t.cases.length >= (['sql', 'web'].includes(t.language) ? 1 : 2) && t.answer.trim(), t.id); assert.ok(!t.files.some(([, text]) => text.trim() === t.answer.trim()), `${t.id} starts solved`); }
});
