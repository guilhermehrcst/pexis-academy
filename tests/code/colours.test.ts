import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';

// The colours of PCode (src/styles/pcode-colours.css): the ones of the brief of engineering design, with the one change that legibility asked for.
const css = readFileSync(new URL('../../src/styles/pcode-colours.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selector: string): Map<string, string> => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return new Map([...css.slice(at, css.indexOf('\n}', at)).matchAll(/--pcode-([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!])); };
const themes = { light: block('\n[data-pcode]'), dark: block("[data-theme='dark'] [data-pcode]") };

test('the colours are the ones of the brief', () => {
  const names = ['background', 'editor', 'sidebar', 'surface', 'border', 'text', 'text-secondary', 'accent'];
  const values = (theme: 'light' | 'dark') => names.map((n) => themes[theme].get(n)).join(' ');
  assert.equal(values('light'), '#ffffff #fcfcfc #f5f5f5 #eeeeee #d8d8d8 #191919 #666666 #42677f');
  assert.equal(values('dark'), '#0d0d0d #141414 #1a1a1a #242424 #333333 #f4f4f4 #a3a3a3 #9bb8cc');
  assert.equal(['selection', 'hover', 'button', 'button-text'].map((n) => themes.dark.get(n)).join(' '), '#292f34 #252525 #f4f4f4 #0d0d0d');
  // The comment was asked for as #818b81, which has 3.8:1 over a selection.
  const syntax = ['comment', 'keyword', 'string', 'number', 'function', 'type', 'variable'].map((n) => themes.dark.get(`syntax-${n}`)).join(' ');
  assert.equal(syntax, '#8f9a8f #82b4d5 #a6cdb2 #d4b896 #e2d8b5 #9bb8cc #dddddd');
  assert.deepEqual([...themes.light.keys()].filter((k) => k !== 'edu-hover').sort(), [...themes.dark.keys()].sort(), 'each theme says every colour');
});
test('nothing of PCode is violet: neither its colours, nor what its sheets borrow, nor its icons', () => {
  const hue = (hex: string): { hue: number; strong: number } => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]; const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]; const d = most - least; return { strong: d, hue: !d ? 0 : 60 * (most === r ? ((g - b) / d + 6) % 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4) }; };
  for (const theme of ['light', 'dark'] as const) for (const [name, value] of themes[theme]) { const { hue: at, strong } = hue(value); assert.ok(strong < 0.05 || at < 230 || at > 340, `${theme} ${name} ${value}`); }
  for (const file of ['src/styles/code.css', 'src/styles/pcode.css', 'src/scripts/code/editor.ts']) assert.doesNotMatch(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), /purple|violet|--brand-(?!blue)/, file);
  const brand = JSON.parse(readFileSync(new URL('../../src/assets/brand/manifest.json', import.meta.url), 'utf8')) as Record<string, string>;
  assert.deepEqual([brand['pcode'], brand['pcodeOnDark']], [themes.light.get('text'), themes.dark.get('text')]);
});
for (const theme of ['light', 'dark'] as const) test(`${theme}: what is read has 4.5:1 and what is told apart 3:1`, () => {
  const c = (name: string) => themes[theme].get(name)!;
  const grounds = ['background', 'editor', 'sidebar', 'surface', 'raised', 'hover', 'selection'];
  const pairs: [string, string, number][] = [
    ...grounds.flatMap((g): [string, string, number][] => [['text', g, 7], ['text-secondary', g, 4.5], ['accent', g, 4.5]]),
    ...['editor', 'selection', 'surface', 'sidebar'].flatMap((g) => [...themes[theme].keys()].filter((k) => k.startsWith('syntax-')).map((k): [string, string, number] => [k, g, 4.5])),
    ...['background', 'sidebar', 'raised'].map((g): [string, string, number] => ['control', g, 3]),
  ];
  assert.ok(pairs.length > 50);
  assert.deepEqual(pairs.filter(([a, b, min]) => contrast(c(a), c(b)) < min).map(([a, b, min]) => `${a} on ${b}: ${contrast(c(a), c(b)).toFixed(2)} < ${min}`), []);
  for (const ground of ['button', 'button-hover']) assert.ok(contrast(c('button-text'), c(ground)) >= 7, 'the button that runs');
  assert.ok(contrast('#ffffff', themes.light.get('edu-hover')!) >= 4.5, 'the button of the header');
});
