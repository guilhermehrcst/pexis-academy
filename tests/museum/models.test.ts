import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIRCRAFT, fate, lift } from '../../src/lib/museum/buoyancy.ts';
import { differences, TABLES, turn } from '../../src/lib/museum/difference.ts';
import { aside, countOf, shoot } from '../../src/lib/museum/scatter.ts';
import { anomaly, laps, place, PLANETS, reach, SCALES } from '../../src/lib/museum/solar.ts';

const planet = (id: string) => PLANETS.find((p) => p.id === id)!;
test('the planets follow the third law of Kepler: the square of the year goes with the cube of the distance', () => {
  for (const p of PLANETS) { const k = (p.year / 365.25) ** 2 / p.au ** 3; assert.ok(Math.abs(k - 1) < 0.04, `${p.id}: ${k}`); }
});
test('a planet comes back after its year, stays on its ellipse and is faster near the Sun', () => {
  for (const p of PLANETS) {
    const [a, b] = [place(p, 0), place(p, p.year)];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6, p.id);
    for (let i = 0; i < 40; i++) { const q = place(p, (p.year * i) / 40); const r = Math.hypot(q.x, q.y); assert.ok(r >= p.au * (1 - p.eccentricity) - 1e-9 && r <= p.au * (1 + p.eccentricity) + 1e-9); }
  }
  const m = planet('mercurio');
  const speed = (E: number) => { const mean = E - m.eccentricity * Math.sin(E); const d = ((mean - m.start) / (2 * Math.PI)) * m.year; const [p, q] = [place(m, d), place(m, d + 0.01)]; return Math.hypot(p.x - q.x, p.y - q.y); };
  assert.ok(speed(0) > speed(Math.PI) * 1.4);
  assert.ok(Math.abs(anomaly(1, 0.206) - 0.206 * Math.sin(anomaly(1, 0.206)) - 1) < 1e-9);
  assert.equal(laps(planet('terra'), 3652.5), 10);
});
test('each scale keeps the order of the orbits; two of them keep the proportion', () => {
  for (const scale of SCALES) { const at = PLANETS.map((p) => reach(p.au, scale)).filter((v) => v !== null); assert.ok(at.every((v, i) => i === 0 || v > at[i - 1]!), scale); assert.ok(at.every((v) => v > 0 && v <= 1)); }
  assert.equal(reach(5.2, 'near'), null);
  assert.ok(Math.abs(reach(30.06, 'true')! / reach(1, 'true')! - 30.06) < 1e-9);
});
test('additions alone give the whole table', () => {
  for (const [id, { start, of }] of Object.entries(TABLES)) {
    let columns: number[] = [...start];
    for (let n = 1; n <= 40; n++) { assert.equal(columns[0], of(n), `${id} ${n}`); columns = turn(columns); }
    assert.deepEqual(differences([1, 2, 3, 4, 5].map(of)).slice(0, start.length), [...start], id);
  }
});
test('one mistake spoils every line after it, as Babbage says', () => {
  let columns = turn(TABLES.price.start);
  columns[0]!++;
  for (let n = 2; n < 20; n++) { assert.equal(columns[0], TABLES.price.of(n) + 1); columns = turn(columns); }
});
test('the balloon agrees with the book', () => {
  assert.ok(Math.abs(lift(630, 'hydrogen') - 690) < 1e-9);
  assert.equal(fate(AIRCRAFT.six.volume, AIRCRAFT.six.load, 'hydrogen').fate, 'level');
  const brazil = fate(AIRCRAFT.brazil.volume, AIRCRAFT.brazil.load, 'hydrogen');
  assert.equal(brazil.fate, 'up');
  assert.ok(brazil.spare < 15);
  assert.equal(fate(AIRCRAFT.brazil.volume, AIRCRAFT.brazil.load, 'illuminating').fate, 'down');
});
test('only a gathered charge sends particles back', () => {
  const all = (atom: 'nucleus' | 'spread') => Array.from({ length: 200 }, (_, n) => countOf(shoot(aside(n), atom).angle));
  assert.ok(all('spread').every((c) => c === 'through'));
  const real = all('nucleus');
  const many = (c: string) => real.filter((x) => x === c).length;
  console.log({ through: many('through'), turned: many('turned'), back: many('back') });
  assert.ok(many('through') > many('turned') && many('turned') > many('back') && many('back') > 0);
  assert.equal(shoot(0, 'nucleus').angle > 170, true);
  assert.ok(shoot(0.3, 'nucleus').angle > shoot(0.8, 'nucleus').angle);
});
