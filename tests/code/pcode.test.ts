import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENVIRONMENTS } from '../../src/lib/environments.ts';
import { routes } from '../../src/lib/routes.ts';
import { fileAddress, readAddress } from '../../src/lib/code/address.ts';
import { around, diff, MOST, plan, versionId, type Version } from '../../src/lib/code/history.ts';
import { recursion } from '../../src/lib/code/algorithms.ts';
import { memory, shelf } from '../../src/lib/code/shelf.ts';
import { TRAIL } from '../../src/content/code/trail.ts';
import { TASKS } from '../../src/content/code/tasks.ts';
import { EXAMPLES } from '../../src/content/code/examples.ts';
import type { CodeFile } from '../../src/lib/code/project.ts';

const file = (path: string, text: string): CodeFile => ({ path, text }) as CodeFile;

test('the environments are where the routes say they are', () => {
  assert.deepEqual(Object.fromEntries(ENVIRONMENTS.map((e) => [e.id, e.href])), { courses: routes.courses, library: routes.library, museum: routes.museum, code: routes.code, notes: routes.notes, home: routes.home });
});
test('an address asks for one known thing, or for nothing', () => {
  const id = '0123abcd-ef45';
  assert.deepEqual(readAddress(`#${id}`), { kind: 'project', id, path: null });
  const there = fileAddress(id, 'src/ação & c.lua');
  assert.deepEqual(readAddress(there.slice(there.indexOf('#'))), { kind: 'project', id, path: 'src/ação & c.lua' });
  assert.deepEqual(readAddress('#linguagem=lua'), { kind: 'new', language: 'lua', link: null });
  assert.deepEqual(readAddress('#trilha=tables'), { kind: 'trail', part: 'tables' });
  assert.deepEqual(readAddress('', '?exercicio=lua-even'), { kind: 'task', id: 'lua-even', link: null }, 'an older address');
  for (const nothing of ['', '#', '#main']) assert.deepEqual(readAddress(nothing), { kind: 'none' }, nothing);
  assert.deepEqual(readAddress('', '?utm_source=x'), { kind: 'none' }, 'what others add to a link is not a question');
  assert.deepEqual(readAddress('#linguagem=Python'), { kind: 'new', language: 'python', link: null });
  for (const [hash, what, value] of [['#linguagem=cobol', 'language', 'cobol'], ['#linguagem=constructor', 'language', 'constructor'], [`#linguagem=cobol&de=${encodeURIComponent('/notes/aulas/funcoes/')}`, 'language', 'cobol'], ['#trilha=../x', 'part', '../x'], ['#x', 'place', 'x'], ['#projeto=<b>', 'place', 'projeto=<b>'], ['#constructor=1', 'place', 'constructor=1']] as const) assert.deepEqual(readAddress(hash), { kind: 'unknown', what, value }, hash);
  const from = (path: string) => { const a = readAddress(`#${new URLSearchParams({ linguagem: 'lua', de: path, titulo: 'x'.repeat(500) })}`); return a.kind === 'new' ? a.link : null; };
  assert.equal(from('/cursos/assistir/#v=a&list=b')?.title.length, 120);
  for (const out of ['https://evil.example/', '//evil.example/', '/notes//evil.example', 'javascript:alert(1)', '/\\evil.example', '/outro/', '/notes/"><b>']) assert.equal(from(out), null, out);
});
test('the trail of Lua leads only to programs and exercises of Lua, and to every exercise once', () => {
  assert.equal(TRAIL.length, 8);
  for (const p of TRAIL) { for (const e of p.examples) assert.equal(EXAMPLES.find((x) => x.id === e)?.language, 'lua', e); for (const t of p.tasks) assert.equal(TASKS.find((x) => x.id === t)?.language, 'lua', t); }
  const tasks = TRAIL.flatMap((p) => p.tasks);
  assert.equal(new Set(tasks).size, tasks.length);
  const words = JSON.parse(readFileSync(new URL('../../src/locales/pt-BR/tasks.json', import.meta.url), 'utf8')) as Record<string, string>;
  for (const p of TRAIL) assert.ok(Object.keys(words).some((k) => k.startsWith(`trail.${p.id}.`)), p.id);
});
test('a version is kept only when something changed, and the oldest make room', () => {
  const p = (text: string) => ({ id: 'p', files: [file('a.lua', text)] });
  let kept: Version[] = [];
  const keep = (text: string, now: number) => { const { add, drop } = plan(kept, p(text), 'run', now); if (add) kept = [...kept.filter((v) => !drop.includes(v.id)), add]; return add; };
  assert.ok(keep('1', 5));
  assert.equal(keep('1', 6), null);
  assert.equal(keep('2', 5)?.at, 6, 'two in one millisecond are two rows, in order');
  for (let i = 0; i < 60; i++) keep(`x${i}`, 100 + i);
  assert.equal(kept.length, MOST.versions);
  assert.equal(kept.at(-1)!.files[0]!.text, 'x59');
  keep('y'.repeat(MOST.bytes / 2 - 100), 999);
  assert.ok(kept.length < MOST.versions, 'and by weight');
  assert.ok(versionId('p', 9) < versionId('p', 10));
  assert.equal(plan([], { id: 'p', files: [] }, 'run', 1).add, null);
});
test('what changed, line by line: each side can be written again from it', () => {
  const pairs: [string, string][] = [['', ''], ['a', 'a'], ['a\nb\nc', 'a\nx\nc'], ['a\nb', ''], ['', 'a\nb'], ['a\nb\nc\nd', 'b\nc\ne\nd'], ['a\na\na', 'a\na'], [Array.from({ length: 3000 }, (_, i) => `l${i}`).join('\n'), Array.from({ length: 3000 }, (_, i) => `m${i}`).join('\n')]];
  for (const [before, after] of pairs) {
    const d = diff(before, after);
    assert.equal(d.filter((c) => c.kind !== 'in').map((c) => c.text).join('\n'), before);
    assert.equal(d.filter((c) => c.kind !== 'out').map((c) => c.text).join('\n'), after);
    for (const c of d) assert.equal((c.kind === 'out' ? before : after).split('\n')[c.line - 1], c.text);
  }
  assert.equal(diff('a\nb\nc\nd', 'b\nc\ne\nd').filter((c) => c.kind !== 'same').length, 2, 'no more than what changed');
  const far = around(diff('1\n2\n3\n4\n5\n6\n7\n8\n9', '1\n2\n3\n4\nX\n6\n7\n8\n9'), 1);
  assert.deepEqual(far.map((c) => c && `${c.kind[0]}${c.text}`).filter(Boolean), ['s4', 'o5', 'iX', 's6']);
});
test('recursion goes down to its base and comes back with the answer', () => {
  const steps = recursion();
  const deep = steps.map((s) => s.cells?.length ?? s.dots?.length ?? 0);
  assert.ok(Math.max(...deep) > 1 && deep.at(-1)! <= Math.max(...deep));
  assert.ok(steps.at(-1)!.values);
});
test('versions, plans and projects live and leave together', async () => {
  let clock = 1;
  const s = shelf(memory(), () => clock++);
  await s.remember({ id: 'p1', files: [file('a', '1')] }, 'run'); await s.remember({ id: 'p1', files: [file('a', '2')] }, 'pause'); await s.remember({ id: 'p12', files: [file('a', '3')] }, 'run');
  assert.deepEqual((await s.versions('p1')).map((v) => v.files[0]!.text), ['2', '1']);
  await s.remove('p1');
  assert.deepEqual([(await s.versions('p1')).length, (await s.versions('p12')).length], [0, 1], 'only its own');
  await s.plan('lua-even', '2027-01-05'); await s.tried('lua-even', true);
  assert.equal((await s.done())[0]!.day, '2027-01-05', 'a try does not lose the day');
  await s.plan('lua-even', null);
  assert.equal((await s.done())[0]!.day, undefined);
  assert.ok((await s.done())[0]!.at > 0, 'and the day does not lose what was done');
});
