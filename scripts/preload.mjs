// The pages whose first thing to see is drawn by their script (what their address asks for, a video, the student's own pages) name at once every module their script needs, so that they
// come together and not one after the other. Runs after `astro build` and before offline.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(process.argv[2] ?? fileURLToPath(new URL('../dist/', import.meta.url)));
/** What a module imports without waiting; `import('…')` is for later and stays so. */
const needs = (file) => [...readFileSync(join(dist, '_astro', file), 'utf8').matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([^"']+\.js)["']/g)].map(([, f]) => f);

for (const page of ['biblioteca', 'museu', 'cursos/assistir', 'notes/anotacoes']) {
  const path = join(dist, page, 'index.html');
  const html = readFileSync(path, 'utf8');
  const own = [...html.matchAll(/<script type="module" src="\/_astro\/([^"]+)">/g)].map(([, f]) => f);
  const all = new Set(own);
  for (const f of all) for (const n of needs(f)) all.add(n);
  if (!own.length || all.size === own.length) throw new Error(`preload: /${page}/ names no module, or none that needs another`);
  writeFileSync(path, html.replace('</head>', () => `${[...all].map((f) => `<link rel="modulepreload" href="/_astro/${f}">`).join('')}</head>`));
  console.log(`preload: /${page}/ names ${all.size} modules`);
}
