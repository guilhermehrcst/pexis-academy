import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { LESSON_STATUS, PCODE_STATUS } from '../src/content/editorial.ts';
import { editorialProblems, together, type Editorial } from '../src/lib/editorial/status.ts';
import { wordsOf } from '../src/lib/editorial/words.ts';
import { TOPIC_IDS } from '../src/lib/study/types.ts';

const root = new URL('..', import.meta.url).pathname;
const plain: Editorial = { state: 'unreviewed', updated: '2026-12-29', files: ['a'], assisted: true, tested: true, sources: [] };
const by = { name: 'Nome', role: 'professor de Matemática', on: '2027-01-02' };

test('a review without who, what they teach and when is refused, and so is a text that changed after it', () => {
  assert.deepEqual(editorialProblems('x', plain), []);
  assert.deepEqual(editorialProblems('x', { ...plain, state: 'reviewed', by }), []);
  for (const bad of [{ ...by, name: ' ' }, { ...by, role: '' }, { ...by, on: 'ontem' }, { ...by, on: '2026-02-31' }, { ...by, on: '2026-12-28' }, undefined]) assert.equal(editorialProblems('x', { ...plain, state: 'reviewed', by: bad } as Editorial).length, 1, JSON.stringify(bad));
  assert.equal(editorialProblems('x', { ...plain, updated: '29/12/2026' }).length, 1);
  assert.equal(editorialProblems('x', { ...plain, sources: [{ title: 'a', url: 'http://a' }] }).length, 1);
});
test('several contents shown as one are as reviewed as the least of them', () => {
  const reviewed: Editorial = { ...plain, state: 'reviewed', by, updated: '2027-01-01' };
  assert.equal(together([reviewed, plain]).state, 'unreviewed'); assert.equal(together([reviewed, plain]).updated, '2027-01-01');
  assert.equal(together([plain, { ...plain, state: 'preparing' }]).state, 'preparing'); assert.equal(together([reviewed]).state, 'reviewed');
  assert.throws(() => together([]));
});
test('nothing says it was reviewed by a person while nobody did it; who reads is told how it was made', () => {
  for (const [name, e] of [...Object.entries(LESSON_STATUS), ['pcode', PCODE_STATUS] as const]) {
    const { line, more } = wordsOf(e);
    if (e.state !== 'reviewed') assert.doesNotMatch(line, /revisado por/i, name);
    assert.match(more.join(' '), /apoio de IA/); assert.match(more.join(' '), /não cita fontes/); assert.match(more.join(' '), /de 202\d\./);
  }
  assert.deepEqual(Object.keys(LESSON_STATUS).sort(), [...TOPIC_IDS].sort());
});
test('the day a record gives is the day its files last changed', () => {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  let cut = new Set<string>();
  try { const at = `${git('rev-parse', '--absolute-git-dir')}/shallow`; if (existsSync(at)) cut = new Set(readFileSync(at, 'utf8').split('\n')); } catch { return; /* no history here */ }
  for (const e of [...Object.values(LESSON_STATUS), PCODE_STATUS]) for (const f of e.files) assert.ok(existsSync(`${root}${f}`), f);
  for (const e of [...Object.values(LESSON_STATUS), PCODE_STATUS]) {
    const last = e.files.map((f) => git('log', '-1', '--format=%H %as', '--', f).split(' '));
    // A copy without the whole history gives every older file the day of its first commit.
    if (last.some(([id]) => !id || cut.has(id!))) continue;
    assert.equal(e.updated, last.map(([, day]) => day!).sort().at(-1), e.files.join(', '));
  }
});
