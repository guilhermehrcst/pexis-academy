// The header of Paulex Edu, read from its source and its model. The built HTML is checked by scripts/verify-dist.mjs, and what
// it does in a browser by tests/e2e/notes.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { headerMenus, menuOf } from '../src/lib/global-nav.ts';
import { canonicalPaths, preparingPaths, routes } from '../src/lib/routes.ts';
import { ACADEMIC_SUBJECTS, PATH_ORDER } from '../src/lib/taxonomy.ts';
import { publishedTracks } from '../src/lib/tech-tracks.ts';

const header = readFileSync(new URL('../src/components/SiteHeader.astro', import.meta.url), 'utf8');
const css = header.slice(header.indexOf('<style>'));
const menus = headerMenus();
const hrefs = menus.flatMap((menu) => [...menu.places.flatMap((place) => [place.href, ...(place.inside ?? []).map((i) => i.href)]), menu.all?.href]).filter((href): href is string => !!href);

test('one link home, with the symbol and the name; four menus; the search; the way into Notes+', () => {
  assert.equal((header.match(/href=\{routes\.home\}/g) ?? []).length, 1);
  assert.match(header, /<a class="brand" href=\{routes\.home\} aria-label=\{c\['header\.home'\]\}[^>]*><BrandMark \/><\/a>/);
  assert.deepEqual(menus.map((menu) => menu.id), ['courses', 'subjects', 'tracks', 'resources']);
  assert.match(header, /<a class="open" href=\{routes\.notes\}/);
  assert.doesNotMatch(header, /login|entrar|sign.?in|conta\b/i, 'no account exists');
});

test('the menus lead to pages that exist, and lose none of the paths, subjects and tracks', () => {
  const pages = new Set<string>([...canonicalPaths(), ...preparingPaths(), routes.home, routes.search]);
  for (const href of hrefs) assert.ok(pages.has(href.replace(/[?#].*$/, '')) || href.startsWith('/notes/'), href);
  for (const path of PATH_ORDER) assert.ok(hrefs.includes(routes.objective(path)), path);
  for (const subject of ACADEMIC_SUBJECTS) assert.ok(hrefs.includes(routes.subject(subject)), subject);
  assert.equal(menus.find((menu) => menu.id === 'tracks')!.places.length, publishedTracks().length + 3, 'the tracks and the guides of ENEM, UERJ and the entrance exams');
  for (const menu of menus) { const own = menu.places.flatMap((place) => [place.href, ...(place.inside ?? []).map((i) => i.href)]).filter(Boolean); assert.equal(new Set(own).size, own.length, `${menu.id} offers a place twice`); }
});

test('the menu of the page one is on is marked', () => {
  assert.equal(menuOf(routes.courses), 'courses');
  assert.equal(menuOf(routes.subject('fisica')), 'subjects');
  assert.equal(menuOf(routes.home), null);
});

test('the menus are native, so they open without a script, and the script comes from one file', () => {
  assert.equal((header.match(/<script\b/g) ?? []).length, 1);
  assert.match(header, /<details data-menu=\{menu\.id\}>\s*<summary/);
  assert.match(css, /html:not\(\[data-theme\]\)\) \.nav \{ position: static;/, 'without a script the narrow navigation is part of the page');
});

test('the measures of the brief: height, width, order, radius and press', () => {
  assert.match(css, /--bar: 68px;/);
  assert.match(css, /position: sticky; top: 0; z-index: 100;/);
  assert.match(css, /max-width: 100rem;/);
  assert.match(css, /\.open \{[^}]*border-radius: 10px;[^}]*background: var\(--button-primary\);/);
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
