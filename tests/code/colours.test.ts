import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../../src/lib/contrast.ts';

// The colours of PCode (src/styles/pcode-colours.css): the terminal the owner asked for. The interface is black, white and grey; green, amber,
// red and cyan belong to the code, the console, the diagnostics and the states.
const css = readFileSync(new URL('../../src/styles/pcode-colours.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const own = (selector: string): [string, string][] => { const at = css.indexOf(`${selector} {`); assert.ok(at >= 0, selector); return [...css.slice(at, css.indexOf('\n}', at)).matchAll(/--pcode-([a-z-]+):\s*(#[0-9a-f]{6}|var\(--pcode-[a-z-]+\));/g)].map((m) => [m[1]!, m[2]!]); };
/** What a browser reads: the dark theme over the light one, and a colour that is another one followed to it. */
const read = (...lists: [string, string][][]): Map<string, string> => { const all = new Map(lists.flat()); const follow = (v: string): string => { const name = /^var\(--pcode-(.+)\)$/.exec(v)?.[1]; return name ? follow(all.get(name)!) : v; }; return new Map([...all].map(([k, v]) => [k, follow(v)])); };
const base = own('\n[data-pcode]');
const night = own("[data-theme='dark'] [data-pcode]");
const themes = { light: read(base), dark: read(base, night) };
const SIGNALS = ['green', 'amber', 'red', 'cyan'];

test('the colours are the ones of the brief', () => {
  // Ground, editor, panels, dividers, text; then green, amber, red, cyan and the comment.
  const names = ['background', 'editor', 'sidebar', 'border', 'text', ...SIGNALS, 'syntax-comment'];
  const values = (theme: 'light' | 'dark') => names.map((n) => themes[theme].get(n)).join(' ');
  assert.equal(values('light'), '#ffffff #fcfcfc #f5f5f5 #d8d8d8 #191919 #087a32 #925700 #b42318 #006b85 #59655c');
  assert.equal(values('dark'), '#0d0d0d #101010 #171717 #303030 #e6e6e6 #33ff66 #ffb000 #ff5555 #56c8e8 #858f87');
  // What each word of the code wears: a text is amber too, but not the amber of a number.
  const inks = (theme: 'light' | 'dark') => Object.fromEntries([...themes[theme]].filter(([k]) => k.startsWith('syntax-')).map(([k, v]) => [k.slice(7), [...SIGNALS, 'text'].find((n) => themes[theme].get(n) === v) ?? v]));
  const same = { keyword: 'green', number: 'amber', function: 'cyan', type: 'cyan', variable: 'text', error: 'red' };
  assert.deepEqual(inks('light'), { ...same, comment: '#59655c', string: '#745a33' }); assert.deepEqual(inks('dark'), { ...same, comment: '#858f87', string: '#d9bd8b' });
  // A colour written for one theme only would be worn by the other one too.
  assert.deepEqual(base.filter(([k, v]) => v.startsWith('#') && k !== 'edu-hover').map(([k]) => k).sort(), night.map(([k]) => k).sort(), 'each theme says every colour');
});
test('the interface has no colour: what is not a signal is grey, and no blue of steel is left', () => {
  const spread = (hex: string): number => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
  for (const theme of ['light', 'dark'] as const) for (const [name, value] of themes[theme]) if (!SIGNALS.includes(name) && !/^syntax-|-wash$|^marked$|^edu-/.test(name)) assert.equal(spread(value), 0, `${theme} ${name} ${value}`);
  for (const file of ['src/styles/pcode-colours.css', 'src/styles/code.css', 'src/styles/pcode.css', 'src/scripts/code/editor.ts', 'src/components/home/PCode.astro']) assert.doesNotMatch(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), /#(42677f|9bb8cc|82b4d5|1f5f8b|dfe8ee|292f34)/i, file);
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
    // A signal is read on the ground of every panel, and over its own wash.
    ...['background', 'editor', 'sidebar', 'surface', 'raised'].flatMap((g) => SIGNALS.map((k): [string, string, number] => [k, g, 4.5])),
    ...['green', 'amber', 'red'].flatMap((k): [string, string, number][] => [[k, `${k}-wash`, 4.5], ['text', `${k}-wash`, 7]]),
    ...['editor', 'marked', 'surface', 'sidebar'].flatMap((g) => [...themes[theme].keys()].filter((k) => k.startsWith('syntax-')).map((k): [string, string, number] => [k, g, 4.5])),
    ...['background', 'sidebar', 'raised'].map((g): [string, string, number] => ['control', g, 3]),
  ];
  assert.ok(pairs.length > 50);
  assert.deepEqual(pairs.filter(([a, b, min]) => contrast(c(a), c(b)) < min).map(([a, b, min]) => `${a} on ${b}: ${contrast(c(a), c(b)).toFixed(2)} < ${min}`), []);
  for (const ground of ['button', 'button-hover']) assert.ok(contrast(c('button-text'), c(ground)) >= 7, 'the button that runs');
  assert.ok(contrast('#ffffff', themes.light.get('edu-hover')!) >= 4.5, 'the button of the header');
});
