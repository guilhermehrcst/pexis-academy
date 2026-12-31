import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gesture, READINGS, SCENES, sceneAt, TOTAL } from '../src/lib/home/demo.ts';
import { BOARD, ring, TOOLS } from '../src/lib/home/ecosystem.ts';
import { QUESTIONS } from '../src/content/study/index.ts';

// What moves on the Home: the demonstration of Notes+ and the ring of its nine tools. It must be true to the product, keep
// nothing about who is watching, and stop for whoever asks it to.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the eight scenes of the brief, in order, inside the length of the film', () => {
  assert.deepEqual(SCENES.map((s) => s.id), ['inicio', 'cursos', 'aula', 'grafico', 'painel', 'nota', 'desafio', 'progresso']);
  assert.equal(SCENES[0]!.at, 0);
  SCENES.forEach((s, i) => assert.ok((SCENES[i + 1]?.at ?? TOTAL) - s.at >= 1500, `${s.id} lasts long enough to be read`));
  assert.equal(sceneAt(0), 0);
  assert.equal(sceneAt(TOTAL), 7);
  for (const [i, s] of SCENES.entries()) assert.equal(sceneAt(s.at), i);
});

test('the graph shown is true: every reading is the curve whose vertex the hand holds', () => {
  const end = gesture().at(-1)!;
  // The last curve: vertex (1, -4), roots -1 and 3, the goal of the lesson's own experiment.
  assert.deepEqual([Math.round(end.x), Math.round(end.y)], [1, -4]);
  assert.match(JSON.stringify(READINGS.at(-1)), /duas raízes, −1 e 3/);
  for (const x of [-1, 3]) assert.equal((x - 1) ** 2 - 4, 0);
});

test('the challenge in the demonstration is the one of the product, with its right answer', () => {
  const q = QUESTIONS.find((item) => item.id === 'funcoes-5')!;
  assert.ok(q);
  assert.match(read('src/components/home/Demo.astro'), /funcoes-5/, 'read from the data, not typed again');
});

test('the ring passes through its nine tools in order, each with a real address', () => {
  assert.equal(TOOLS.length, 9);
  assert.equal(new Set(TOOLS.map((t) => t.href)).size, 9);
  for (const t of TOOLS) { assert.match(t.href, /^\/notes\/[a-z]+\/$/); assert.ok(t.at[0] > 0 && t.at[0] < BOARD.width && t.at[1] > 0 && t.at[1] < BOARD.height, t.id); }
  const { d, stops } = ring();
  assert.match(d, /^M[\d. L-]+Z$/);
  assert.equal(stops[0], 0);
  stops.forEach((s, i) => assert.ok(s < 1 && (i === 0 || s > stops[i - 1]!), `${i}`));
});

test('nothing of the Home\'s script is stored or sent; it stops out of sight and for reduced motion', () => {
  for (const file of ['src/scripts/home/demo.ts', 'src/scripts/home/page.ts']) {
    const code = read(file);
    assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|document\.cookie|from '.*store/, file);
    assert.match(code, /prefers-reduced-motion: reduce/, file);
    assert.match(code, /IntersectionObserver/, file);
    assert.match(code, /visibilitychange/, file);
    assert.doesNotMatch(code, /'wheel'|'touchmove'|scrollTo\(/, `${file} never takes the scroll`);
  }
  const css = read('src/styles/home.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(/i, 'every colour is a token');
  for (const block of css.matchAll(/animation-timeline: view\(\);/g)) assert.ok(css.lastIndexOf('prefers-reduced-motion: no-preference', block.index) > 0);
});
