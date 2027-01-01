// The first notebook is only read now, to be brought over: a record is taken whole or not at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTE_LIMITS, readNote } from '../../src/lib/notes/notes.ts';

test('readNote refuses what it does not know', () => {
  const base = { version: 1, id: 'a', title: 'T', lesson: null, createdAt: 1000, updatedAt: 1, blocks: [{ id: 'b', t: 'p', text: 'x' }] };
  assert.deepEqual(readNote(JSON.stringify(base)), base);
  for (const bad of ['{', 'null', '[]', '3', JSON.stringify({ ...base, id: '../x' }), JSON.stringify({ ...base, version: 2 }), JSON.stringify({ ...base, lesson: 'x' }), JSON.stringify({ ...base, updatedAt: 1e99 }), JSON.stringify({ ...base, blocks: [] }),
    JSON.stringify({ ...base, blocks: [{ id: 'b', t: 'script', text: '' }] }), JSON.stringify({ ...base, blocks: [base.blocks[0], base.blocks[0]] }), JSON.stringify({ ...base, title: 'x'.repeat(NOTE_LIMITS.title + 1) }),
    JSON.stringify({ ...base, blocks: [{ id: 'b', t: 'p', text: 'x'.repeat(NOTE_LIMITS.text + 1) }] })]) assert.equal(readNote(bad), null, bad.slice(0, 60));
});
