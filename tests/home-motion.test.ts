import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { from, gesture, LEGS, READINGS, SCENES, TOTAL } from '../src/lib/home/demo.ts';
import { BRIEF } from '../src/lib/home/hero.ts';
import { DISCIPLINES } from '../src/lib/home/disciplines.ts';
import { AREA_ORDER } from '../src/lib/taxonomy.ts';
import { DB_NAME } from '../src/lib/notes/db.ts';
import { QUESTIONS } from '../src/content/study/index.ts';

// What moves on the Home: the title, the demonstration of Notes+, the drawings, the row and the lines. It must be true to the product, keep
// nothing about who is watching, and stop for whoever asks it to.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the eight scenes of the brief, in order, inside the length of the film', () => {
  assert.deepEqual(SCENES.map((s) => s.id), ['planejamento', 'aulas', 'anotacoes', 'graficos', 'desafios', 'laboratorio', 'revisao', 'progresso']);
  assert.equal(SCENES[0]!.at, 0);
  for (const [i, s] of SCENES.entries()) assert.ok(s.until > s.at && s.until < (SCENES[i + 1]?.at ?? TOTAL), `${s.id} ends before the next begins`);
  assert.ok(SCENES[0]!.until <= BRIEF, 'the one that plays by itself is brief');
});

test('the graph shown is true: every reading is the curve whose vertex the hand holds', () => {
  const end = gesture().at(-1)!;
  // The last curve: vertex (1, -4), roots -1 and 3, the goal of the lesson's own experiment.
  assert.deepEqual([Math.round(end.x), Math.round(end.y)], [1, -4]);
  assert.match(JSON.stringify(READINGS.at(-1)), /duas raízes, −1 e 3/);
  for (const x of [-1, 3]) assert.equal((x - 1) ** 2 - 4, 0);
});

test('the triangle shown is true: each reading is its own sum, and the last is the mission done', () => {
  const root = (n: number) => (Number.isInteger(Math.sqrt(n)) ? `√${n} = ${Math.sqrt(n)}` : `√${n} ≈ ${Math.sqrt(n).toFixed(2).replace('.', ',')}`);
  for (const { a, b, says } of LEGS) assert.equal(says, `${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}. A hipotenusa mede ${root(a * a + b * b)}.`);
  assert.equal(Math.hypot(LEGS.at(-1)!.a, LEGS.at(-1)!.b), 5);
  assert.equal(LEGS[0]!.at, from('laboratorio'));
});

test('the questions in the demonstration are the ones of the product, with their right answers', () => {
  const demo = read('src/components/home/Demo.astro');
  for (const id of ['funcoes-5', 'fracoes-5']) {
    assert.ok(QUESTIONS.some((item) => item.id === id), id);
    assert.ok(demo.includes(`choice('${id}')`), `${id} is read from the data, not typed again`);
  }
});

test('each discipline has its own drawing, over within the time a drawing has', () => {
  assert.deepEqual(Object.keys(DISCIPLINES).sort(), [...AREA_ORDER].sort());
  const limit = 1200;
  for (const [id, strokes] of Object.entries(DISCIPLINES)) for (const s of strokes) {
    assert.match(s.d, /^M[-\d. A-Z]+$/, `${id} is path data`);
    assert.ok(s.at >= 0 && s.lasts > 0 && s.at + s.lasts <= limit, `${id} ends by ${limit} ms`);
    assert.equal(Boolean(s.how && s.how !== 'travel'), Boolean(s.from), `${id}: what grows, stands up or turns does it from a point`);
    // What goes along a line does it with that line, and rests where the line ends.
    if (s.how === 'travel') { const line = strokes[s.along!]!; assert.deepEqual([s.at, s.lasts], [line.at, line.lasts]); }
  }
  // Each answers when it is pointed at, with one part of itself.
  for (const [id, strokes] of Object.entries(DISCIPLINES)) {
    const again = strokes.filter((s) => s.again);
    assert.ok(again.length > 0 && again.length < strokes.length + (id === 'idiomas' ? 1 : 0), id);
  }
});

test('nothing of the Home\'s script is stored or sent; it stops out of sight and for reduced motion', () => {
  const files = readdirSync(new URL('../src/scripts/home/', import.meta.url)).map((f) => `src/scripts/home/${f}`);
  assert.deepEqual(files.map((f) => f.split('/').at(-1)).sort(), ['areas.ts', 'demo.ts', 'hero.ts', 'kept.ts', 'page.ts', 'seen.ts', 'video.ts'], 'every script of the Home is held to this');
  for (const file of files) {
    const code = read(file);
    // One of them knows of the library: it asks whether there is one, and what is kept goes through the scripts of the courses, which
    // it brings only when there is one or when the student presses.
    const kept = file.endsWith('/kept.ts');
    assert.doesNotMatch(kept ? code.replace('indexedDB.databases()', '') : code, /localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon|document\.cookie|from '.*store/, file);
    if (kept) {
      assert.deepEqual([...code.matchAll(/^import (?!type)[^;]*from '([^']+)'/gm)].map((m) => m[1]), ['./seen.ts'], 'nothing of the library comes with the page');
      assert.ok(code.includes(`const LIBRARY = '${DB_NAME}'`), 'the library it asks about is the one there is');
    }
    // Its own question, or the one of the script beside it, which also brings to its end what is moving when the answer changes. The pinned video moves nothing.
    if (file.endsWith('/video.ts')) assert.doesNotMatch(code, /\.animate\(|smooth|setTimeout/, file);
    else assert.match(code, /prefers-reduced-motion: reduce|import \{[^}]*\b(?:still|first)\b[^}]*\} from '\.\/seen\.ts'/, file);
    assert.doesNotMatch(code, /'wheel'|'touchmove'|(?:window|document\.\w+)\.scroll|(?<![.\w])scroll(?:To|By)\(/, `${file} never takes the scroll of the page`);
    assert.doesNotMatch(code, /setInterval|iterations: Infinity/, `${file} has no loop`);
  }
  // What plays by itself is brief (WCAG 2.2.2), waits to be seen, and so needs no button to be stopped.
  for (const file of ['src/scripts/home/hero.ts', 'src/scripts/home/demo.ts']) {
    assert.match(read(file), /IntersectionObserver/, file);
    assert.match(read(file), /document\.hidden/, file);
  }
  for (const file of ['src/pages/index.astro', 'src/components/home/Demo.astro', 'src/components/home/HeroTitle.astro']) assert.doesNotMatch(read(file), /data-(?:hero|demo)-play|[Pp]ausar/, file);
  const css = read('src/styles/home.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(/i, 'every colour is a token');
  for (const block of css.matchAll(/animation-timeline: view\(\);/g)) assert.ok(css.lastIndexOf('prefers-reduced-motion: no-preference', block.index) > 0);
});
