// The header of Paulex Edu, read from its source and its model. The built HTML is checked by scripts/verify-dist.mjs, and what
// it does in a browser by tests/e2e/notes.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const header = readFileSync(new URL('../src/components/SiteHeader.astro', import.meta.url), 'utf8');
const css = header.slice(header.indexOf('<style>'));

test('one link home, with the symbol and the name; the four environments; the search; the way into Notes+', () => {
  assert.equal((header.match(/href=\{routes\.home\}/g) ?? []).length, 1);
  assert.match(header, /<a class="brand" href=\{routes\.home\} aria-label=\{c\['header\.home'\]\}[^>]*><BrandMark \/><\/a>/);
  assert.match(header, /headerDoors\(\)/, 'what tests/global-nav.test.ts checks, once');
  assert.match(header, /<a class="open" href=\{routes\.notes\}/);
  assert.doesNotMatch(header, /login|entrar|sign.?in|conta\b/i, 'no account exists');
});

test('an environment is one link: it opens without a script, and the script comes from one file', () => {
  assert.equal((header.match(/<script\b/g) ?? []).length, 1);
  assert.match(header, /<a class="door"[^>]*href=\{door\.href\}/);
  assert.doesNotMatch(header, /data-menu=/);
  assert.match(css, /html:not\(\[data-theme\]\)\) \.nav \{ position: static;/, 'without a script the narrow navigation is part of the page');
});

test('the measures of the brief: height, width, order, radius and press', () => {
  assert.match(css, /--bar: 68px;/);
  assert.match(readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8'), /--radius-control: 10px;/);
  assert.match(css, /position: sticky; top: 0; z-index: 100;/);
  assert.match(css, /max-width: 100rem;/);
  assert.match(css, /\.open \{[^}]*border-radius: var\(--radius-control\);[^}]*background: var\(--button-primary\);/);
  assert.match(css, /\.open:active \{ transform: scale\(0\.98\); \}/);
  // The line that appears on scroll is there from the start, transparent: nothing moves.
  assert.match(css, /border-bottom: 1px solid transparent;/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});

test('colours and type come from the tokens; motion is for who accepts it', () => {
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(css, /font-family: (?!var\()/);
  assert.doesNotMatch(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*$/, ''), /animation:/);
});
