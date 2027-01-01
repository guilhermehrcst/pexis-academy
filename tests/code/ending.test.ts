import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diagnosis, endingOf, isFailure, panelAfter, type Ended, type Ending } from '../../src/lib/code/ending.ts';

const wrong = { message: "Type 'string' is not assignable to type 'number'.", path: 'principal.ts', line: 2, column: 7, code: 'TS2322', error: true };
const ended = (o: Partial<Ended>): Ended => ({ state: 'error', why: null, error: null, problems: [], unread: false, ...o });
const fault = (name: string, message: string) => ({ name, message, path: null, line: null, column: null });

test('a run ends in one of nine ways, whatever the language', () => {
  const ways: [Parameters<typeof endingOf>[0], Partial<Ended>, Ending][] = [
    ['python', { state: 'done' }, 'done'],
    ['typescript', { state: 'done', problems: [wrong] }, 'types'], ['typescript', { state: 'done', problems: [{ ...wrong, error: false }] }, 'done'],
    ['web', { state: 'done', problems: [{ ...wrong, code: 'TS1005' }] }, 'syntax'], ['web', { state: 'done', problems: [wrong] }, 'types'],
    ['typescript', { why: 'compile', problems: [wrong] }, 'syntax'], ['typescript', { error: fault('TypeError', 'x'), problems: [wrong] }, 'failed'],
    ['python', { error: fault('SyntaxError', "expected ':'") }, 'syntax'], ['python', { error: fault('IndentationError', 'x') }, 'syntax'], ['python', { error: fault('NameError', 'SyntaxError') }, 'failed'],
    ['lua', { error: fault('Syntax', "'end' expected") }, 'syntax'], ['lua', { error: fault('Error', 'attempt to index a nil value') }, 'failed'],
    ['javascript', { error: fault('SyntaxError', 'Unexpected token'), unread: true }, 'syntax'],
    // What JSON.parse throws has the same name, and is a mistake of a program that ran.
    ['javascript', { error: fault('SyntaxError', 'Unexpected token') }, 'failed'],
    ['sql', { error: fault('Error', 'near "selec": syntax error') }, 'syntax'], ['sql', { error: fault('Error', 'incomplete input') }, 'syntax'], ['sql', { error: fault('Error', 'no such table: nao_existe') }, 'failed'],
    ['javascript', { why: 'link', error: fault('Import', './x.js') }, 'link'],
    ['lua', { state: 'limit', why: 'time' }, 'time'], ['lua', { state: 'limit', why: 'output' }, 'output'], ['lua', { state: 'stopped' }, 'stopped'],
    ...(['broken', 'network', 'altered', 'insecure'].map((why) => ['sql', { why }, 'unavailable'] as [Parameters<typeof endingOf>[0], Partial<Ended>, Ending])),
  ];
  for (const [language, o, as] of ways) assert.equal(endingOf(language, ended(o)), as, `${language} ${JSON.stringify(o)}`);
});
test('a failure opens the console, whatever was open; an end without rows does not leave an empty output', () => {
  for (const e of ['syntax', 'failed', 'link', 'time', 'output', 'unavailable'] as const) for (const now of ['output', 'console', 'problems', 'tests', 'input']) for (const empty of [true, false]) { assert.ok(isFailure(e)); assert.equal(panelAfter(e, now, empty), 'console'); }
  for (const e of ['done', 'types', 'stopped'] as const) { assert.ok(!isFailure(e)); assert.equal(panelAfter(e, 'output', true), 'console'); assert.equal(panelAfter(e, 'output', false), null); assert.equal(panelAfter(e, 'input', true), null); }
});
test('each ending has its words, and none but one says that all went well', () => {
  const words = JSON.parse(readFileSync(new URL('../../src/locales/pt-BR/code.json', import.meta.url), 'utf8')) as Record<string, string>;
  const all = ['done', 'types', 'syntax', 'failed', 'link', 'time', 'output', 'stopped', 'unavailable'];
  for (const e of all) assert.ok(words[`ending.${e}`], e);
  assert.equal(new Set(all.map((e) => words[`ending.${e}`])).size, all.length);
  assert.deepEqual(all.filter((e) => /conclu/i.test(words[`ending.${e}`]!)), ['done']);
});
test('a diagnosis is written as a compiler writes it', () => {
  assert.equal(diagnosis(wrong), "principal.ts:2:7 TS2322: Type 'string' is not assignable to type 'number'.");
  assert.equal(diagnosis({ ...wrong, path: null, line: null, column: null }), "TS2322: Type 'string' is not assignable to type 'number'.");
});
