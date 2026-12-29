import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HINTS } from '../../src/content/study/hints.ts';
import { QUESTIONS } from '../../src/content/study/index.ts';
import { TOPIC_IDS } from '../../src/lib/study/types.ts';
import { MATH_MODULES } from '../../src/lib/notes/course.ts';
import { find, fold } from '../../src/lib/notes/find.ts';

test('every question has two hints, and no hint is left over', () => {
  assert.deepEqual(Object.keys(HINTS).sort(), QUESTIONS.map((q) => q.id).sort());
  for (const [id, hints] of Object.entries(HINTS)) { assert.equal(hints.length, 2, id); for (const h of hints) assert.ok(h.length > 15 && h.length < 160, `${id}: ${h}`); }
});

test('no hint states the answer', () => {
  const leaks: string[] = [];
  for (const q of QUESTIONS) for (const h of HINTS[q.id]!) {
    const text = fold(h);
    if (q.kind === 'boolean') { if (/\b(verdadeir[oa]|fals[oa])\b/.test(text)) leaks.push(`${q.id}: ${h}`); continue; }
    const answer = q.kind === 'number' ? String(q.answer).replace('.', ',') : fold(q.options[q.answer]!);
    // A number the question itself already shows gives nothing away.
    const shown = q.kind === 'number' && new RegExp(`(?<![\\d,])${answer}(?![\\d,])`).test(q.prompt);
    if (!shown && new RegExp(`(?<![\\d,\\p{L}])${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d\\p{L}]|,\\d)`, 'u').test(text)) leaks.push(`${q.id} (${answer}): ${h}`);
  }
  assert.deepEqual(leaks, []);
});

test('the course holds each lesson once', () => assert.deepEqual(MATH_MODULES.flatMap((m) => m.topics).sort(), [...TOPIC_IDS].sort()));

test('the search ignores accents and case, wants every word, and ranks titles first', () => {
  const e = (title: string, more = '') => ({ title, kind: 'Aula', href: '/', more });
  const all = [e('Porcentagem', 'fracoes'), e('Frações e números decimais'), e('Funções do 1º e do 2º grau')];
  assert.equal(find(all, 'FRACOES')[0]?.title, 'Frações e números decimais');
  assert.equal(find(all, 'fracoes').length, 2);
  assert.equal(find(all, 'funcoes grau').length, 1);
  assert.equal(find(all, 'xyz').length, 0);
  assert.equal(find(all, '   ').length, 0);
});
