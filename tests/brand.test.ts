import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { token } from './tokens.ts';

// The Paulex Edu identity (src/assets/brand/manifest.json): the owner's symbol, three connected neurons, and the name in type.
// Every file is checked against the manifest, so a hand-edited or stale one fails here even if it looks right.
const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root));
const text = (path: string) => read(path).toString();
const manifest = JSON.parse(text('src/assets/brand/manifest.json')) as { brand: string; ink: string; inkOnDark: string; ground: string; primary: string; sha256: Record<string, string> };
const points = (svg: string) => [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1]!);

test('every brand file is exactly the one recorded in the manifest', () => {
  assert.deepEqual(Object.keys(manifest.sha256).sort(), ['public/apple-touch-icon.png', ...['apple-touch-icon.png', 'favicon-32.png', 'favicon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].map((f) => `public/code/${f}`),
    'public/favicon-32.png', 'public/favicon.svg', 'public/icon-192.png', 'public/icon-512.png', 'src/assets/brand/paulex-edu.svg', 'src/assets/brand/pcode.svg']);
  for (const [path, hash] of Object.entries(manifest.sha256)) {
    assert.ok(existsSync(new URL(path, root)), `${path} exists`);
    assert.equal(createHash('sha256').update(read(path)).digest('hex'), hash, `${path} matches the manifest`);
  }
});

test('the tokens are the identity recorded in the manifest', () => {
  assert.equal(manifest.brand, 'Paulex Edu');
  assert.equal(token('ink'), manifest.ink);
  assert.equal(token('paper'), manifest.ground);
  assert.equal(token('button-primary'), manifest.primary);
});

test('the symbol has one geometry: the file of the owner, on the pages and in the icon of the tab', () => {
  const own = points(text('src/assets/brand/paulex-edu.svg'));
  assert.ok(own.length > 0);
  assert.deepEqual(points(text('src/components/NeuralMark.astro')), own);
  assert.deepEqual(points(text('public/favicon.svg')), own);
  const mark = text('src/components/NeuralMark.astro');
  assert.match(mark, /currentColor/);
  assert.doesNotMatch(mark, /#[0-9a-f]{3,8}\b|gradient|filter|data-turns|<animate/i, 'one colour, no effect, never mirrored, never moving');
});

test('PCode has a symbol of its own, one geometry too, and it is not the one of Paulex Edu', () => {
  const own = points(text('src/assets/brand/pcode.svg'));
  assert.ok(own.length > 0);
  assert.deepEqual(points(text('src/components/PCodeMark.astro')), own);
  assert.deepEqual(points(text('public/code/favicon.svg')), own);
  assert.notDeepEqual(own, points(text('src/assets/brand/paulex-edu.svg')));
  assert.doesNotMatch(text('src/assets/brand/pcode.svg') + text('src/components/PCodeMark.astro'), /gradient|filter|<animate|<circle|<rect/i, 'no effect, nothing behind it');
});

test('the former artwork is gone from the site', () => {
  for (const gone of ['src/assets/brand/lockup-white.png', 'src/assets/brand/symbol-white.png', 'src/assets/brand/source', 'src/assets/brand/paulex-mascot.png', 'scripts/brand-assets.mjs']) {
    assert.ok(!existsSync(new URL(gone, root)), `${gone} is gone`);
  }
});

test('the page shell links the icons; the header and the footer carry the brand; Notes+ keeps its own', () => {
  const head = text('src/components/Head.astro');
  for (const layout of ['Base', 'Notes', 'Home']) assert.match(text(`src/layouts/${layout}.astro`), /<Head \{title\} \{description\}/, layout);
  for (const icon of ['/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png']) assert.ok(head.includes(`href={\`\${icons}${icon}\`}`), icon);
  assert.match(head, /const icons = kind === 'code' \? '\/code' : '';/, 'the ones of PCode are for PCode');
  for (const shell of ['src/components/SiteHeader.astro', 'src/components/SiteFooter.astro']) assert.match(text(shell), /<(BrandMark|NeuralMark)\b/, shell);
  assert.match(text('src/components/BrandMark.astro'), /<NeuralMark \/><span>Paulex Edu<\/span>/);
  assert.match(text('src/layouts/Notes.astro'), /class="nt-mark/);
});

test('the marks of the providers say the size their files have', () => {
  const text = readFileSync(new URL('../src/lib/providers.ts', import.meta.url), 'utf8');
  const files = Object.fromEntries([...text.matchAll(/import (\w+) from '\.\.\/(assets\/providers\/[\w-]+\.png)'/g)].map((m) => [m[1]!, m[2]!]));
  const said = [...text.matchAll(/src: (\w+), canvas: \[(\d+), (\d+)\]/g)];
  assert.equal(said.length, 6);
  for (const [, name, w, h] of said) { const b = readFileSync(new URL(`../src/${files[name!]}`, import.meta.url)); const v = new DataView(b.buffer, b.byteOffset); assert.deepEqual([v.getUint32(16), v.getUint32(20)], [Number(w), Number(h)], name); }
});
