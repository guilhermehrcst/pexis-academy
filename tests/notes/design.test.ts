import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';
import { createHash } from 'node:crypto';
import { advance, settleTime, settled, SPRINGS } from '../../src/lib/notes/spring.ts';
import { pathOf, traco, TRACO_IDS } from '../../src/lib/notes/traco.ts';
import { ICONS, pen } from '../../src/lib/notes/icons.ts';

const css = readFileSync(new URL('../../src/styles/notes.css', import.meta.url), 'utf8');
const editorCss = readFileSync(new URL('../../src/styles/editor.css', import.meta.url), 'utf8');
const block = (selector: string): string => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return css.slice(at, css.indexOf('\n}', at)); };
const light = block(':root[data-notes]');
const night = block(":root[data-notes][data-theme='dark']");
const token = (theme: string, name: string): string => { const v = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(theme)?.[1]; assert.ok(v, `--${name}`); return v ?? ""; };

// Two values are not the brief's, because it also asks for WCAG 2.2 AA: its #737373 is 4.43:1 on the sidebar, and
// its #787878 2.99:1 on the dark elevated surface.
test('the palette is the one of the brief', () => {
  const values = (theme: string, names: string) => names.split(' ').map((n) => token(theme, n)).join(' ');
  const names = 'background surface surface-elevated text-primary text-secondary text-muted border interactive-border hover active primary primary-foreground focus-ring link success warning danger sidebar';
  assert.equal(values(light, names), '#ffffff #f7f7f7 #ffffff #0d0d0d #555555 #666666 #e5e5e5 #949494 #eeeeee #e8e8e8 #0d0d0d #ffffff #2563eb #1d4ed8 #16794a #935500 #b42318 #f7f7f7');
  assert.equal(values(night, names), '#212121 #2a2a2a #303030 #f5f5f5 #d1d1d1 #a3a3a3 #383838 #7a7a7a #303030 #383838 #f5f5f5 #171717 #93c5fd #93c5fd #6dd6a0 #f0c674 #fca5a5 #171717');
  assert.equal(token(light, 'brand-accent'), '#cc785c');
  assert.doesNotMatch(night, /--brand-accent/, 'the accent is the same in both themes');
});

// Text 4.5:1 (body text 7:1); what is drawn to be told apart, not read, 3:1.
const GROUNDS = ['background', 'sidebar', 'surface', 'surface-elevated', 'hover', 'active'];
const PAIRS: [string, string, number][] = [
  ...GROUNDS.flatMap((bg): [string, string, number][] => [['text-primary', bg, 7], ['text-secondary', bg, 4.5], ['text-muted', bg, 4.5], ['link', bg, 4.5], ['focus-ring', bg, 3]]),
  ['primary-foreground', 'primary', 7],
  ...['success', 'warning', 'danger'].flatMap((c): [string, string, number][] => [[c, `${c}-wash`, 4.5], [c, 'background', 4.5], [c, 'surface-elevated', 4.5], ['text-primary', `${c}-wash`, 7]]),
  ['text-primary', 'accent-wash', 7], ['text-secondary', 'accent-wash', 4.5],
  // What a student writes in reads on a page, on a box and over any of the washes it is marked with.
  ...['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'grey'].flatMap((c): [string, string, number][] => [...['background', 'surface', 'surface-elevated'].map((bg): [string, string, number] => [`pen-${c}`, bg, 4.5]), ['text-primary', `mark-${c}`, 7]]),
  // A field is filled with one of these, so its edge is told from its inside.
  ['interactive-border', 'background', 3], ['interactive-border', 'surface-elevated', 3],
];
for (const [name, theme] of [['light', light], ['dark', night]] as const) test(`${name}: every pair of text and ground is legible`, () => {
  const pairs: [string, string, number][] = PAIRS.map(([fg, bg, min]) => [token(theme, fg), token(theme, bg), min]);
  for (const bg of ['background', 'sidebar', 'surface-elevated']) pairs.push([token(light, 'brand-accent'), token(theme, bg), 3]);
  const low = pairs.filter(([fg, bg, min]) => contrast(fg, bg) < min);
  assert.deepEqual(low.map(([fg, bg, min]) => `${fg} on ${bg}: ${contrast(fg, bg).toFixed(2)} < ${min}`), []);
});

test('terracotta stays in the models of the laboratory and in the + of the name', () => {
  const uses = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /var\(--(brand-accent|accent-wash)\)/.test(body!)).map(([, s]) => s!.trim());
  assert.ok(uses.length > 0);
  assert.deepEqual(uses.filter((s) => !/^(\.nt-mark b|\.lab-stage |\.lab-handle )/.test(s)), []);
});

test('colours are written only in the two theme blocks', () => {
  const rest = css.replace(light, '').replace(night, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rest, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(editorCss.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b|--brand-accent|--accent-wash/i);
});

test('the motion tokens are the ones of the brief', () => {
  for (const line of ['--motion-fast: 150ms;', '--motion-normal: 220ms;', '--motion-panel: 280ms;', '--ease-standard: cubic-bezier(0.2, 0, 0, 1);', '--ease-enter: cubic-bezier(0.16, 1, 0.3, 1);']) assert.ok(light.includes(line), line);
  // What a finger can hold is moved by a spring instead; let go, it takes as long as any other panel.
  assert.ok(Math.abs(settleTime(SPRINGS.panel) - 280) <= 20, `${settleTime(SPRINGS.panel)}`);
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
    for (const [x, y] of line) assert.ok(x >= 0 && x <= 200 && y >= 0 && y <= 200, `${id}: ${x},${y}`);
    assert.match(pathOf(line), /^M[\d. L-]+$/);
  }
  assert.equal(new Set(TRACO_IDS.map((id) => pathOf(traco(id)))).size, TRACO_IDS.length);
});

test('a drawing is one line in the colour of the text, with nothing behind it', () => {
  const svg = readFileSync(new URL('../../src/components/notes/Traco.astro', import.meta.url), 'utf8').split('---')[2]!;
  assert.deepEqual(svg.match(/<(path|circle|ellipse|rect|g|image)\b[^>]*class="[^"]*"/g), ['<path class="traco-line"']);
  const rules = [...css.matchAll(/^(\.traco[^{]*)\{([^}]*)\}/gm)].map(([, s, body]) => `${s}${body}`).join('\n');
  assert.match(rules, /\.traco-line [^\n]*fill: none; stroke: currentColor;/);
  assert.doesNotMatch(rules, /background|fill: (?!none)|brand-accent/);
});

test('both icon grids are drawn with the same weight', () => {
  assert.equal(pen('plus')['stroke-width'], undefined);
  assert.equal((Number(pen('home')['stroke-width']) * 0.375).toFixed(4), '1.6500');
  assert.match(css, /\.ico \{[^}]*stroke-width: 1\.65;/);
});
// The fourteen drawings are the owner's: a change in any point of them is a change of brand, not of code.
test('the fourteen icons are the ones delivered', () => {
  const ids = ['search', 'home', 'courses', 'challenge', 'notes', 'plan', 'library', 'lab', 'review', 'focus', 'exam', 'data', 'side', 'back'] as const;
  assert.equal(createHash('sha256').update(ids.map((id) => ICONS[id]).join('\n')).digest('hex'), '0c0a043b03fe1118ad61d6f58816abb1f8908d2967708849aa56a396df46bf1e');
});
test('the icons are paths and nothing else', () => { for (const [id, d] of Object.entries(ICONS)) assert.match(d, /^M[-\d.\sa-zA-Z,]+$/, id); });
