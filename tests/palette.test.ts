import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { contrast } from '../src/lib/contrast.ts';
import { AREA_ORDER, SUBJECTS } from '../src/lib/taxonomy.ts';
import { COLOR_NAMES, COLORS, PALETTE } from '../src/lib/notes/model.ts';
import { FIRST_GRAPH, isGraph } from '../src/lib/notes/schema.ts';
import { linesOf } from '../src/scripts/notes/ink/tools.ts';
import { hueOf, hueOfTag } from '../src/lib/notes/hue.ts';
import { areaShares } from '../src/lib/learning-library.ts';
import { publishedResources } from '../src/lib/learning-resources.ts';
import { WEAVE, weave } from '../src/lib/home/weave.ts';
import { token } from './tokens.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = read('src/styles/tokens.css');
const THEMES = ['light', 'dark'] as const;

test('the seven colours and the area each one names are the ones of the brief', () => {
  assert.equal(['blue', 'green', 'yellow', 'orange', 'red', 'sky', 'purple'].map((c) => token(`brand-${c}`)).join(' '), '#2455d6 #15965d #f4c430 #f07836 #c92d4b #55b9e9 #7855c9');
  const subjects = { matematica: '#2455d6', natureza: '#15965d', humanas: '#f4c430', linguagens: '#c92d4b', tecnologia: '#7855c9', idiomas: '#f07836' };
  assert.deepEqual(Object.keys(subjects).sort(), [...AREA_ORDER].sort());
  for (const [area, hex] of Object.entries(subjects)) for (const theme of THEMES) assert.equal(token(/--hue: var\(--([a-z-]+)\)/.exec(css.slice(css.indexOf(`[data-hue='${area}']`)))![1]!, theme), hex, area);
});

for (const theme of THEMES) test(`${theme}: every colour reads wherever it is used`, () => {
  const low: string[] = [];
  const need = (fg: string, bg: string, min: number) => { const r = contrast(token(fg, theme), token(bg, theme)); if (r < min) low.push(`${fg} on ${bg}: ${r.toFixed(2)} < ${min}`); };
  for (const c of PALETTE) {
    // A pen is a colour of text too, so it reads as text on every ground of a page; and the text of the page over every tint.
    for (const bg of ['background', 'surface', 'surface-alternative', 'surface-elevated', 'hover', 'active', `wash-${c}`]) need(`pen-${c}`, bg, 4.5);
    need('text-primary', `mark-${c}`, 4.5);
    need('text-primary', `wash-${c}`, 7);
    need('text-muted', `wash-${c}`, 4.5);
  }
  // What stands on the colour itself, in the order of the declarations: small words on covers included.
  for (const [, hue, on] of css.matchAll(/--hue: var\(--([a-z-]+)\); --hue-on: var\(--([a-z-]+)\)/g)) need(on!, hue!, 4.5);
  assert.deepEqual(low, []);
});

test('what a student already drew keeps its name and its colour: the seven older pens are frozen in both themes', () => {
  const old = 'red orange yellow green blue purple grey'.split(' ');
  const values = (kind: string, theme: 'light' | 'dark') => old.map((c) => token(`${kind}-${c}`, theme)).join(' ');
  assert.equal(values('pen', 'light'), '#b3261e #9a4a00 #7a5b00 #1a6b3c #1d4ed8 #7029b8 #5f5f5f');
  assert.equal(values('mark', 'light'), '#fddcd9 #fde4cc #fbf0a8 #d3f2de #d8e6fe #ebdcfb #e6e6e6');
  assert.equal(values('pen', 'dark'), '#ff9d94 #f7b27a #ecd06b #7fd9a4 #93c5fd #d0b0f7 #b4b4b4');
  assert.equal(values('mark', 'dark'), '#64302c #5e3c1c #544a14 #1f4d33 #26436e #4b3268 #4a4a4a');
  assert.deepEqual(COLORS.slice(PALETTE.length), old);
  assert.deepEqual(Object.keys(COLOR_NAMES), [...COLORS]);
  assert.equal(new Set(Object.values(COLOR_NAMES)).size, COLORS.length, 'no two have one name');
});

test('a graph keeps the colours it was made with; a new one has the palette', () => {
  const { tone: _, ...before } = FIRST_GRAPH;
  assert.ok(isGraph(before) && isGraph(FIRST_GRAPH) && !isGraph({ ...before, tone: 'x' }));
  assert.deepEqual(linesOf(before), ['blue', 'red', 'green', 'purple', 'orange', 'grey']);
  for (const name of linesOf(FIRST_GRAPH)) assert.ok((PALETTE as readonly string[]).includes(name));
});

test('every colour has its rule in the editor and in the exported page, with the value of the light theme', () => {
  const [editor, convert] = [read('src/styles/editor.css'), read('src/lib/notes/convert.ts')];
  for (const c of COLORS) for (const rule of [`[data-color='${c}'] { color: var(--pen-${c}); }`, `span[data-mark='${c}'] { background: var(--mark-${c}); }`, `[data-for='color'] [data-swatch='${c}']`, `[data-for='highlight'] [data-swatch='${c}']`]) assert.ok(editor.includes(rule), rule);
  for (const c of PALETTE) assert.ok(convert.includes(`.c-${c}{color:${token(`pen-${c}`)}}`) && convert.includes(`.m-${c}{background:${token(`mark-${c}`)}}`), c);
});

test('a page has the colour of what it says it is about, and none is guessed', () => {
  assert.equal(hueOf({ link: { kind: 'lesson', id: 'funcoes' }, tags: ['História'] }), 'matematica');
  assert.equal(hueOf({ link: { kind: 'subject', id: 'biologia' }, tags: [] }), 'natureza');
  assert.equal(hueOf({ link: null, tags: ['provas', ' historia'] }), 'humanas');
  assert.equal(hueOf({ link: { kind: 'subject', id: 'nada' }, tags: ['prova de sábado'] }), null);
  for (const s of Object.values(SUBJECTS)) assert.equal(hueOfTag(s.label.toUpperCase()), s.area);
});

test('the line of a path is counted from its resources', () => {
  const shares = areaShares(publishedResources);
  assert.ok(shares.length === AREA_ORDER.length && shares.every(({ count }) => count > 0));
  assert.ok(shares.reduce((n, { count }) => n + count, 0) <= publishedResources.length);
  assert.deepEqual(areaShares([]), []);
});

test('the closing picture has one line per area, inside its frame', () => {
  const lines = weave();
  assert.deepEqual(lines.map(({ area }) => area), [...AREA_ORDER]);
  assert.equal(new Set(lines.map(({ d }) => d)).size, lines.length);
  for (const { d } of lines) for (const y of d.replace(/H[\d.]+/, '').split(/[MC ]+/).slice(1).filter((_, i) => i % 2)) assert.ok(Number(y) >= 0 && Number(y) <= WEAVE.height);
});

test('corners come from one scale', () => {
  const at = new URL('../src/', import.meta.url);
  const files = readdirSync(at, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(css|astro)$/.test(f));
  assert.ok(files.length > 50);
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f.replaceAll('\\', '/'), at), 'utf8'), /border-radius: (?:4|6|8|10|12|14)px *[;}]/, `${f}: a corner of the scale written as a number (src/styles/tokens.css)`);
});
