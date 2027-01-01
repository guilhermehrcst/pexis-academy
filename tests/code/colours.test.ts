import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';

// The colours of PCode (src/styles/pcode-colours.css): the ones that were asked for, with the two changes that legibility asked for.
const css = readFileSync(new URL('../../src/styles/pcode-colours.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (selector: string): Map<string, string> => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return new Map([...css.slice(at, css.indexOf('\n}', at)).matchAll(/--pcode-([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!])); };
const themes = { light: block('\n[data-pcode]'), dark: block("[data-theme='dark'] [data-pcode]") };

test('the colours are the ones of the brief', () => {
  const names = ['background', 'editor', 'sidebar', 'surface', 'border', 'text', 'text-secondary', 'accent', 'accent-text', 'selection'];
  const values = (theme: 'light' | 'dark') => names.map((n) => themes[theme].get(n)).join(' ');
  assert.equal(values('light'), '#ffffff #ffffff #f5f5f5 #f0f0f0 #e0e0e0 #191919 #666666 #7855c9 #6242af #ede7fa');
  assert.equal(values('dark'), '#191919 #1e1e1e #242424 #292929 #353535 #f4f4f4 #a3a3a3 #7855c9 #c7b2ff #36303f');
  const syntax = ['keyword', 'string', 'function', 'number', 'type', 'variable'].map((n) => themes.dark.get(`syntax-${n}`)).join(' ');
  assert.equal(syntax, '#c3a5ee #a9c99a #e2c68d #e5a97d #8ac7d8 #d4d4d4');
  const both = ['done', 'accent-hover', 'edu-hover'];
  assert.deepEqual([...themes.light.keys()].filter((k) => !both.includes(k)).sort(), [...themes.dark.keys()].sort(), 'each theme says every colour');
});
for (const theme of ['light', 'dark'] as const) test(`${theme}: what is read has 4.5:1 and what is told apart 3:1`, () => {
  const c = (name: string) => themes[theme].get(name)!;
  const grounds = ['background', 'editor', 'sidebar', 'surface', 'raised', 'hover', 'selection'];
  const pairs: [string, string, number][] = [
    ...grounds.flatMap((g): [string, string, number][] => [['text', g, 7], ['text-secondary', g, 4.5], ['accent-text', g, 4.5], ['line', g, 3]]),
    ...['editor', 'selection', 'surface', 'sidebar'].flatMap((g) => [...themes[theme].keys()].filter((k) => k.startsWith('syntax-')).map((k): [string, string, number] => [k, g, 4.5])),
    ...['background', 'sidebar', 'raised'].map((g): [string, string, number] => ['control', g, 3]),
  ];
  assert.ok(pairs.length > 50);
  assert.deepEqual(pairs.filter(([a, b, min]) => contrast(c(a), c(b)) < min).map(([a, b, min]) => `${a} on ${b}: ${contrast(c(a), c(b)).toFixed(2)} < ${min}`), []);
  for (const ground of [c('accent'), themes.light.get('done')!, themes.light.get('accent-hover')!, themes.light.get('edu-hover')!]) assert.ok(contrast('#ffffff', ground) >= 4.5, 'the button that runs');
});
