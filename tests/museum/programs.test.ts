import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { codeOf, PROGRAMS, RESULT } from '../../src/lib/museum/programs.ts';
test('the program Node can run writes what the page says', () => {
  assert.equal(execFileSync(process.execPath, ['-e', codeOf(PROGRAMS.find((p) => p.id === 'javascript')!)], { encoding: 'utf8' }).trim(), RESULT);
});
test('every program has the four steps, once each and in the same order', () => {
  for (const p of PROGRAMS) assert.deepEqual(p.lines.flatMap(([step]) => step ?? []), ['start', 'repeat', 'add', 'show'], p.id);
});
