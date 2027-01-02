import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { BLINKS, BODY, EYES, LASTS, LIGHT, MOODS, next, svgOf, VISOR, type Event, type Mood } from '../../src/lib/code/orbit.ts';

const after = (...events: Event[]): Mood => events.reduce<Mood>(next, 'idle');
test('each face answers something that happened, and the same thing always gives the same face', () => {
  assert.equal(after('load'), 'loading'); assert.equal(after('load', 'run'), 'running');
  assert.equal(after('load', 'run', 'pass'), 'success'); assert.equal(after('run', 'fail'), 'error'); assert.equal(after('run', 'stop'), 'interrupted');
  assert.equal(after('greet'), 'welcome'); assert.equal(after('blink'), 'blink'); assert.equal(after('rest'), 'sleep'); assert.equal(after('rest', 'wake'), 'idle');
});
test('nothing is celebrated or doubted that did not run; nothing interrupts what is running', () => {
  for (const e of ['pass', 'fail', 'stop'] as const) { assert.equal(after(e), 'idle', e); assert.equal(after('rest', e), 'sleep', e); assert.equal(after('run', 'pass', e), 'success', e); }
  for (const e of ['greet', 'blink', 'rest', 'wake', 'settle'] as const) { assert.equal(after('run', e), 'running', e); assert.equal(after('load', e), 'loading', e); }
});
test('a passing face ends in rest, and only what is happening stays', () => {
  for (const m of MOODS) assert.equal(next(m, 'settle'), m in LASTS ? 'idle' : m, m);
  assert.deepEqual(MOODS.filter((m) => !(m in LASTS)), ['idle', 'loading', 'running', 'sleep']);
  for (const ms of Object.values(LASTS)) assert.ok(ms <= 6000);
  assert.ok(BLINKS.every((ms) => ms >= 3000), 'it does not fidget');
});
test('the drawing is the one of the owner; every eye is in the visor, in whole squares', () => {
  assert.equal(BODY, 'M35 8H45V20H60V28H68V54H58V65H22V54H12V28H20V20H35Z'); assert.deepEqual(VISOR, [22, 31, 36, 20]);
  assert.deepEqual(EYES.idle, { left: [[28, 37, 7, 7]], right: [[45, 37, 7, 7]] });
  const [vx, vy, vw, vh] = VISOR;
  for (const m of MOODS) for (const [x, y, w, h] of [...EYES[m].left, ...EYES[m].right]) assert.ok([x, y, w, h].every(Number.isInteger) && x > vx && y > vy && x + w < vx + vw && y + h < vy + vh, `${m} ${[x, y, w, h].join()}`);
  assert.equal(new Set(MOODS.filter((m) => m !== 'success').map((m) => JSON.stringify(EYES[m]))).size, MOODS.length - 1, 'each state is told by its shape, and not only by its colour');
  assert.deepEqual(MOODS.filter((m) => LIGHT[m] === 'warn'), ['error']);
});
test('the library of files is what the drawing says: run scripts/orbit.mjs', () => {
  const at = new URL('../../src/assets/brand/orbit/', import.meta.url);
  assert.deepEqual(readdirSync(at).sort(), MOODS.map((m) => `orbit-${m}.svg`).sort());
  for (const m of MOODS) { const file = readFileSync(new URL(`orbit-${m}.svg`, at), 'utf8'); assert.equal(file, svgOf(m), m); assert.doesNotMatch(file, /<(image|text|script|style|filter)|href|gradient/i, m); }
});
