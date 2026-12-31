// JavaScript of more than one file. Read with the grammar of the editor, never run here: which files each one asks for, in what
// order they go, and where the loops are.
import { parser } from '@lezer/javascript';
import { cleanPath, join, parentOf } from './project.ts';

const JS = parser;
const TS = parser.configure({ dialect: 'ts' });
export interface Import { from: number; to: number; path: string }
export interface Module { path: string; text: string; imports: Import[] }
export class LinkError extends Error {
  readonly why: 'missing' | 'package' | 'outside' | 'cycle' | 'dynamic'; readonly path: string; readonly line: number; readonly what: string;
  constructor(why: LinkError['why'], path: string, line: number, what: string) { super(`${why}: ${what}`); this.why = why; this.path = path; this.line = line; this.what = what; }
}
const lineAt = (text: string, at: number): number => text.slice(0, at).split('\n').length;

/** The names of other files in a text, with their quotes. */
export function importsOf(text: string): { from: number; to: number; spec: string; dynamic: boolean }[] {
  const found: { from: number; to: number; spec: string; dynamic: boolean }[] = [];
  JS.parse(text).iterate({ enter: (n) => {
    if (n.name === 'ImportDeclaration' || n.name === 'ExportDeclaration') {
      const s = n.node.getChildren('String').at(-1);
      // `export default 'text'` has a text too, but asks for nothing.
      if (s && (n.name === 'ImportDeclaration' || n.node.getChild('from'))) found.push({ from: s.from, to: s.to, spec: text.slice(s.from + 1, s.to - 1), dynamic: false });
    } else if (n.name === 'DynamicImport') {
      const s = n.node.nextSibling?.getChild('String');
      found.push(s ? { from: s.from, to: s.to, spec: text.slice(s.from + 1, s.to - 1), dynamic: true } : { from: n.from, to: n.to, spec: '', dynamic: true });
    }
  } });
  return found;
}
export function resolve(from: string, spec: string, has: (path: string) => boolean): string | null {
  const path = cleanPath(join(parentOf(from), spec));
  if (!path) return null;
  return [path, path.replace(/\.js$/, '.ts'), `${path}.js`, `${path}.ts`, `${path}/index.js`, `${path}/index.ts`].find(has) ?? null;
}
/** The files that `mains` need, each after the ones it asks for. */
export function link(files: ReadonlyMap<string, string>, mains: readonly string[]): Module[] {
  const done = new Map<string, Module>();
  const way: string[] = [];
  const visit = (path: string): void => {
    if (done.has(path)) return;
    const text = files.get(path)!;
    way.push(path);
    const imports: Import[] = [];
    for (const i of importsOf(text)) {
      const line = lineAt(text, i.from);
      if (i.dynamic && !i.spec) throw new LinkError('dynamic', path, line, 'import()');
      if (/^[a-z][a-z+.-]*:|^\/\//i.test(i.spec)) throw new LinkError('outside', path, line, i.spec);
      if (!/^\.{0,2}\//.test(i.spec)) throw new LinkError('package', path, line, i.spec);
      const to = resolve(i.spec.startsWith('/') ? '' : path, i.spec.replace(/^\//, ''), (p) => files.has(p));
      if (!to) throw new LinkError('missing', path, line, i.spec);
      if (way.includes(to)) throw new LinkError('cycle', path, line, [...way.slice(way.indexOf(to)), to].join(' → '));
      visit(to);
      imports.push({ from: i.from, to: i.to, path: to });
    }
    way.pop();
    done.set(path, { path, text, imports });
  };
  for (const m of mains) { if (!files.has(m)) throw new LinkError('missing', m, 1, m); visit(m); }
  return [...done.values()];
}

/** Each loop asks `guard` whether it goes on, on the lines it had: a page of a project is on the same thread as the editor. */
export function guardLoops(text: string, guard = '__paulex.turn'): string {
  const edits: { at: number; put: string }[] = [];
  let n = 0;
  JS.parse(text).iterate({ enter: (node) => {
    if (!/^(While|Do|For)Statement$/.test(node.name)) return;
    const name = `__volta${n++}`;
    // Before the label, when it has one: a label must be right before its loop.
    let first = node.node;
    while (first.parent?.name === 'LabeledStatement') first = first.parent;
    const body = node.name === 'DoStatement' ? node.node.firstChild?.nextSibling : node.node.lastChild;
    if (!body || body.type.isError) return;
    edits.push({ at: first.from, put: `{const ${name}=${guard}();` }, { at: body.from, put: `{${name}();` }, { at: body.to, put: '}' }, { at: first.to, put: '}' });
  } });
  // At one place, what opens goes in the order it was found (from the outside in) and what closes, from the inside out.
  const opens = edits.filter((e) => e.put !== '}').map((e, i) => ({ ...e, i }));
  const closes = edits.filter((e) => e.put === '}').map((e, i) => ({ ...e, i }));
  let out = '';
  let at = 0;
  for (const e of [...closes.map((e) => ({ ...e, k: 0 })), ...opens.map((e) => ({ ...e, k: 1 }))].sort((a, b) => a.at - b.at || a.k - b.k || a.i - b.i)) { out += text.slice(at, e.at) + e.put; at = e.at; }
  return out + text.slice(at);
}

export interface Flaw { path: string; line: number; column: number; message: string | null }
/** Where the grammar could not go on. It says where, not why. */
export function flawsOf(path: string, text: string, typed: boolean, most = 20): Flaw[] {
  const flaws: Flaw[] = [];
  (typed ? TS : JS).parse(text).iterate({ enter: (n) => { if (n.type.isError && flaws.length < most) { const before = text.slice(0, n.from).split('\n'); const f = { path, line: before.length, column: before.at(-1)!.length + 1, message: null }; if (flaws.at(-1)?.line !== f.line) flaws.push(f); } } });
  return flaws;
}
