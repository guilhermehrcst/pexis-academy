// The runtimes of the Code Lab: copies from node_modules, at the versions package.json pins, what the browser needs to run each
// language, to public/notes/laboratorio/runtimes/ (not in git). src/lib/code/runtimes.json (in git) holds the size and the SHA-256 of
// every file: the page refuses a file that is not that one, and so do this script and verify-dist.mjs.
//   node scripts/runtimes.mjs           writes the files; fails if one is not what runtimes.json says
//   node scripts/runtimes.mjs --write   after an update that was reviewed: writes runtimes.json too
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'public/notes/laboratorio/runtimes');
const pinned = join(root, 'src/lib/code/runtimes.json');
const need = createRequire(import.meta.url);
const pack = (name) => { let dir = dirname(need.resolve(name)); while (!existsSync(join(dir, 'package.json')) || JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name !== name) dir = dirname(dir); return { dir, version: JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version }; };
const [pyodide, wasmoon, sqljs, typescript] = ['pyodide', 'wasmoon', 'sql.js', 'typescript'].map(pack);
const own = (...names) => Buffer.from(names.map((n) => readFileSync(join(root, 'src/sandbox', n), 'utf8')).join('\n'));

/** The declarations the compiler reads: of the language and, for pages, of the browser. The rest of them is not used. */
const reach = (names) => { const seen = new Set(); const go = (n) => { if (seen.has(n)) return; seen.add(n); for (const m of readFileSync(join(typescript.dir, 'lib', n), 'utf8').matchAll(/\/\/\/ <reference lib="([^"]+)"/g)) go(`lib.${m[1]}.d.ts`); }; names.forEach(go); return [...seen]; };
const declared = (names, more = {}) => Buffer.from(JSON.stringify({ ...Object.fromEntries(names.map((n) => [n, readFileSync(join(typescript.dir, 'lib', n), 'utf8').replace(/^\/\*![\s\S]*?\*\/\s*/, '').replace(/^[ \t]*\/\*\*[\s\S]*?\*\/[ \t]*\n/gm, '')])), ...more }));
const core = reach(['lib.es2023.d.ts']);
const page = reach(['lib.dom.d.ts', 'lib.dom.iterable.d.ts']).filter((n) => !core.includes(n));
async function compiler() {
  const { minifySync } = await import('rolldown/utils').catch(() => import('rolldown/experimental'));
  const { code } = minifySync('typescript.js', readFileSync(join(typescript.dir, 'lib/typescript.js'), 'utf8'), { compress: false, mangle: true, sourcemap: false });
  return Buffer.from(code);
}
/** wasmoon gives no way to say where a program reads and writes: its streams are let in where it makes the module. */
const streams = (code) => { const at = 'preRun: (initializedModule) => {'; if (code.split(at).length !== 2) throw new Error('runtimes: wasmoon changed'); return Buffer.from(code.replace(at, `${at} Object.assign(initializedModule, globalThis.labStreams);`)); };
const from = (p, file) => readFileSync(join(p.dir, file));
// In a scope of its own: a program finds none of these names.
const box = (name, ...parts) => [name, Buffer.concat([Buffer.from('(() => {\n'), own('common.js', ...parts), Buffer.from('})();\n')])];
const parts = {
  javascript: { version: '', dir: 'javascript', files: [box('javascript.js', 'format.js', 'javascript.js')] },
  python: { version: `Pyodide ${pyodide.version}`, dir: `python-${pyodide.version}`, files: [box('python.js', 'python.js'), ...['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].map((f) => [f, from(pyodide, f)]), ['run.py', own('run.py')], ['grafico.py', own('grafico.py')]] },
  lua: { version: `wasmoon ${wasmoon.version}`, dir: `lua-${wasmoon.version}`, files: [box('lua.js', 'lua.js'), ['wasmoon.js', streams(from(wasmoon, 'dist/index.js').toString())], ['glue.wasm', from(wasmoon, 'dist/glue.wasm')], ['run.lua', own('run.lua')]] },
  sql: { version: `sql.js ${sqljs.version}`, dir: `sql-${sqljs.version}`, files: [box('sqlite.js', 'sqlite.js'), ['sql-wasm.js', from(sqljs, 'dist/sql-wasm.js')], ['sql-wasm.wasm', from(sqljs, 'dist/sql-wasm.wasm')]] },
  typescript: { version: typescript.version, dir: `typescript-${typescript.version}`, files: [box('compiler.js', 'typescript.js'), ['typescript.js', await compiler()], ['typescript-lib.json', declared(core, { 'lib.lab.d.ts': own('lab.d.ts').toString() })]] },
  // Only for the TypeScript of a page.
  browser: { version: typescript.version, dir: `typescript-${typescript.version}`, files: [['typescript-dom.json', declared(page)]] },
  web: { version: '', dir: 'web', files: [['preview.js', Buffer.from(own('preview.js').toString().replace('/*FORMAT*/', () => own('format.js').toString()))]] },
};
const made = {};
const wrong = [];
const before = existsSync(pinned) ? JSON.parse(readFileSync(pinned, 'utf8')) : {};
rmSync(out, { recursive: true, force: true });
for (const [name, { version, dir, files }] of Object.entries(parts)) {
  const listed = [];
  for (const [file, bytes] of files) {
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    // Our own files change without a version: their address does with them.
    const mine = existsSync(join(root, 'src/sandbox', file)) || file.endsWith('.js') && !/^(wasmoon|sql-wasm|typescript)\.js$/.test(file);
    const path = `${dir}/${mine ? file.replace(/\.(\w+)$/, `.${sha256.slice(0, 8)}.$1`) : file}`;
    mkdirSync(join(out, dir), { recursive: true });
    writeFileSync(join(out, path), bytes);
    listed.push({ file, path, size: bytes.length, sha256 });
    const was = before[name]?.files.find((f) => f.file === file);
    if (was?.sha256 !== sha256) wrong.push(`${name}/${file}`);
  }
  made[name] = { version, files: listed };
}
const text = `${JSON.stringify(made, null, 1)}\n`;
if (process.argv.includes('--write')) writeFileSync(pinned, text);
else if (wrong.length || JSON.stringify(before) !== JSON.stringify(made)) { console.error(`runtimes: not what src/lib/code/runtimes.json says: ${wrong.join(', ') || 'the list of files'}. If the change was meant and reviewed: node scripts/runtimes.mjs --write`); process.exit(1); }
const total = (n) => made[n].files.reduce((sum, f) => sum + f.size, 0) / 1048576;
console.log(`runtimes: ${Object.keys(made).map((n) => `${n} ${total(n).toFixed(1)} MB`).join(', ')}; ${readdirSync(out).length} folders`);
