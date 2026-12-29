import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCorrect } from '../../src/lib/study/grading.ts';
import { TOPIC_IDS, type Question } from '../../src/lib/study/types.ts';
import { publishedResources } from '../../src/lib/learning-resources.ts';
import { contentProblems, LESSONS, QUESTIONS, questionsOf } from '../../src/content/study/index.ts';
import { bank } from '../../src/content/study/define.ts';

// answer-key.json was produced by solving every question without sight of the content's own answers
// (an AI solver, not a teacher). It guards the key against a slip; it is not a pedagogical review.
const key = JSON.parse(readFileSync(new URL('answer-key.json', import.meta.url), 'utf8')) as Record<string, number | boolean>;

test('every question agrees with the independent key, and the key has no stale entry', () => {
  assert.deepEqual(Object.keys(key).sort(), QUESTIONS.map((q) => q.id).sort());
  for (const q of QUESTIONS) assert.equal(isCorrect(q, key[q.id]!), true, `${q.id}: content says ${String(q.answer)}, key says ${String(key[q.id])}`);
});

test('the pilot has its nine lessons, each with eight questions and published materials only', () => {
  assert.deepEqual(LESSONS.map((l) => l.id), [...TOPIC_IDS]);
  const published = new Set(publishedResources.map((r) => r.id));
  for (const lesson of LESSONS) {
    assert.ok(questionsOf(lesson.id).length >= 8, lesson.id);
    for (const id of lesson.materials) assert.ok(published.has(id), `${lesson.id}: ${id}`);
  }
});

test('the content checks refuse broken records', () => {
  const [lesson] = LESSONS;
  const b = bank('aritmetica');
  const problems = (questions: Question[]) => contentProblems([{ lesson: lesson!, questions }]);
  assert.equal(problems([b.choice(1, 'p', ['a', 'a'], 0, 'e')]).length, 1);
  assert.equal(problems([b.choice(1, 'p', ['a', 'b'], 2, 'e')]).length, 1);
  assert.equal(problems([b.number(1, 'p', Number.NaN, 'e')]).length, 1);
  assert.equal(problems([b.boolean(1, ' ', true, 'e')]).length, 1);
  const q = b.boolean(1, 'p', true, 'e');
  assert.equal(problems([q, q]).length, 1);
  assert.equal(problems([bank('fracoes').boolean(1, 'p', true, 'e')]).length, 1);
});
