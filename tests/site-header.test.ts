// The header (Global Navigation V1.3, Paulex Edu), read from its source: the identity (the mascot alone, linked home,
// a white sticky bar with a hairline, sans navigation, the paths centred), the six paths as buttons that open native popovers, a compact Menu of native
// <details>, search as a named icon, and one small progressive script that only places the popovers under their
// buttons. The built HTML is checked by scripts/verify-dist.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const header = readFileSync(new URL('../src/components/SiteHeader.astro', import.meta.url), 'utf8');
const css = header.slice(header.indexOf('<style>'));

test('the identity: the mascot alone linked home, on a white sticky bar with a hairline; the paths centred', () => {
  assert.match(header, /import BrandMark from '\.\/BrandMark\.astro'/);
  // No visible name: the link's own label names it for assistive tech ("Paulex Edu, página inicial").
  assert.match(header, /<a class="brand" href=\{routes\.home\} aria-label=\{n\.home\}[^>]*data-brand>\s*<BrandMark iconOnly \/>/);
  assert.doesNotMatch(header, /assets\/brand\/|lockup/, 'no former artwork');
  assert.match(css, /\.site-header \{[^}]*position: sticky;[^}]*background: var\(--paper\);[^}]*border-bottom: 1px solid var\(--rule\);/);
  // Wide screens: the six in the centre of the bar, search (the last item of the same list) at its right edge.
  assert.match(css, /\.bar \{ display: grid; grid-template-columns: minmax\(max-content, 1fr\) repeat\(6, auto\) minmax\(max-content, 1fr\);/);
  assert.match(css, /\.top > li:last-child \{ justify-self: end; \}/);
  // Interactions are the primary blue; the current path is ink with a blue hairline.
  assert.match(css, /\.trigger:hover, \.link:hover \{ background: var\(--tint-brand\); color: var\(--action\); \}/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'colours come from the tokens only');
  assert.doesNotMatch(css, /font-family: (?!var\()/, 'type comes from the tokens only');
  assert.doesNotMatch(css, /prefers-color-scheme|data-theme/, 'one theme');
});

test('the glass: frosted only where the blur exists, solid paper otherwise and on request', () => {
  // The solid rule comes first and stands alone: the safe state for every engine.
  assert.match(css, /@supports \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\) \{\s*\.site-header \{\s*background: color-mix\(in srgb, var\(--paper\) \d+%, transparent\);\s*-webkit-backdrop-filter: saturate\(180%\) blur\(20px\);\s*backdrop-filter: saturate\(180%\) blur\(20px\);/);
  assert.ok(css.indexOf('background: var(--paper);') < css.indexOf('backdrop-filter'), 'the paper fallback precedes the glass');
  // Reduced transparency is an opt-out query, never `not (...)`: an engine that does not know it keeps the glass.
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\) \{\s*\.site-header \{ background: var\(--paper\); -webkit-backdrop-filter: none; backdrop-filter: none; \}/);
  assert.doesNotMatch(css, /@media not \(prefers-reduced-transparency/);
  // No decoration: no gradient and no shadow on the bar.
  assert.doesNotMatch(css, /\.site-header \{[^}]*(gradient|box-shadow)/);
});

test('six buttons open six popovers; the menus come from the catalogue model, never typed', () => {
  // The menus work natively; the one script only places them (src/scripts/menu-placement.ts, tested apart).
  assert.equal((header.match(/<script\b/g) ?? []).length, 1);
  assert.match(header, /<script>\s*import '\.\.\/scripts\/menu-placement';\s*<\/script>/);
  assert.match(header, /const menus = globalNav\(\);/);
  assert.match(header, /<button\s+type="button"\s+class:list=\{\['trigger'[^>]*popovertarget=\{`menu-\$\{menu\.id\}`\}/);
  assert.match(header, /<div class="panel" id=\{`menu-\$\{menu\.id\}`\} popover /);
  // A kind with nothing published is a paragraph that says so, never a link.
  assert.equal((header.match(/\{entry\.href \? \(\s*<a class="entry" href=\{entry\.href\}/g) ?? []).length, 2);
  assert.equal((header.match(/<p class="entry empty" data-entry=\{entry\.type\}>/g) ?? []).length, 2);
  assert.equal((header.match(/<span class="state" data-entry-state>\{t\.preparing\.label\}<\/span>/g) ?? []).length, 2);
});

test('the compact menu: a <details> sheet, the six paths as an accordion of <details>', () => {
  assert.match(header, /<details class="mobile" data-menu="mobile">/);
  assert.match(header, /<details class="sheet-path" name="caminho" data-menu=\{`mobile-\$\{menu\.id\}`\}/);
  // At 320px (the reflow width) the button keeps its name for assistive tech and only its icon for sight.
  assert.match(header, /<span class="menu-label">\{n\.menu\}<\/span><\/summary>/);
  assert.match(css, /@media \(max-width: 359px\) \{\s*\.mobile > summary \{[^}]*width: 44px;[^}]*\}\s*\.menu-label \{ position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset\(50%\);/);
  // Clear of a notch and of the home indicator.
  assert.match(css, /env\(safe-area-inset-left\)/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});

test('search is a magnifying glass with a name for assistive tech, at every width', () => {
  assert.equal((header.match(/<MagnifyingGlassIcon width=\{20\} height=\{20\} \/><span class="sr-only">\{n\.search\}<\/span>/g) ?? []).length, 2);
  assert.match(css, /\.search \{[^}]*min-width: 44px;/);
});

test('one line from 1024px where popovers exist; else the Menu button (the safe state)', () => {
  assert.match(css, /@media \(min-width: 1024px\) \{\s*@supports selector\(:popover-open\) \{\s*\.desktop \{ display: block; \}\s*\.compact \{ display: none; \}/);
  assert.match(css, /\.desktop \{ display: none; \}/);
  assert.match(css, /\.trigger, \.link, \.mobile > summary \{[^}]*min-height: 44px;[^}]*white-space: nowrap;/);
  // A selector a browser does not know drops its whole rule: :popover-open never shares one.
  for (const rule of css.match(/[^{}]*:popover-open[^{}]*\{/g) ?? []) assert.doesNotMatch(rule, /,\s*(?![^()]*\))/, rule);
});

test('the areas navigation and the header never offer the same place twice', () => {
  // The libraries are areas of the product (AreaNav.astro), on every page at every width.
  assert.doesNotMatch(header, /href=\{routes\.(courses|materials)\}/);
  const areas = readFileSync(new URL('../src/components/AreaNav.astro', import.meta.url), 'utf8');
  for (const route of ['home', 'notes', 'courses', 'materials', 'challenges']) assert.match(areas, new RegExp(`href: routes\\.${route},`), route);
  // On a phone it is a tab bar at the bottom, and the page and the menu sheet keep clear of it.
  assert.match(areas, /@media \(max-width: 767px\) \{\s*\.areas \{ position: fixed; inset: auto 0 0 0;/);
  assert.match(areas, /:global\(body\) \{ padding-bottom: calc\(58px \+ env\(safe-area-inset-bottom\)\); \}/);
  assert.match(css, /@media \(max-width: 767px\) \{\s*\.sheet \{ max-height: calc\(100dvh - 65px - 58px - env\(safe-area-inset-bottom\)\); \}/);
});

test('the mascot stands alone only while it exists: the brand link is never empty', () => {
  const mark = readFileSync(new URL('../src/components/BrandMark.astro', import.meta.url), 'utf8');
  assert.match(mark, /\{!\(iconOnly && mascot\) && <span class="name">/);
  assert.match(mark, /<Image class="mascot" src=\{mascot\} alt="" /, 'decorative: the link carries the name');
  assert.match(readFileSync(new URL('../src/i18n/pt.ts', import.meta.url), 'utf8'), /home: 'Paulex Edu, página inicial'/);
  assert.match(readFileSync(new URL('../src/components/SiteFooter.astro', import.meta.url), 'utf8'), /<BrandMark size="footer" \/>/, 'the footer keeps the wordmark');
});
