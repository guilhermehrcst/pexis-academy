import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, LIMITS, median, within, WORDS } from './criteria.mjs';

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
