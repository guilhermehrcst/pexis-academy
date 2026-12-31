import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile, ExpressionError } from '../../src/lib/notes/expression.ts';
import { curve, describe, graphSvg, step } from '../../src/lib/notes/graph.ts';

const at = (source: string, x = 0) => compile(source)(x);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('reads what a student types, with the order of the operations', () => {
  const cases: [string, number, number][] = [
    ['2x^2 - 3', 2, 5], ['y = 2x² − 3', 2, 5], ['f(x) = x', 7, 7], ['0,5x', 4, 2], ['-x^2', 3, -9], ['(-x)^2', 3, 9], ['2^3^2', 0, 512], ['2^-1', 0, 0.5],
    ['1/2x', 4, 2], ['3(x + 1)', 1, 6], ['(x+1)(x-1)', 3, 8], ['x*-2', 3, -6], ['|x - 5|', 2, 3], ['2|x|', -3, 6], ['|x|x', -3, -9],
    ['raiz(x)', 9, 3], ['√(x+7)', 9, 4], ['ln(e)', 0, 1], ['log 100', 0, 2], ['8^(1/3)', 0, 2], ['x^(1/3)', -8, -2], ['pi', 0, Math.PI], ['2pi x', 1, 2 * Math.PI], ['x sen x', 2, 2 * Math.sin(2)],
    ['sen 2x', 1, Math.sin(2)], ['sen²(x) + cos²(x)', 1.3, 1], ['sen(x)/x', 1, Math.sin(1)], ['e^x', 1, Math.E], ['exp(x', 0, 1], ['[x + 1] × 2', 1, 4], ['6 ÷ 3', 0, 2], ['sen x + 1', 0, 1],
  ];
  for (const [source, x, want] of cases) { try { near(at(source, x), want); } catch (e) { throw new Error(`${source}: ${(e as Error).message}`); } }
});
test('says what is wrong, and runs nothing', () => {
  for (const bad of ['', 'x +', 'a + 1', 'x)', '2 $ 3', 'alert(1)', 'constructor', 'x..y', '* 2', `${'('.repeat(80)}x`]) assert.throws(() => compile(bad), (e) => e instanceof ExpressionError, bad);
});
test('a curve breaks where the function does not exist or jumps', () => {
  const box = { x: [-5, 5] as [number, number], y: [-5, 5] as [number, number] };
  const pieces = (e: string) => curve(compile(e), box).split('M').length - 1;
  assert.equal(pieces('x^2'), 1);
  assert.equal(pieces('1/x'), 2);
  assert.equal(pieces('tan(x)'), 5); // four asymptotes between -5 and 5
  assert.equal(pieces('40x'), 1);
  assert.equal(pieces('raiz(x)'), 1);
  assert.equal(pieces('raiz(-1 - x^2)'), 0);
});
test('the picture: rounded steps, the letters escaped, a wrong function left out', () => {
  assert.deepEqual([step(12, 10), step(100, 10), step(0.3, 7)].map((n) => Number(n.toPrecision(3))), [1, 10, 0.05]);
  const svg = graphSvg({ exprs: ['x', '<script>'], x: [-6, 6], y: [-4, 4] }, { axis: 'black', grid: 'grey', text: 'black', lines: ['red'] }, 'a < b');
  assert.ok(!svg.includes('<script') && svg.includes('a &lt; b') && !svg.includes('NaN'));
  assert.equal(svg.split('stroke="red"').length, 2);
  assert.equal(describe({ exprs: ['x^2'], x: [-1, 1], y: [0, 1] }), 'Gráfico de y = x^2; x de −1 a 1');
});
