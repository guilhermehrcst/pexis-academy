import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flaws, grade, LIMITS, median, within, WORDS } from './criteria.mjs';
import { gates, scenarios } from './quality.mjs';

const c = (critical, ok) => ({ id: 'x', critical, ok });
test('nothing critical that failed, or is not known, is ever approved', () => {
  assert.equal(grade([c(true, true), c(false, true)]), WORDS.approved);
  assert.equal(grade([c(true, true), c(false, false)]), WORDS.reserved);
  assert.equal(grade([c(true, true), c(false, null)]), WORDS.reserved);
  assert.equal(grade([c(true, null), c(false, true)]), WORDS.unknown);
  assert.equal(grade([c(true, null), c(true, false)]), WORDS.refused);
  // Neither an empty list, nor one with nothing critical, nor an answer that is not one.
  for (const list of [[], [c(false, true)], [c(true, undefined)], [c(true, 'true')]]) assert.equal(grade(list), WORDS.unknown);
});
test('what was not measured is not within a limit', () => {
  assert.equal(within(LIMITS.lcp, LIMITS.lcp), true);
  assert.equal(within(LIMITS.lcp + 1, LIMITS.lcp), false);
  for (const v of [null, undefined, NaN, Infinity, '1']) assert.equal(within(v, 10), null);
});
test('the median leaves out what is not a number', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, null, 2]), 3);
  assert.equal(median([null, NaN]), null);
});
test('the gates read only what the checks wrote: with nothing there, nothing is approved', () => {
  const none = gates('/nowhere-at-all');
  assert.deepEqual(none.map((g) => g.name), ['Engineering', 'Design', 'Performance', 'Accessibility', 'Security', 'Education']);
  assert.ok(none.every((g) => g.word === WORDS.unknown), none.map((g) => g.word).join());
});
test('a run of scenarios that did not reach its end is not known; one that failed is not right', () => {
  assert.equal(scenarios('ok  a\nok  b\n'), null);
  assert.deepEqual(scenarios('ok  a\n\n1 scenarios passed, 0 failed, 0 browser problems\nok  b\nFAIL c\n\n1 scenarios passed, 1 failed, 2 browser problems\n'), { passed: 2, failed: 1, problems: 2, names: ['a', 'b'] });
});
test('a flaw in a package that was not read counts as one that reaches the student', () => {
  assert.equal(flaws(null), null);
  assert.equal(flaws({}), null);
  const audit = { vulnerabilities: { domutils: { severity: 'high' }, sucrase: { severity: 'critical' }, other: { severity: 'low' } } };
  assert.deepEqual(flaws(audit), { reach: ['sucrase', 'other'], grave: ['sucrase'], build: ['domutils'] });
});
