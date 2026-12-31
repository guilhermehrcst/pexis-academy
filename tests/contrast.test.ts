import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { contrast } from '../src/lib/contrast.ts';
import { token } from './tokens.ts';

// Contrast is measured, not estimated (spec §6.7, R8). WCAG 2.x: 4.5:1 for text, 7:1 for body ink.
const root = new URL('../', import.meta.url);
const css = readFileSync(new URL('src/styles/global.css', root), 'utf8');
const dark = (name: string): string => token(name, 'dark');

test('the contrast function matches a known reference', () => {
  assert.ok(Math.abs(contrast('#ffffff', '#0b57d0') - 6.4) < 0.05, String(contrast('#ffffff', '#0b57d0')));
  assert.equal(Math.round(contrast('#000000', '#ffffff') * 100) / 100, 21);
  assert.equal(contrast('#777777', '#777777'), 1);
});

const pairs: [string, string, number][] = [
  ['ink', 'paper', 7], ['ink', 'surface', 7], ['text-secondary', 'paper', 7],
  ['muted', 'paper', 4.5], ['muted', 'surface', 4.5],
  ['action', 'paper', 4.5], ['action', 'surface', 4.5],
  ['button-primary-text', 'button-primary', 4.5], ['button-primary-text', 'button-primary-hover', 7],
  ['button-secondary-text', 'button-secondary', 7], ['button-secondary-text', 'button-secondary-hover', 7],
  ['ink', 'raised', 7], ['muted', 'raised', 4.5], ['action', 'raised', 4.5],
  ['ink', 'hover', 7], ['muted', 'hover', 4.5], ['action', 'hover', 4.5], ['text-secondary', 'hover', 4.5],
  // The wordmark and headings, and text set on their black.
  ['brand', 'paper', 7], ['on-brand', 'brand', 7],
  // Menus and the course library: panels, chips and avatars on the neutral grounds; the chosen chip on black.
  ['ink', 'tint-neutral', 7], ['muted', 'tint-neutral', 4.5], ['brand', 'raised', 7],
  // Right, wrong and warning, on their washes and on the page.
  ...(['success', 'error', 'warning'] as const).flatMap((c): [string, string, number][] => [[c, `${c}-wash`, 4.5], [c, 'paper', 4.5], ['ink', `${c}-wash`, 7]]),
  ['on-photo', 'photo-ground', 7],
];
for (const [fg, bg, min] of pairs) {
  test(`--${fg} on --${bg} is at least ${min}:1`, () => {
    const ratio = contrast(token(fg), token(bg));
    assert.ok(ratio >= min, `${ratio.toFixed(2)}:1`);
  });
}

for (const [fg, bg, min] of pairs) {
  test(`dark: --${fg} on --${bg} is at least ${min}:1`, () => {
    const ratio = contrast(dark(fg), dark(bg));
    assert.ok(ratio >= min, `${ratio.toFixed(2)}:1`);
  });
}

test('dark: every surface and ink of the light theme is redefined', () => {
  for (const name of ['paper', 'surface', 'ink', 'text-secondary', 'muted', 'rule', 'rule-strong', 'brand', 'action', 'on-brand',
    'raised', 'hover', 'tint-neutral', 'success', 'success-wash', 'error', 'error-wash', 'warning', 'warning-wash']) assert.notEqual(token(name), dark(name), name);
});

// The header is solid in both themes: what scrolls beneath never shows, so its contrast is that of the tokens above.
test('the header stands on the page ground, with no transparency', () => {
  const style = readFileSync(new URL('src/components/SiteHeader.astro', root), 'utf8').split('<style>')[1]!;
  assert.match(style, /\.edu-header \{[^}]*background: var\(--background\); color: var\(--text-primary\);/);
  assert.doesNotMatch(style, /backdrop-filter|transparent\)|opacity: 0\.\d/);
});

test('no hex colour outside :root, but the theme-color meta, which equals --paper', () => {
  const walk = (dir: string): string[] => readdirSync(new URL(dir, root)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(new URL(path, root)).isDirectory() ? walk(path) : [path];
  });
  for (const path of walk('src').filter((p) => /\.(astro|css)$/.test(p))) {
    let text = readFileSync(new URL(path, root), 'utf8');
    // Every colour is declared here and measured in tests/palette.test.ts, tests/notes/design.test.ts and above.
    if (path.endsWith('tokens.css')) continue;
    // Notes+ keeps the seven pens it had before, in its two blocks, pinned in tests/notes/design.test.ts.
    if (path.endsWith('/notes.css')) text = text.replace(/:root(?:\[data-notes\]|\[data-theme='dark'\]\[data-notes\]|\[data-notes\]\[data-theme='dark'\])\s*\{[\s\S]*?\n\}/g, '');
    // PCode has colours of its own, in its two blocks, measured in tests/code/colours.test.ts.
    if (path.endsWith('/pcode.css')) text = text.replace(/:root\[data-notes\]\[data-pcode\](?:\[data-theme='dark'\])? \{[\s\S]*?\n\}/g, '');
    // The museum has the colours of what it draws, in one block, measured in tests/museum/colours.test.ts.
    if (path.endsWith('/museum.css')) text = text.replace(/:root\[data-museum\] \{[\s\S]*?\n\}/, '');
    const theme = /<meta name="theme-color" content="(#[0-9a-f]{6})">/i.exec(text);
    if (theme) {
      assert.equal(theme[1]!.toLowerCase(), token('paper'), 'theme-color equals --paper');
      text = text.replace(theme[0], '');
    }
    assert.ok(!/#[0-9a-f]{3,8}\b(?![\w-])/i.test(text.replace(/href="#[^"]*"|`#\$\{[^}]*\}`|'#[a-z-]*'/g, '')), `hex colour in ${path}`);
  }
});

test('one primary action, the royal blue; words are neutral; the former wine and navy are gone', () => {
  assert.equal(token('button-primary'), '#2455d6');
  assert.equal(token('brand'), token('text-primary'), 'the name is written in the colour of the text');
  assert.ok(!/#720111|#8c1023|#5a000d|#102a56|#175cd3/i.test(css), 'the former colours are gone');
});
