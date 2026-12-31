// Writes dist/notes/sw.js: what Notes+ needs to open without a connection, read from what was just built.
// Runs after `astro build` and before verify-dist.mjs, which checks the result by its own reading.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url)));
const assets = readdirSync(join(dist, '_astro'));
const pages = [];
const walk = (dir) => { for (const e of readdirSync(join(dist, dir), { withFileTypes: true })) if (e.isDirectory()) walk(`${dir}/${e.name}`); else if (e.name === 'index.html') pages.push(dir); };
walk('notes');
// Everything a page names, and everything that names in turn. Old font formats are for browsers without IndexedDB.
// The texts of another language and the faces of another script are for who reads them: words, and FACES in sw.js.
const isWords = (a) => /^words-/.test(a);
const isFace = (a) => /^noto-sans-/.test(a) || (a.endsWith('.css') && /noto-sans-[a-z]+-/.test(readFileSync(join(dist, '_astro', a), 'utf8')));
const found = new Set();
const read = (text) => { for (const a of assets) if (!found.has(a) && !/\.(ttf|woff)$/.test(a) && text.includes(a) && !isWords(a) && !isFace(a)) { found.add(a); if (/\.(js|css)$/.test(extname(a))) read(readFileSync(join(dist, '_astro', a), 'utf8')); } };
for (const p of pages) read(readFileSync(join(dist, p, 'index.html'), 'utf8'));
const isLater = (a) => /^(pdfjs|pdf\.worker|jbig2|openjpeg)/.test(a);
const own = ['theme.js', 'favicon.svg', 'favicon-32.png', 'icon-192.png', 'apple-touch-icon.png'];
for (const f of own) if (!existsSync(join(dist, f))) throw new Error(`offline: ${f} is not in dist`);
const later = [...found].filter(isLater).sort().map((a) => `../_astro/${a}`);
if (later.length !== 4) throw new Error(`offline: expected the four parts of PDF.js, found ${later.join(', ')}`);
const core = [...found].filter((a) => !isLater(a)).sort().map((a) => `../_astro/${a}`);
const words = {};
// The courses (words-…-learn) are not among the pages kept.
for (const a of assets.filter((a) => isWords(a) && !/-learn\./.test(a)).sort()) { const [, language] = /^words-(.+?)-(?:common|home|footer|courses|notes|editor|settings)\./.exec(a); (words[language] ??= []).push(`../_astro/${a}`); }
// The sheet that names the faces of a script goes with the texts of its language; the faces themselves, as a page uses them.
const FACES = { arabic: 'ar', devanagari: 'hi', jp: 'ja', kr: 'ko', sc: 'zh-Hans', tc: 'zh-Hant' };
const sheets = assets.filter((a) => a.endsWith('.css') && isFace(a)).sort();
for (const a of sheets) words[FACES[/noto-sans-([a-z]+)-/.exec(readFileSync(join(dist, '_astro', a), 'utf8'))[1]]].push(`../_astro/${a}`);
if (sheets.length !== 6) throw new Error(`offline: expected the sheets of six scripts, found ${sheets.join(', ')}`);
const at = pages.sort().map((p) => `./${p.slice('notes/'.length)}`.replace(/^\.\/$/, './') + (p === 'notes' ? '' : '/'));
// Files without a name of their content are pages too: asked for anew with each version.
const always = [...at, ...own.map((f) => `../${f}`), './manifest.webmanifest'];
const template = readFileSync(new URL('../src/offline/sw.js', import.meta.url), 'utf8');
const version = createHash('sha256').update(template).update(JSON.stringify([always, core, later, words]));
for (const p of always) version.update(readFileSync(join(dist, 'notes', p.endsWith('/') ? `${p}index.html` : p)));
const list = (l) => JSON.stringify(l);
writeFileSync(join(dist, 'notes', 'sw.js'), template.replace('__VERSION__', version.digest('hex').slice(0, 12)).replace('__PAGES__', list(always)).replace('__CORE__', list(core)).replace('__LATER__', list(later)).replace('__WORDS__', JSON.stringify(words)));
const size = (l) => Math.round(l.reduce((n, p) => n + readFileSync(join(dist, 'notes', p.endsWith('/') ? `${p}index.html` : p)).length, 0) / 1024);
console.log(`offline: ${pages.length} pages and ${core.length} files (${size([...always, ...core])} KB) kept at the first visit, ${later.length} more (${size(later)} KB) with the first PDF, ${Object.keys(words).length} languages beside pt-BR when chosen`);
