import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayNumber, weekStart } from '../../src/lib/study/calendar.ts';
import { isCorrect, parseNumber } from '../../src/lib/study/grading.ts';
import { dueQuestions, incorrectQuestions, questionStates, topicStates } from '../../src/lib/study/review.ts';
import { blocksFor, generatePlan, moveTask, studyQueue } from '../../src/lib/study/planner.ts';
import { finishExam, isExpired, pickQuestions, scoreByTopic, startExam } from '../../src/lib/study/exam.ts';
import { elapsedMs, endFocus, GAP_MS, includeGap, pauseFocus, resumeFocus, startFocus, touchFocus } from '../../src/lib/study/focus.ts';
import { continueLesson, history, topicProgress, weekSummary } from '../../src/lib/study/stats.ts';
import { emptyData, TOPIC_IDS, type Attempt, type Profile } from '../../src/lib/study/types.ts';
import { QUESTIONS, questionsOf } from '../../src/content/study/index.ts';

/** Local noon of a day in January 2027; the 4th is a Monday. */
const day = (n: number, hour = 12): number => new Date(2027, 0, n, hour).getTime();
const attempt = (q: string, at: number, correct: boolean): Attempt => ({ q, at, correct, source: 'practice' });
const profile = (over: Partial<Profile> = {}): Profile =>
  ({ objective: 'enem', level: 'intermediario', minutes: [60, 0, 45, 5, 30, 0, 0], topics: ['fracoes', 'porcentagem'], createdAt: day(4), ...over });

test('a number is read as written in Portuguese, and anything else is not a number', () => {
  const good: [string, number][] = [['0,5', 0.5], ['.5'.replace('.', '0.'), 0.5], ['1.250', 1250], ['1.250,5', 1250.5], ['-3', -3], ['−3', -3], ['3/4', 0.75], ['40%', 40], [' 1 000 ', 1000], ['0.125', 0.125]];
  for (const [text, value] of good) assert.equal(parseNumber(text), value, text);
  // In English the point and the comma change places; what could be read both ways is asked again, never marked wrong.
  for (const [text, value] of [['0.5', 0.5], ['0,5', 0.5], ['12.5', 12.5], ['1250', 1250], ['1.250', null], ['1,250', null], ['1,250.5', 1250.5], ['-3', -3], ['3/4', 0.75]] as const) assert.equal(parseNumber(text, '.'), value, text);
  for (const text of ['', '   ', 'abc', '1/0', '1,2,3', '1..2', '2x', 'Infinity', 'NaN', '1e3', '12.34,5', '--1']) assert.equal(parseNumber(text), null, text);
});

test('grading: blank and wrong types are never right; tolerance is the question\'s own', () => {
  for (const q of QUESTIONS) assert.equal(isCorrect(q, null), false, q.id);
  const fraction = QUESTIONS.find((q) => q.id === 'fracoes-4')!;
  assert.equal(isCorrect(fraction, 0.583), true);
  assert.equal(isCorrect(fraction, 0.59), false);
  const bool = QUESTIONS.find((q) => q.kind === 'boolean')!;
  assert.equal(isCorrect(bool, bool.kind === 'boolean' ? Number(bool.answer) : 0), false, 'a number is not a boolean');
});

test('review: 1 day after a miss, then 3, 7, 14, 30 per correct day; repeats on one day count once', () => {
  const due = (list: Attempt[]) => questionStates(list).get('q')!.due;
  assert.equal(due([attempt('q', day(4), false)]), dayNumber(day(5)));
  assert.equal(due([attempt('q', day(4), true)]), dayNumber(day(7)));
  assert.equal(due([attempt('q', day(4, 9), true), attempt('q', day(4, 10), true), attempt('q', day(4, 11), true)]), dayNumber(day(7)));
  assert.equal(due([attempt('q', day(4), true), attempt('q', day(7), true)]), dayNumber(day(14)));
  const many = [4, 5, 6, 7, 8, 9].map((d) => attempt('q', day(d), true));
  assert.equal(due(many), dayNumber(day(9)) + 30);
  // Out of order gives the same state; a miss resets.
  assert.equal(due([...many].reverse()), due(many));
  assert.equal(due([...many, attempt('q', day(10), false)]), dayNumber(day(11)));
});

test('review: what is due and what is wrong', () => {
  const list = [attempt('fracoes-1', day(4), false), attempt('fracoes-2', day(4), true), attempt('fracoes-1', day(5), false)];
  assert.deepEqual(dueQuestions(list, day(5)).map((s) => s.q), []);
  assert.deepEqual(dueQuestions(list, day(7)).map((s) => s.q), ['fracoes-1', 'fracoes-2']);
  assert.deepEqual(incorrectQuestions(list).map((s) => s.q), ['fracoes-1']);
  const [state] = topicStates(list, QUESTIONS, day(6));
  assert.deepEqual([state!.topic, state!.answered, state!.accuracy, state!.daysSince], ['fracoes', 2, 0.5, 1]);
  assert.deepEqual(topicStates([attempt('gone-1', day(4), false)], QUESTIONS, day(6)), [], 'an unknown question invents no topic');
});

test('planner: blocks never exceed the minutes of the day', () => {
  assert.deepEqual(blocksFor(0, 'iniciante'), []);
  assert.deepEqual(blocksFor(9, 'iniciante'), []);
  assert.deepEqual(blocksFor(60, 'intermediario'), [30, 30]);
  assert.deepEqual(blocksFor(45, 'intermediario'), [30, 15]);
  assert.deepEqual(blocksFor(65, 'iniciante'), [25, 25, 15]);
  for (let m = 0; m <= 600; m++) assert.ok(blocksFor(m, 'avancado').reduce((a, b) => a + b, 0) <= m, String(m));
});

test('planner: deterministic, plans from today, keeps what was done and never repeats an id', () => {
  const data = emptyData();
  assert.deepEqual(generatePlan(data, QUESTIONS, day(4)).tasks, [], 'no profile, no plan');
  data.profile = profile();
  const plan = generatePlan(data, QUESTIONS, day(4));
  assert.deepEqual(plan, generatePlan(data, QUESTIONS, day(4)));
  assert.equal(plan.weekStart, weekStart(day(4)));
  assert.deepEqual(plan.tasks.map((t) => [t.day, t.minutes]), [[0, 30], [0, 30], [2, 30], [2, 15], [4, 30]]);
  assert.deepEqual(plan.tasks.slice(0, 2).map((t) => [t.topic, t.kind]), [['fracoes', 'lesson'], ['fracoes', 'practice']]);
  data.plan = { ...plan, tasks: plan.tasks.map((t, i) => (i === 0 ? { ...t, doneAt: day(4) } : t)) };
  const again = generatePlan(data, QUESTIONS, day(6));
  assert.equal(again.tasks.filter((t) => t.doneAt !== null).length, 1);
  assert.ok(again.tasks.filter((t) => t.doneAt === null).every((t) => t.day >= 2), 'nothing is planned in the past');
  assert.equal(new Set(again.tasks.map((t) => t.id)).size, again.tasks.length);
  const same = generatePlan({ ...data, plan: again }, QUESTIONS, day(6));
  assert.deepEqual(same, again, 'regenerating twice changes nothing');
  assert.equal(generatePlan(data, QUESTIONS, day(11)).tasks.filter((t) => t.doneAt !== null).length, 0, 'a new week starts clean');
});

test('planner: review and weak topics come first; a topic nobody chose is never planned', () => {
  const data = emptyData();
  data.profile = profile();
  data.attempts = [attempt('porcentagem-1', day(4), false), attempt('geometria-1', day(4), false)];
  const queue = studyQueue(data, QUESTIONS, day(6));
  assert.deepEqual(queue.slice(0, 2).map((i) => [i.topic, i.reason]), [['porcentagem', 'review-due'], ['porcentagem', 'low-accuracy']]);
  assert.ok(queue.every((i) => i.topic !== 'geometria'));
});

test('planner: moving a task keeps every task; an impossible move changes nothing', () => {
  const data = emptyData();
  data.profile = profile();
  const plan = generatePlan(data, QUESTIONS, day(4));
  const [first, second] = plan.tasks;
  assert.equal(moveTask(plan, first!.id, { day: 6 }).tasks.at(-1)!.id, first!.id);
  assert.equal(moveTask(plan, first!.id, { by: 1 }).tasks[0]!.id, second!.id);
  for (const to of [{ day: 7 }, { day: -1 }, { day: 1.5 }, { by: -1 as const }]) assert.equal(moveTask(plan, first!.id, to), plan);
  assert.equal(moveTask(plan, 'missing', { day: 1 }), plan);
});

test('exam: no repeated question, topics in turns, same seed same exam, never more than the bank', () => {
  const picked = pickQuestions(QUESTIONS, ['fracoes', 'geometria'], 10, 7);
  assert.equal(new Set(picked.map((q) => q.id)).size, 10);
  assert.equal(picked.filter((q) => q.topic === 'fracoes').length, 5);
  assert.deepEqual(pickQuestions(QUESTIONS, ['fracoes', 'geometria'], 10, 7), picked);
  assert.equal(pickQuestions(QUESTIONS, ['fracoes'], 50, 1).length, questionsOf('fracoes').length);
  assert.deepEqual(pickQuestions(QUESTIONS, [], 5, 1), []);
});

test('exam: blanks are wrong in the score and absent from history; the deadline is binding', () => {
  const questions = pickQuestions(QUESTIONS, ['fracoes'], 3, 1);
  const exam = startExam(questions, 10, day(4));
  const first = questions[0]!;
  exam.items[0]!.answer = first.answer;
  assert.equal(isExpired(exam, day(4) + 599_999), false);
  assert.equal(isExpired(exam, day(4) + 600_000), true);
  const late = finishExam(exam, QUESTIONS, day(5));
  assert.deepEqual([late.result.timedOut, late.result.finishedAt], [true, exam.deadline]);
  assert.equal(late.attempts.length, 1);
  assert.deepEqual(scoreByTopic(late.result, QUESTIONS), [{ topic: 'fracoes', correct: 1, total: 3 }]);
  assert.equal(finishExam(startExam(questions, null, day(4)), QUESTIONS, day(9)).result.timedOut, false);
});

test('focus: time comes from timestamps, stops at the target, and a silent tab is not counted', () => {
  let s = startFocus(25, 'fracoes', 0);
  assert.equal(elapsedMs(s, 120_000), 120_000);
  assert.equal(elapsedMs(s, 10 * 3_600_000), 25 * 60_000);
  s = pauseFocus(s, 120_000);
  assert.equal(elapsedMs(s, 999_999), 120_000);
  assert.equal(pauseFocus(s, 500_000), s);
  s = resumeFocus(s, 200_000);
  const gap = touchFocus(s, 200_000 + GAP_MS + 1);
  assert.equal(gap.gapMs, GAP_MS + 1);
  assert.equal(gap.state.runningSince, null);
  assert.equal(elapsedMs(gap.state, 9_999_999), 120_000, 'the gap is out until the student says so');
  assert.equal(elapsedMs(includeGap(gap.state, gap.gapMs), 0), 120_000 + GAP_MS + 1);
  assert.equal(elapsedMs(s, 100), 120_000, 'a clock set back never subtracts');
  assert.equal(endFocus(startFocus(25, null, 0), 59_000), null);
  assert.equal(endFocus(startFocus(25, null, 0), 61_000)!.ms, 61_000);
});

test('indicators come only from records', () => {
  const data = emptyData();
  assert.deepEqual(weekSummary(data, day(4)), { studied: 0, goal: 0, done: 0, planned: 0 });
  assert.deepEqual(history(data, QUESTIONS), []);
  assert.equal(continueLesson(data, TOPIC_IDS), 'aritmetica');
  data.lessons = { fracoes: { openedAt: day(4), completedAt: null }, aritmetica: { openedAt: day(3), completedAt: day(3) } };
  assert.equal(continueLesson(data, TOPIC_IDS), 'fracoes');
  data.sessions = [{ id: 'f1', startedAt: day(5), endedAt: day(5) + 1_500_000, ms: 1_500_000, topic: 'fracoes' }, { id: 'f0', startedAt: day(1), endedAt: day(1), ms: 600_000, topic: null }];
  data.attempts = [attempt('fracoes-1', day(5), false), attempt('fracoes-1', day(5), true)];
  assert.equal(weekSummary(data, day(6)).studied, 25, 'last week does not count');
  const [p] = topicProgress(data, QUESTIONS, ['fracoes']);
  assert.deepEqual([p!.answered, p!.correct, p!.total, p!.minutes], [1, 1, 8, 25]);
  const times = history(data, QUESTIONS).map((h) => h.at);
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});
