import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';
import { advance, linearEasing, settleTime, settled, SPRINGS } from '../../src/lib/notes/spring.ts';
import { ground, pathOf, traco, TRACO_IDS } from '../../src/lib/notes/traco.ts';
import { ICONS, pen } from '../../src/lib/notes/icons.ts';

const css = readFileSync(new URL('../../src/styles/notes.css', import.meta.url), 'utf8');
const block = (selector: string): string => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return css.slice(at, css.indexOf('\n}', at)); };
const light = block(':root[data-notes]');
const night = block(":root[data-notes][data-theme='dark']");
const token = (theme: string, name: string): string => { const v = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(theme)?.[1]; assert.ok(v, `--${name}`); return v ?? ""; };

test('the palette is the one of the brief', () => {
  assert.deepEqual(['paper', 'sand', 'clay', 'olive', 'ink'].map((n) => token(light, n)), ['#f5f2eb', '#e8e3da', '#c87960', '#858477', '#262521']);
});

// Text 4.5:1 (body ink 7:1); what is drawn to be told apart, not read, 3:1. Terracotta and olive as given do not
// reach 4.5:1 on paper, so text uses their -ink versions and this file keeps the raw ones out of text.
const PAIRS: [string, string, number][] = [
  ...['paper', 'surface', 'raised', 'sand'].flatMap((bg): [string, string, number][] => [['ink', bg, 7], ['muted', bg, 4.5], ['clay-ink', bg, 4.5], ['action', bg, 4.5], ['olive-ink', bg, 4.5]]),
  ['ink-soft', 'paper', 7], ['ink', 'clay-wash', 7], ['clay-ink', 'clay-wash', 4.5], ['ink', 'olive-wash', 7], ['olive-ink', 'olive-wash', 4.5],
  ['on-solid', 'solid', 7], ['on-action', 'action', 4.5], ['action-hover', 'paper', 4.5],
  ...['good', 'bad', 'warn'].flatMap((c): [string, string, number][] => [[c, `${c}-wash`, 4.5], [c, 'paper', 4.5], [c, 'raised', 4.5], ['ink', `${c}-wash`, 7]]),
  ['clay', 'raised', 3], ['olive', 'raised', 3],
];
for (const [name, theme] of [['light', light], ['dark', night]] as const) test(`${name}: every pair of ink and ground is legible`, () => {
  const low = PAIRS.map(([fg, bg, min]) => ({ pair: `--${fg} on --${bg}`, ratio: contrast(token(theme, fg), token(theme, bg)), min })).filter((p) => p.ratio < p.min);
  assert.deepEqual(low.map((p) => `${p.pair} ${p.ratio.toFixed(2)} < ${p.min}`), []);
});

test('raw terracotta and olive are never the colour of text', () => {
  const uses = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /(?<![-\w])color:\s*var\(--(clay|olive)\)/.test(body!)).map(([, s]) => s!.trim());
  assert.deepEqual(uses, []);
});

test('the springs in the stylesheet are the ones the scripts use', () => {
  for (const [name, config] of Object.entries(SPRINGS)) {
    assert.ok(css.includes(`--e-${name}: ${linearEasing(config)};`), `--e-${name}`);
    assert.ok(css.includes(`--t-${name}: ${settleTime(config)}ms;`), `--t-${name}`);
  }
});

test('a spring arrives, can be taken over, and survives a tab that slept', () => {
  for (const config of Object.values(SPRINGS)) {
    let [x, v] = [0, 0];
    for (let i = 0; i < 180; i++) [x, v] = advance(x, v, 1, config, 1 / 60);
    assert.ok(settled(x, v, 1, 0.001), `${x}`);
    // Interrupted half way: no jump, the speed is kept.
    [x, v] = advance(0, 0, 1, config, 0.08);
    const [next] = advance(x, v, 0, config, 1 / 240);
    assert.ok(Math.abs(next - x) < 0.05);
    const [far] = advance(0, 0, 1, config, 60);
    assert.ok(Number.isFinite(far) && far < 1.2);
  }
});

test('reduced motion is honoured in the stylesheet', () => assert.match(css + readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8'), /@media \(prefers-reduced-motion: reduce\)/));

test('every line has the same number of points, inside its frame, so any one can become any other', () => {
  const count = traco(TRACO_IDS[0]!).length;
  for (const id of TRACO_IDS) {
    const line = traco(id);
    assert.equal(line.length, count, id);
    for (const [x, y] of [...line, ...ground(id)]) assert.ok(x >= 0 && x <= 200 && y >= 0 && y <= 200, `${id}: ${x},${y}`);
    assert.match(pathOf(line), /^M[\d. L-]+$/);
  }
  assert.equal(new Set(TRACO_IDS.map((id) => pathOf(traco(id)))).size, TRACO_IDS.length);
});

test('both icon grids are drawn with the same weight', () => {
  assert.equal(pen('plus')['stroke-width'], undefined);
  assert.equal((Number(pen('home')['stroke-width']) * 0.375).toFixed(4), '1.6500');
  assert.match(css, /\.ico \{[^}]*stroke-width: 1\.65;/);
});
test('the icons are paths and nothing else', () => { for (const [id, d] of Object.entries(ICONS)) assert.match(d, /^M[-\d.\sa-zA-Z,]+$/, id); });
