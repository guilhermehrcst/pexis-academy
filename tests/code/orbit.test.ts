import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { BLINKS, BODY, FACES, FILES, gaze, LASTS, MOODS, next, svgOf, VISOR, warns, type Event, type Mood } from '../../src/lib/code/orbit.ts';

const ALL = Object.keys(MOODS) as Mood[];
const EVENTS: Event[] = ['greet', 'look', 'blink', 'load', 'run', 'pass', 'fail', 'stop', 'clear', 'settle', 'rest', 'wake'];
const after = (...events: Event[]): Mood => events.reduce<Mood>(next, 'idle');
test('each face answers something that happened, and the same thing always gives the same face', () => {
  assert.equal(after('load'), 'loading'); assert.equal(after('load', 'run'), 'running');
  assert.equal(after('load', 'run', 'pass'), 'success'); assert.equal(after('run', 'fail'), 'error'); assert.equal(after('load', 'fail'), 'error'); assert.equal(after('run', 'stop'), 'interrupted');
  assert.equal(after('greet'), 'welcome'); assert.equal(after('look'), 'curious'); assert.equal(after('blink'), 'blink'); assert.equal(after('rest'), 'sleep'); assert.equal(after('rest', 'wake'), 'idle');
});
test('joy is only the end of something that was running, and a failure is said whenever it comes', () => {
  for (const m of ALL) { assert.equal(next(m, 'pass') === 'success', ['loading', 'running', 'success'].includes(m), m); assert.equal(next(m, 'fail'), 'error', m); assert.equal(next(m, 'clear'), 'idle', m); }
  // Every order of six events: after a failure, nothing but a new run brings joy back.
  const walk = (mood: Mood, failed: boolean, deep: number): void => { assert.ok(!(failed && MOODS[mood] === 'success')); if (deep) for (const e of EVENTS) walk(next(mood, e), e === 'fail' || (failed && e !== 'load' && e !== 'run'), deep - 1); };
  walk('idle', false, 6);
});
test('nothing takes the face of what is running but its own end', () => {
  for (const e of ['greet', 'look', 'blink', 'rest', 'wake', 'settle'] as const) { assert.equal(after('run', e), 'running', e); assert.equal(after('load', e), 'loading', e); assert.equal(after('run', 'fail', e), e === 'settle' ? 'idle' : 'error', e); }
});
test('a passing face ends in rest, and only what is happening stays', () => {
  for (const m of ALL) assert.equal(next(m, 'settle'), m in LASTS ? 'idle' : m, m);
  assert.deepEqual(ALL.filter((m) => !(m in LASTS)), ['idle', 'loading', 'running', 'sleep']);
  assert.deepEqual([LASTS.welcome, LASTS.blink, LASTS.interrupted], [600, 140, 200]);
  for (const ms of Object.values(LASTS)) assert.ok(ms <= 6000);
  assert.ok(BLINKS.every((ms) => ms >= 3000), 'it does not fidget');
});
test('the drawing is the one that was approved', () => {
  assert.equal(BODY, 'M35 8H45V20H60V28H68V54H58V65H22V54H12V28H20V20H35Z');
  assert.deepEqual(Object.fromEntries(Object.entries(FACES).map(([k, v]) => [k, v.join('')])), {
    idle: 'M28 37H35V44H28ZM45 37H52V44H45Z', blink: 'M28 40H35V41H28ZM45 40H52V41H45Z', running: 'M26 38H36V42H26ZM44 38H54V42H44Z',
    success: 'M26 44V39H30V35H34V39H38V44H34V40H30V44ZM42 44V39H46V35H50V39H54V44H50V40H46V44Z', curious: 'M28 35H35V46H28ZM45 38H52V43H45Z', sleep: 'M26 41H36V43H26ZM44 41H54V43H44Z',
  });
  assert.deepEqual(ALL.filter((m) => MOODS[m] === 'success'), ['success']); assert.deepEqual(ALL.filter(warns), ['error']);
});
test('the eyes stay in the visor wherever they look', () => {
  const [vx, vy, vw, vh] = VISOR;
  const ends = (d: string) => { let [x, y] = [0, 0]; return [...d.matchAll(/([MHV])(\d+)(?: (\d+))?/g)].map(([, c, a, b]) => { if (c === 'V') y = Number(a); else { x = Number(a); if (c === 'M') y = Number(b); } return [x, y] as const; }); };
  for (const [name, face] of Object.entries(FACES)) for (const [x, y] of face.flatMap(ends)) assert.ok(x >= vx && x <= vx + vw && y >= vy && y <= vy + vh, `${name} ${x},${y}`);
  for (let a = 0; a < 360; a += 5) { const [dx, dy] = gaze(Math.cos((a * Math.PI) / 180) * 500, Math.sin((a * Math.PI) / 180) * 500); for (const [x, y] of FACES.curious.flatMap(ends)) assert.ok(x + dx >= vx && x + dx <= vx + vw && y + dy >= vy && y + dy <= vy + vh, `${a}`); }
  assert.deepEqual(gaze(0, 0).map(Math.abs), [0, 0]);
});
test('no movement of it goes on for ever, and none is there for who asked for less', () => {
  const css = readFileSync(new URL('../../src/styles/orbit.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /infinite/); assert.match(css, /prefers-reduced-motion: reduce\) \{ \.orbit :is\(\.orbit-all, \.orbit-eyes\) \{ animation: none; transition: none; \}/);
  for (const [name, ms] of [['orbit-nod', 600], ['orbit-hop', 650]]) assert.match(css, new RegExp(`${name} ${ms}ms`));
});
test('the library of files is what the drawing says: run scripts/orbit.mjs', () => {
  const at = new URL('../../src/assets/brand/orbit/', import.meta.url);
  assert.deepEqual(readdirSync(at).sort(), FILES.map((m) => `orbit-${m}.svg`).sort());
  for (const m of FILES) { const file = readFileSync(new URL(`orbit-${m}.svg`, at), 'utf8'); assert.equal(file, svgOf(m), m); assert.doesNotMatch(file, /<(image|text|script|style|filter)|href|gradient/i, m); }
});
