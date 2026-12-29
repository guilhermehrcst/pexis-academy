import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MathError, mathMarkup, parseMath, statements } from '../../src/lib/notes/math.ts';
import { LESSONS } from '../../src/content/study/index.ts';
import { addFractions, die, gcd, lcm, mean, median, nextChallenge, parabola, random, TWO_DICE } from '../../src/lib/notes/sim.ts';

const plain = (s: string) => mathMarkup(parseMath(s)).replace(/ [a-z]+="[^"]*"/g, '');

test('fractions, roots, exponents and indices are read as a student writes them', () => {
  assert.equal(plain('1/2'), '<math><mfrac><mn>1</mn><mn>2</mn></mfrac></math>');
  assert.equal(plain('x^2'), plain('x²'));
  assert.equal(plain('raiz(9)'), plain('√9'));
  assert.match(plain('x = (-b ± raiz(b^2 - 4ac))/(2a)'), /<mfrac><mrow><mo>−<\/mo><mi>b<\/mi><mo>±<\/mo><msqrt>.*<\/msqrt><\/mrow><mrow><mn>2<\/mn><mi>a<\/mi><\/mrow><\/mfrac>/);
});

test('an index and an exponent both belong to the letter', () => {
  assert.equal(plain('x_1^2'), '<math><msubsup><mi>x</mi><mn>1</mn><mn>2</mn></msubsup></math>');
  assert.equal(plain('x^2_1'), plain('x_1^2'));
  assert.match(plain('2^(3+1)'), /<msup><mn>2<\/mn><mrow><mn>3<\/mn><mo>\+<\/mo><mn>1<\/mn><\/mrow><\/msup>/);
});

test('what cannot be read is said, never guessed', () => {
  for (const bad of ['', '1/', '(2+3', '2^3^2', 'x_', '+', '('.repeat(500), '√'.repeat(500)]) assert.throws(() => parseMath(bad), (e: unknown) => e instanceof MathError, bad.slice(0, 12));
});

test('markup is escaped: a formula cannot carry a tag', () => {
  for (const hostile of ['<img src=x onerror=1>', 'a < b > c', '"><script>']) {
    let out = '';
    try { out = mathMarkup(parseMath(hostile)); } catch { continue; }
    assert.doesNotMatch(out, /<(?!\/?m)/, hostile);
  }
});

test('every formula of the nine lessons is typeset; the ones that are sentences are known by name', () => {
  const prose: string[] = [];
  for (const l of LESSONS) for (const s of l.sections) for (const b of s.blocks) if ('formula' in b) for (const f of statements(b.formula)) { try { parseMath(f); } catch { prose.push(`${l.id}: ${f}`); } }
  assert.ok(prose.length <= 1 && prose.every((p) => p.startsWith('aritmetica: ')), prose.join('\n'));
});

test('the models of the laboratory compute what they show', () => {
  assert.equal(gcd(12, 18), 6); assert.equal(lcm(4, 6), 12); assert.equal(lcm(7, 5), 35);
  assert.deepEqual(addFractions({ n: 1, d: 2 }, { n: 1, d: 3 }).sum, { n: 5, d: 6 });
  assert.deepEqual(addFractions({ n: 1, d: 6 }, { n: 1, d: 3 }).sum, { n: 1, d: 2 });
  assert.equal(TWO_DICE.reduce((s: number, n) => s + n, 0), 36);
  assert.equal(mean([3, 5, 6, 9, 10]), 6.6); assert.equal(median([10, 3, 6, 5]), 5.5);
});

test('a parabola built from its vertex has the roots of its own equation', () => {
  for (const [a, h, k] of [[1, 0.5, -2], [-2, 1, 8], [0.5, -3, -0.5]] as const) {
    const { b, c, delta, roots } = parabola(a, h, k);
    assert.ok(Math.abs(delta - (b * b - 4 * a * c)) < 1e-9);
    assert.equal(roots.length, 2);
    for (const x of roots) assert.ok(Math.abs(a * x * x + b * x + c) < 1e-9, `${x}`);
  }
  assert.equal(parabola(1, 0.1, 0).roots.length, 1);
  assert.equal(parabola(1, 0, 1).roots.length, 0);
});

test('the dice are fair and repeatable', () => {
  const chance = random(7);
  const faces = Array(7).fill(0) as number[];
  for (let i = 0; i < 60_000; i++) faces[die(chance)]!++;
  assert.equal(faces[0], 0);
  for (const n of faces.slice(1)) assert.ok(Math.abs(n - 10_000) < 400, `${n}`);
  assert.equal(random(3)(), random(3)());
});

test('the next challenge is the easiest one not solved yet', () => {
  const q = [{ id: 'a', difficulty: 3 }, { id: 'b', difficulty: 1 }, { id: 'c', difficulty: 2 }];
  assert.equal(nextChallenge(q, new Set())?.id, 'b');
  assert.equal(nextChallenge(q, new Set(['b']))?.id, 'c');
  assert.equal(nextChallenge(q, new Set(['a', 'b', 'c'])), null);
});
