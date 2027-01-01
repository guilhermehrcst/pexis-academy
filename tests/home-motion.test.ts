import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { from, gesture, LEGS, READINGS, SCENES, TOTAL } from '../src/lib/home/demo.ts';
import { BRIEF } from '../src/lib/home/hero.ts';
import { DISCIPLINES } from '../src/lib/home/disciplines.ts';
import { beads, columnAt, CROSSES, FLOWS, FORMS, LINE, lines, linesFor, MOMENTS, neurons, reach, rowAt, shapeFor, signals, STILL, strands } from '../src/lib/home/neural.ts';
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

test('the network of the end: its five moments come in order and are over in five seconds', () => {
  const at = Object.values(MOMENTS);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.ok(MOMENTS.ends <= 5, 'what plays by itself for longer needs a button (WCAG 2.2.2)');
  for (const width of [320, 820, 1440, 3840]) {
    const shape = shapeFor(width), gaps = shape.layers - 1;
    assert.ok(shape.layers >= 7 && shape.layers <= 12 && shape.rows % FLOWS === 0, `${width}`);
    assert.ok((gaps - 1) * FORMS.column + FORMS.line + 0.39 < MOMENTS.gathers, 'it is formed before the six come together');
    const all = signals(shape, 300);
    for (let k = 0; k < all.length; k += LINE) assert.ok(all[k + 6]! >= MOMENTS.wakes && all[k + 6]! + (1.85 * CROSSES) / gaps < MOMENTS.ends + 0.15, 'a signal comes after it woke and is gone at the end');
  }
});

test('the network is whole at any number of lines, inside its frame, and the same every time', () => {
  for (const width of [390, 1024, 1440]) {
    const shape = shapeFor(width), many = lines(shape, 3000), few = lines(shape, 600);
    assert.deepEqual(few, many.slice(0, 600 * LINE), 'fewer lines are the beginning of the same list');
    assert.equal(new Set(Array.from({ length: 600 }, (_, k) => `${few[k * LINE]} ${few[k * LINE + 3]}`)).size, (shape.layers - 1) * FLOWS, 'every area leaves every column');
    const at = new Set(Array.from({ length: shape.layers }, (_, l) => Array.from(neurons(shape)).flatMap((v, i, all) => (i % 2 && all[i - 1] === l ? [`${l} ${v}`] : []))).flat());
    for (let k = 0; k < many.length; k += LINE) assert.ok(at.has(`${many[k]} ${many[k + 1]}`) && at.has(`${many[k]! + 1} ${many[k + 2]}`), 'a line goes from a neuron to one of the next column');
    assert.ok([...at].every((s) => Math.abs(Number(s.split(' ')[1])) <= 1));
    assert.ok(columnAt(shape, 0) < 0 && columnAt(shape, shape.layers - 1) > 1, 'it goes on beyond both edges');
  }
  assert.ok(linesFor(390, 4) <= 3000 && linesFor(390, 8) <= 8000 && linesFor(820, 8) <= 20000 && linesFor(1440, 8) <= 50000 && linesFor(2560, 16) <= 100000);
});

test('the six areas come in apart, in their order, and go on in another; columns open and close by turns', () => {
  const shape = shapeFor(1440), order = (l: number) => Array.from({ length: FLOWS }, (_, f) => f).sort((a, b) => rowAt(shape, l, a, 0) - rowAt(shape, l, b, 0));
  assert.deepEqual(order(0), [0, 1, 2, 3, 4, 5]);
  assert.ok(order(shape.layers - 1).every((f, i) => f !== i), 'none leaves where it came in');
  for (let l = 1; l < shape.layers; l++) assert.ok(Math.abs(reach(shape, l) - reach(shape, l - 1)) > 0.25);
});

test('the still has the six areas, and the same number of lines on every neuron', () => {
  const paths = strands(), ends = new Map<string, number>();
  assert.equal(paths.length, FLOWS);
  for (const d of paths) { assert.match(d, /^(?:M-?\d+ \d+c[-\d ]+)+$/); for (const [, at, way] of d.matchAll(/M(-?\d+ \d+)c(-?)/g)) ends.set(`${at}${way}`, (ends.get(`${at}${way}`) ?? 0) + 1); }
  assert.equal(new Set(ends.values()).size, 1);
  assert.equal(beads().split('M').length - 1, (STILL.shape.layers - 2) * STILL.shape.rows);
  assert.ok(paths.join('').length < 30_000, 'it comes with the page, so it is small');
});

test('nothing of the Home\'s script is stored or sent; it stops out of sight and for reduced motion', () => {
  const files = readdirSync(new URL('../src/scripts/home/', import.meta.url)).map((f) => `src/scripts/home/${f}`);
  assert.deepEqual(files.map((f) => f.split('/').at(-1)).sort(), ['areas.ts', 'demo.ts', 'hero.ts', 'kept.ts', 'neural.ts', 'page.ts', 'seen.ts', 'video.ts'], 'every script of the Home is held to this');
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
  for (const file of ['src/scripts/home/hero.ts', 'src/scripts/home/demo.ts', 'src/scripts/home/neural.ts']) {
    assert.match(read(file), /IntersectionObserver/, file);
    assert.match(read(file), /document\.hidden/, file);
  }
  for (const file of ['src/pages/index.astro', 'src/components/home/Demo.astro', 'src/components/home/HeroTitle.astro']) assert.doesNotMatch(read(file), /data-(?:hero|demo)-play|[Pp]ausar/, file);
  const css = read('src/styles/home.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(/i, 'every colour is a token');
  for (const block of css.matchAll(/animation-timeline: view\(\);/g)) assert.ok(css.lastIndexOf('prefers-reduced-motion: no-preference', block.index) > 0);
});
