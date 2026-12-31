import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';
import { token, type Theme } from '../tokens.ts';
import { createHash } from 'node:crypto';
import { advance, settleTime, settled, SPRINGS } from '../../src/lib/notes/spring.ts';
import { pathOf, traco, TRACO_IDS } from '../../src/lib/notes/traco.ts';
import { ICONS, pen } from '../../src/lib/notes/icons.ts';

const css = readFileSync(new URL('../../src/styles/notes.css', import.meta.url), 'utf8');
const editorCss = readFileSync(new URL('../../src/styles/editor.css', import.meta.url), 'utf8');
const block = (selector: string): string => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return css.slice(at, css.indexOf('\n}', at)); };
const light = block(':root[data-notes]');
const night = block(":root[data-notes][data-theme='dark']");

test('the tokens are the ones of the brief', () => {
  const values = (theme: Theme, names: string) => names.split(' ').map((n) => token(n, theme)).join(' ');
  const names = 'background surface surface-alternative surface-elevated sidebar text-primary text-secondary text-muted border hover active button-primary button-primary-text button-secondary button-secondary-text focus-ring';
  assert.equal(values('light', names), '#ffffff #f7f7f7 #fbf8f0 #ffffff #f7f7f7 #191919 #555555 #666666 #e5e5e5 #f0f0f0 #eaeaea #2455d6 #ffffff #f4c430 #191919 #2455d6');
  assert.equal(values('dark', names), '#212121 #282828 #252525 #303030 #171717 #f5f5f5 #c8c8c8 #a3a3a3 #3b3b3b #303030 #383838 #2455d6 #ffffff #f4c430 #191919 #93c5fd');
  assert.equal(values('light', 'success warning error information'), '#147447 #996000 #b42318 #2455d6');
});

// Text 4.5:1 (body text 7:1); what is drawn to be told apart, not read, 3:1.
const GROUNDS = ['background', 'sidebar', 'surface', 'surface-elevated', 'hover', 'active'];
const PAIRS: [string, string, number][] = [
  ...GROUNDS.flatMap((bg): [string, string, number][] => [['text-primary', bg, 7], ['text-secondary', bg, 4.5], ['text-muted', bg, 4.5], ['link', bg, 4.5], ['focus-ring', bg, 3]]),
  ['primary', 'background', 3], ['primary', 'surface-elevated', 3], ['primary', 'active', 3],
  ...['success', 'warning', 'error'].flatMap((c): [string, string, number][] => [[c, `${c}-wash`, 4.5], [c, 'background', 4.5], [c, 'surface-elevated', 4.5], ['text-primary', `${c}-wash`, 7]]),
  // What a student writes in reads on a page, on a box and over any of the washes it is marked with.
  ...['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'grey'].flatMap((c): [string, string, number][] => [...['background', 'surface', 'surface-elevated'].map((bg): [string, string, number] => [`pen-${c}`, bg, 4.5]), ['text-primary', `mark-${c}`, 7]]),
  // A field is filled with one of these, so its edge is told from its inside.
  ['interactive-border', 'background', 3], ['interactive-border', 'surface-elevated', 3],
];
for (const theme of ['light', 'dark'] as const) test(`${theme}: every pair of text and ground is legible`, () => {
  const pairs: [string, string, number][] = PAIRS.map(([fg, bg, min]) => [token(fg, theme), token(bg, theme), min]);
  const low = pairs.filter(([fg, bg, min]) => contrast(fg, bg) < min);
  assert.deepEqual(low.map(([fg, bg, min]) => `${fg} on ${bg}: ${contrast(fg, bg).toFixed(2)} < ${min}`), []);
});

test('the structure is neutral: no rule that draws the shell or a control takes a colour of content', () => {
  const rules = [...`${css}${editorCss}`.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, s, body]) => [s!.trim(), body!] as const);
  const coloured = rules.filter(([, body]) => /var\(--(brand-|subject-|color-|hue|wash-|mark-|pen-)/.test(body)).map(([s]) => s);
  assert.ok(coloured.length > 20);
  // The sidebar, its icons, the tabs, the bars, the buttons and the search. The + of the name is the one exception, and an old one.
  const shell = coloured.filter((s) => /\.nt-(side|item|tabs|bar|btn|crumbs|find|foot|themes|toast|shell|main)|\.ico\b|\[data-side/.test(s));
  assert.deepEqual(shell, []);
  assert.deepEqual(coloured.filter((s) => /\.nt-/.test(s)), ['.nt-mark b', '.nt-line > i']);
  const side = rules.filter(([s]) => /\.nt-(side|item)\b[^,]*\.ico|\.ico\b/.test(s)).map(([, body]) => body).join('\n');
  assert.doesNotMatch(side, /background(?!: none)|border-radius: 50%|filter/, 'nothing is painted behind an icon');
});

test('colours are written only in the two theme blocks', () => {
  const rest = css.replace(light, '').replace(night, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rest, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(editorCss.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-f]{3,8}\b/i);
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

test('a drawing is one line in the ink of its area, or of the text, with nothing behind it', () => {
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
