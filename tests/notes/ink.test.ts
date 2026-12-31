import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around, bounds, circled, cut, edge, flat, moved, RULER, samples, shape, steady, straight, toSvg, touches, widthAt, type Point } from '../../src/lib/notes/ink/geometry.ts';
import { isStroke, STRIDE, type Stroke } from '../../src/lib/notes/ink/types.ts';

const line = (over: Partial<Stroke> = {}, from = 0, to = 100, n = 11): Stroke => ({ id: 's', surface: 'a', order: 1, tool: 'fine', color: 'ink', width: 2, opacity: 1, at: 1, points: flat(Array.from({ length: n }, (_, i): Point => [from + ((to - from) * i) / (n - 1), 50])), ...over });

test('a pen answers to pressure, a pencil also to its lean, a fineliner to neither', () => {
  const pen = line({ tool: 'pen', width: 4 });
  assert.ok(widthAt(pen, 1, 0, 0) > widthAt(pen, 0.5, 0, 0) && widthAt(pen, 0.5, 0, 0) > widthAt(pen, 0.1, 0, 0));
  assert.equal(widthAt(pen, 0.5, 0, 0), 4);
  const pencil = line({ tool: 'pencil', width: 2 });
  assert.ok(widthAt(pencil, 0.5, 65, 0) > 3 * widthAt(pencil, 0.5, 10, 0));
  assert.equal(widthAt(line(), 1, 80, 0), 2);
  assert.equal(steady(pen), true);
  pen.points[STRIDE + 2] = 0.9;
  assert.equal(steady(pen), false);
});
test('the curve begins and ends where the hand did, and passes near every point', () => {
  const s = line({ points: flat([[0, 0], [20, 30], [50, 10], [90, 60]]) });
  const q = samples(s);
  assert.deepEqual([q[0], q[1], q.at(-3), q.at(-2)], [0, 0, 90, 60]);
  assert.ok(q.length / 3 > 20);
  assert.deepEqual(samples(line({ tool: 'shape', points: flat([[0, 0], [10, 0], [10, 10]]) })).length, 9, 'a shape keeps its corners');
  assert.equal(samples(line({ points: flat([[5, 5]]) })).length, 3, 'a dot is a dot');
});
test('the part of a curve drawn from the middle on is the same curve', () => {
  const s = line({ points: flat([[0, 0], [20, 30], [50, 10], [90, 60], [120, 20]]) });
  const whole = samples(s);
  const tail = samples(s, 2);
  assert.deepEqual(tail.slice(-9), whole.slice(-9));
});
test('an eraser that crosses between two points of the hand still touches', () => {
  const s = line({}, 0, 100, 2);
  assert.equal(touches(s, [50, 0], [50, 100], 3), true);
  assert.equal(touches(s, [50, 0], [50, 40], 3), false);
  assert.equal(touches(line({ points: flat([[5, 5]]) }), [0, 0], [10, 10], 1), true);
});
test('erasing part of a line leaves two valid ones, apart by the eraser', () => {
  for (const s of [line({}, 0, 100, 2), line({}, 0, 100, 41)]) {
    const parts = cut(s, [50, 40], [50, 60], 8)!;
    assert.equal(parts.length, 2);
    assert.ok(parts.every(isStroke));
    assert.notEqual(parts[0]!.id, parts[1]!.id);
    const [a, b] = [bounds(parts[0]!), bounds(parts[1]!)];
    assert.ok(b[0] - a[2] > 10 && b[0] - a[2] < 20, `${b[0] - a[2]}`);
    assert.equal(a[0], -1);
    assert.equal(b[2], 101);
  }
  assert.equal(cut(line(), [50, 0], [50, 10], 8), null, 'not touched');
  assert.deepEqual(cut(line(), [-10, 50], [110, 50], 8), [], 'all of it');
  assert.equal(cut(line(), [100, 50], [100, 50], 8)!.length, 1, 'an end');
});
test('what is circled is chosen; what is only crossed is not', () => {
  const ring: Point[] = [[-10, 0], [110, 0], [110, 100], [-10, 100]];
  assert.equal(circled(line(), ring), true);
  assert.equal(circled(line({}, 80, 300), ring), false);
  assert.equal(circled(line(), ring.slice(0, 2)), false);
});
test('moving, turning and resizing keep the stroke and undo each other', () => {
  const s = line();
  const there = moved(s, around([50, 50], 2, Math.PI / 2, 10, 0));
  assert.equal(there.width, 4);
  const [l, t, r, b] = bounds(there);
  assert.ok(Math.abs(b - t - 204) < 0.01 && Math.abs((l + r) / 2 - 60) < 0.01);
  const back = moved(there, around([60, 50], 0.5, -Math.PI / 2, -10, 0));
  back.points.forEach((n, i) => assert.ok(Math.abs(n - s.points[i]!) < 1e-3));
  assert.deepEqual([...s.points], [...line().points], 'the original is not touched');
});
test('shapes: nearly straight is straight; exact is square; every one is made of valid lines', () => {
  assert.deepEqual(straight([0, 0], [100, 3]).map(Math.round), [100, 0]);
  assert.deepEqual(straight([0, 0], [100, 20]), [100, 20]);
  const [sq] = shape('rect', [0, 0], [40, 90], true);
  assert.deepEqual(sq![2], [90, 90]);
  for (const kind of ['line', 'arrow', 'rect', 'ellipse', 'triangle', 'axes'] as const) for (const l of shape(kind, [10, 10], [200, 150])) assert.ok(isStroke({ ...line({ tool: 'shape' }), points: flat(l) }), kind);
  const ring = shape('ellipse', [0, 0], [10, 10])[0]!;
  assert.deepEqual(ring[0], ring.at(-1), 'closed');
});
test('a line that starts at the edge of the ruler follows it, and only there', () => {
  const ruler = { x: 300, y: 300, angle: Math.PI / 6 };
  const n = [-Math.sin(ruler.angle), Math.cos(ruler.angle)];
  const at: Point = [300 + n[0]! * (RULER.width / 2 + 6), 300 + n[1]! * (RULER.width / 2 + 6)];
  const pull = edge(ruler, at, 12)!;
  const [a, b] = [pull(at), pull([500, 380])];
  assert.ok(Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) - ruler.angle) < 1e-9);
  assert.equal(edge(ruler, [300, 300], 12), null);
  assert.equal(edge(ruler, [3000, 300], 12), null);
});
test('the drawing as SVG: markers below, a label cannot bring markup in, no script', () => {
  const list = [line({ id: 'a' }), line({ id: 'b', tool: 'marker', color: 'yellow', opacity: 0.4 }), { ...line({ id: 'c', tool: 'text', points: flat([[0, 0], [30, 0]]), width: 16 }), text: '<script>"&' }];
  const svg = toSvg(list, [0, 0, 100, 100], (c) => (c === 'ink' ? '#111111' : '#ffee00'));
  assert.ok(svg.indexOf('#ffee00') < svg.indexOf('#111111'));
  assert.match(svg, /&lt;script&gt;&quot;&amp;/);
  assert.doesNotMatch(svg, /<script/);
  const pen = line({ tool: 'pen' });
  pen.points[STRIDE + 2] = 1;
  assert.ok(toSvg([pen], [0, 0, 1, 1], () => '#000000').match(/<path/g)!.length > 1);
});
