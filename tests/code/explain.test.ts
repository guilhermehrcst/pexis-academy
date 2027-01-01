import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explain, type Help } from '../../src/lib/code/explain.ts';
import { diff, marksOf } from '../../src/lib/code/history.ts';
import { GLYPHS, glyphOf, WEARS } from '../../src/lib/code/icons.ts';

test('a message a runtime is known to write has its explanation, and the others have none', () => {
  const known: [Parameters<typeof explain>[0], string, Help, string?][] = [
    ['python', "NameError: name 'x' is not defined", 'name', 'x'], ['python', "SyntaxError: expected ':'", 'colon'], ['python', "SyntaxError: '(' was never closed", 'open', '('], ['python', 'ZeroDivisionError: division by zero', 'zero'], ['python', "KeyError: 'nota'", 'key', "'nota'"],
    ['python', "TypeError: unsupported operand type(s) for -: 'str' and 'int'", 'operands', 'str - int'], ['python', "ValueError: invalid literal for int() with base 10: 'a'", 'number', "'a'"], ['python', "IndentationError: expected an indented block after 'if' statement on line 1", 'indent'],
    ['lua', "error: principal.lua:2: attempt to index a nil value (global 'aluno')", 'nilIndex', 'aluno'], ['lua', "error: principal.lua:2: attempt to call a nil value (global 'soma')", 'nilCall', 'soma'],
    ['javascript', 'ReferenceError: total is not defined', 'name', 'total'], ['web', "ReferenceError: Can't find variable: total", 'name', 'total'], ['typescript', 'TypeError: Assignment to constant variable.', 'constant'],
    ['javascript', "TypeError: Cannot read properties of undefined (reading 'nome')", 'undefinedRead'], ['javascript', "TypeError: can't access property \"nome\", a is undefined", 'undefinedRead'], ['javascript', "TypeError: undefined is not an object (evaluating 'a.nome')", 'undefinedRead'],
    ['sql', 'Error: no such table: alunos', 'table', 'alunos'], ['sql', 'Error: near "FORM": syntax error', 'sqlSyntax', 'FORM'],
  ];
  for (const [language, message, id, what] of known) { const e = explain(language, message); assert.equal(e?.id, id, message); if (what !== undefined) assert.equal(e?.what, what, message); }
  for (const other of ['ValueError: o valor precisa ser positivo', 'Exception: NameError', 'RuntimeError: x is not defined', '']) for (const language of ['python', 'lua', 'javascript', 'sql', 'rust'] as const) assert.equal(explain(language, other), null, `${language}: ${other}`);
  const words = JSON.parse(readFileSync(new URL('../../src/locales/pt-BR/code.json', import.meta.url), 'utf8')) as Record<string, string>;
  const ids = [...readFileSync(new URL('../../src/lib/code/explain.ts', import.meta.url), 'utf8').matchAll(/\/, '(\w+)'\]/g)].map((m) => m[1]!);
  assert.ok(ids.length > 30);
  assert.deepEqual([...new Set(ids)].filter((id) => !words[`help.${id}`]), []);
  assert.deepEqual(Object.keys(words).filter((k) => k.startsWith('help.') && !ids.includes(k.slice(5))), [], 'no words without a rule');
});
test('beside the lines: what is new, what took the place of something, where something was taken out', () => {
  const marks = (a: string, b: string): string => marksOf(diff(a, b)).map(({ line, kind }) => `${line}${kind}`).join(' ');
  assert.equal(marks('a\nb\nc', 'a\nb\nc'), '');
  assert.equal(marks('a\nc', 'a\nb\nc'), '2in');
  assert.equal(marks('a\nb\nc', 'a\nB\nc'), '2edit');
  assert.equal(marks('a\nb\nc', 'a\nB\nB2\nc'), '2edit 3in');
  assert.equal(marks('a\nb\nc', 'a\nc'), '2out');
  assert.equal(marks('a\nb\nc', 'b\nc'), '1out');
  assert.equal(marks('a\nb', 'a'), '2out', 'after the last line: whoever draws it keeps to the last there is');
  assert.equal(marks('a\nb\nc\nd', 'A\nb\nc\nd\ne'), '1edit 5in');
});
test('a file of very many lines is compared too: the marks are asked for while one writes', () => {
  const lines = (n: number, text: (i: number) => string) => Array.from({ length: n }, (_, i) => text(i)).join('\n');
  const found = marksOf(diff(lines(90_000, (i) => `a${i % 9}`), lines(90_000, (i) => `b${i % 7}`)));
  assert.equal(found.length, 90_000); assert.ok(found.every((m) => m.kind === 'edit'));
});
test('the icons are drawings on one grid, and a file has the letters of its language', () => {
  for (const [name, d] of Object.entries(GLYPHS)) { assert.match(d, /^M[\dMLHVQTAZ .-]+$/, name); for (const n of d.match(/-?\d*\.?\d+/g)!) assert.ok(Math.abs(Number(n)) <= 24, `${name}: ${n}`); }
  assert.deepEqual(Object.values(WEARS).filter((g) => !(g in GLYPHS)), []);
  assert.deepEqual(['a.py', 'b/c.lua', 'x.hpp', 'dados.csv', 'LEIA.md'].map((p) => glyphOf(p)), ['lang-python', 'lang-lua', 'file', 'file', 'file']);
  assert.equal(glyphOf('foto.png', true), 'image');
});
