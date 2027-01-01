// Writes dist/notes/sw.js and dist/code/sw.js: what Notes+ and PCode need to open without a connection, read from what was just built.
// Runs after `astro build` and before verify-dist.mjs, which checks the result by its own reading.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url)));
const assets = readdirSync(join(dist, '_astro'));
const text = (path) => readFileSync(join(dist, path), 'utf8');
// Everything a page names, and everything that names in turn. Old font formats are for browsers without IndexedDB.
function named(pages) {
  const found = new Set();
  const read = (t) => { for (const a of assets) if (!found.has(a) && !/\.(ttf|woff)$/.test(a) && t.includes(a)) { found.add(a); if (/\.(js|css)$/.test(extname(a))) read(text(`_astro/${a}`)); } };
  for (const p of pages) read(text(`${p}/index.html`));
  return [...found];
}
// What runs each language: the files src/lib/code/runtimes.json names, one group for each.
const runtimes = Object.values(JSON.parse(readFileSync(new URL('../src/lib/code/runtimes.json', import.meta.url), 'utf8'))).map((r) => r.files.map((f) => `./runtimes/${f.path}`));
for (const path of runtimes.flat()) if (!existsSync(join(dist, 'code', path))) throw new Error(`offline: ${path} is not in dist (node scripts/runtimes.mjs)`);
const isLater = (a) => /^(pdfjs|pdf\.worker|jbig2|openjpeg)/.test(a);
const template = readFileSync(new URL('../src/offline/sw.js', import.meta.url), 'utf8');

/** One worker for each environment that opens without a connection: its pages, and nothing of the other. */
function write(scope, pages, icons, runs) {
  const found = named(pages);
  for (const f of icons) if (!existsSync(join(dist, scope, f))) throw new Error(`offline: ${scope}/${f} is not in dist`);
  const later = found.filter(isLater).sort().map((a) => `../_astro/${a}`);
  if (later.length !== 4) throw new Error(`offline: expected the four parts of PDF.js, found ${later.join(', ')}`);
  const core = found.filter((a) => !isLater(a)).sort().map((a) => `../_astro/${a}`);
  const at = pages.map((p) => (p === scope ? './' : `./${p.slice(scope.length + 1)}/`));
  // Files without a name of their content are pages too: asked for anew with each version.
  const always = [...at, ...icons, './manifest.webmanifest'];
  const bytes = (p) => readFileSync(join(dist, scope, p.endsWith('/') ? `${p}index.html` : p));
  const version = createHash('sha256').update(template).update(JSON.stringify([always, core, later, runs]));
  for (const p of always) version.update(bytes(p));
  const parts = { VERSION: version.digest('hex').slice(0, 12), PREFIX: `paulex-${scope}-`, PAGES: always, CORE: core, LATER: later, RUNTIMES: runs };
  writeFileSync(join(dist, scope, 'sw.js'), Object.entries(parts).reduce((t, [k, v]) => t.replace(`__${k}__`, typeof v === 'string' ? v : JSON.stringify(v)), template));
  const size = (l) => Math.round(l.reduce((n, p) => n + bytes(p).length, 0) / 1024);
  console.log(`offline ${scope}: ${pages.length} pages and ${core.length} files (${size([...always, ...core])} KB) kept at the first visit, ${later.length} more (${size(later)} KB) with the first PDF, ${runs.length} runtimes (${size(runs.flat())} KB) as each is used`);
}
const pages = [];
// The old address of PCode only leads to the new one.
const walk = (dir) => { for (const e of readdirSync(join(dist, dir), { withFileTypes: true })) if (e.isDirectory()) { if (`${dir}/${e.name}` !== 'notes/code') walk(`${dir}/${e.name}`); } else if (e.name === 'index.html') pages.push(dir); };
walk('notes');
const icons = ['favicon.svg', 'favicon-32.png', 'icon-192.png', 'apple-touch-icon.png'];
write('notes', pages.sort(), ['../theme.js', ...icons.map((f) => `../${f}`)], []);
write('code', ['code'], ['../theme.js', ...icons.map((f) => `./${f}`)], runtimes);
