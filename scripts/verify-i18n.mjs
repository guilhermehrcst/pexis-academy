// After the build: every text of the interface has a key in src/locales/pt-BR, or says it is not to be translated.
// Fails with the page, the place and the text. How to mend each: docs/i18n.md.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogue, mark } from '../src/i18n/mark.ts';
import { NAMES } from '../src/i18n/names.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const locale = join(root, 'src/locales/pt-BR');
const texts = catalogue(Object.fromEntries(readdirSync(locale).map((file) => [file.slice(0, -5), JSON.parse(readFileSync(join(locale, file), 'utf8'))])), NAMES);
const pages = readdirSync(dist, { recursive: true }).filter((file) => file.endsWith('.html')).map((file) => join(dist, file));
const missing = new Map();
let marked = 0;
for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  if (html.includes('http-equiv="refresh"')) continue;
  const page = `/${relative(dist, file).split(sep).join('/').replace(/index\.html$/, '')}`;
  if (/<!--t:|\sdata-t='/.test(html)) marked += 1;
  else missing.set(`${page}: no key was left on this page`, 1);
  for (const m of mark(html, page, texts).missing) missing.set(`${m.page} ${m.where}: ${m.text}`, 1);
}
if (missing.size) {
  console.error(`Texts of the interface without a key in src/locales/pt-BR (${missing.size}):\n${[...missing.keys()].map((m) => `  ${m}`).join('\n')}`);
  process.exit(1);
}
console.log(`verify-i18n: ${marked} pages, every text of the interface has a key.`);
