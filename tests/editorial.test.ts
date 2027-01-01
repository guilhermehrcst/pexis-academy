import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { EXHIBITIONS, objectOf } from '../src/lib/museum/exhibitions.ts';
import { WORKS } from '../src/lib/library/works.ts';

// The voice of the titles of the museum and of the library (src/styles/editorial.css), and the shape of a thumbnail (src/styles/global.css).
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const under = (dir: string): string[] => readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true }).map((f) => `${dir}/${String(f).replaceAll('\\', '/')}`).filter((f) => /\.(astro|css|ts)$/.test(f));
const css = read('src/styles/newsreader.css');
const ranges = (text: string) => [...text.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(([, a, b]) => [parseInt(a!, 16), parseInt(b ?? a!, 16)] as const);

test('the font cut for the titles has every letter they are written with', () => {
  const has = ranges(/unicode-range: ([^;]+);/.exec(css)![1]!);
  const words = [
    ...EXHIBITIONS.flatMap((e) => [...e.sections.map((s) => s.title), ...e.moments.map((m) => m.when), ...e.objects.map((id) => objectOf(id).title)]),
    ...WORKS.map((w) => w.title), ...Object.values(JSON.parse(read('src/locales/pt-BR/museum.json')) as Record<string, string>), ...Object.values(JSON.parse(read('src/locales/pt-BR/library.json')) as Record<string, string>),
    'áàâãéêíóôõúüç ÁÀÂÃÉÊÍÓÔÕÚÜÇ ñ ª º – — “ ” ‘ ’ …',
  ].join('');
  const missing = [...new Set(words)].filter((c) => !has.some(([a, b]) => c.codePointAt(0)! >= a && c.codePointAt(0)! <= b));
  assert.deepEqual(missing.filter((c) => !/[²³₀-₉→\n]/.test(c)), []);
  // The list of the script that cuts it is this one.
  const script = read('scripts/newsreader-titles.py').match(/^LETTERS = .*$/m)![0];
  const cut = [...script.matchAll(/range\(0x([0-9A-F]+), 0x([0-9A-F]+)\)|0x([0-9A-F]+)/g)].map(([, a, b, one]) => (one ? [parseInt(one, 16), parseInt(one, 16)] : [parseInt(a!, 16), parseInt(b!, 16) - 1]));
  assert.deepEqual(cut, has.map((r) => [...r]));
  assert.ok(statSync(new URL('../src/assets/fonts/newsreader-titles.woff2', import.meta.url)).size < 70 * 1024);
  assert.match(css, /font-display: swap/);
});

test('there is one Newsreader: nothing brings the whole file of the package', () => {
  for (const f of under('src')) assert.doesNotMatch(read(f).replace(/\/\*[\s\S]*?\*\//g, ''), /fontsource-variable\/newsreader|Newsreader Variable/, f);
  assert.match(read('src/styles/global.css'), /--serif: 'Newsreader', 'Newsreader Fallback'/);
  // Once in a page: a face declared twice is loaded by one of the two, and a browser says that the other never came.
  assert.deepEqual(under('src').filter((f) => /@font-face[^}]*Newsreader'|newsreader\.css'/.test(read(f))).sort(), ['src/layouts/Base.astro', 'src/pages/biblioteca/index.astro', 'src/styles/newsreader.css']);
});

test('only the museum and the library take it', () => {
  const users = under('src').filter((f) => /editorial\.css'|class="editorial-heading"/.test(read(f)));
  const places = ['src/pages/biblioteca/index.astro', 'src/pages/museu/index.astro'];
  assert.deepEqual(users.filter((f) => !f.startsWith('src/components/museum/')).sort(), places);
  assert.ok(users.length > places.length);
  for (const f of ['src/layouts/Learn.astro', 'src/layouts/Notes.astro', 'src/layouts/Home.astro', 'src/pages/code/index.astro', 'src/pages/cursos/assistir.astro']) assert.doesNotMatch(read(f), /fontsource-variable\/newsreader/, f);
});

test('a thumbnail has one shape, said once', () => {
  const global = read('src/styles/global.css');
  assert.equal(/--thumb-radius: ([^;]+);/.exec(global)![1], 'var(--radius-md)');
  assert.equal(/--radius-md: ([^;]+);/.exec(read('src/styles/tokens.css'))![1], '8px');
  assert.match(global, /\.video-thumbnail \{ aspect-ratio: 16 \/ 9; border-radius: var\(--thumb-radius\); overflow: hidden; \}/);
  for (const f of ['VideoCover', 'CourseThumb', 'HomeCourseFeature', 'learn/TrailCard', 'home/Pinned']) {
    const text = read(`src/components/${f}.astro`);
    assert.match(text, /video-thumbnail/, f);
    assert.doesNotMatch(text, /\.(cover|thumb|screen) \{[^}]*(border-radius|aspect-ratio|box-shadow)/, `${f} says it again`);
  }
});

test('the interface has one face: nothing names, brings or draws with the one before', () => {
  assert.deepEqual(under('src').filter((f) => /geist/i.test(read(f))), []);
  assert.doesNotMatch(read('package.json'), /geist/);
  // Every page waits for the Latin letters, so they come cut, and from one place.
  assert.deepEqual(under('src').filter((f) => /google-sans-flex-latin-opsz|google-sans-flex\/opsz\.css/.test(read(f))), []);
  assert.ok(statSync(new URL('../src/assets/fonts/google-sans-flex-ui.woff2', import.meta.url)).size < 80 * 1024);
});
