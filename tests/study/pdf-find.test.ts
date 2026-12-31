import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findWords, readPage } from '../../src/lib/notes/pdf-find.ts';

const pieces = [{ str: 'A Revolução' }, { str: ' ' }, { str: 'Francesa', hasEOL: true }, { str: 'começou em 1789.' }];

test('words are found without regard to accents and capitals, across pieces and lines, and say which letters they are', () => {
  const pages = [readPage([{ str: 'Prefácio' }]), readPage(pieces)];
  assert.deepEqual(findWords(pages, 'REVOLUCAO'), [{ page: 1, from: [0, 2], to: [0, 11] }]);
  assert.deepEqual(findWords(pages, 'revolução  francesa começou'), [{ page: 1, from: [0, 2], to: [3, 7] }]);
  assert.equal(findWords(pages, 'e').length, 5);
});
test('nothing asked, nothing found; the places are limited', () => {
  assert.deepEqual(findWords([readPage(pieces)], '  '), []);
  assert.deepEqual(findWords([readPage(pieces)], 'xyz'), []);
  assert.deepEqual(findWords([readPage([])], 'a'), []);
  assert.equal(findWords([readPage([{ str: 'a'.repeat(50) }])], 'a', 10).length, 10);
});
test('letters outside the basic plane and accents written apart keep their places', () => {
  const page = readPage([{ str: '𝑥 e\u0301 igual' }]);
  assert.deepEqual(findWords([page], 'igual')[0]!.from, [0, 6]);
});
