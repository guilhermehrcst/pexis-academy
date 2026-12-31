import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checked, docOf, fromMarkdown, fromNote, lettersOfDoc, lettersOfNote, toHtml, toMarkdown, toText, type Drawers } from '../../src/lib/notes/convert.ts';
import { readDoc, safeHref } from '../../src/lib/notes/schema.ts';
import { BLOCK_TYPES, readNote, type Note } from '../../src/lib/notes/notes.ts';
import type { DocNode } from '../../src/lib/notes/model.ts';

const node = (md: string, wrap = false) => { const n = checked(docOf(fromMarkdown(md, wrap))); assert.ok(n, md); return n!; };
const shape = (n: DocNode): unknown => n.type === 'text' ? [n.text, ...(n.marks ?? []).map((m) => m.type)].join('|') : [n.type, ...(n.content ?? []).map(shape)];
const draw: Drawers = { math: (t) => `<math>${t}</math>`, ink: () => '<svg></svg>', image: () => '<img>', graph: () => '<svg></svg>' };

test('a page of the first Notes+ becomes a valid document with every letter, id and mark', () => {
  const blocks = BLOCK_TYPES.map((t, i) => ({ id: `b${i}`, t, text: t === 'math' ? 'x = raiz(16)/2' : `texto ${t}\n<b>linha</b>`, ...(t === 'todo' ? { done: true } : {}) }));
  blocks.push({ id: 'x1', t: 'ul', text: 'um' }, { id: 'x2', t: 'ul', text: 'dois' }, { id: 'x3', t: 'p', text: '' });
  const note: Note = { version: 1, id: 'n', title: 'T', lesson: 'funcoes', createdAt: 1, updatedAt: 2, blocks };
  assert.ok(readNote(JSON.stringify(note)));
  const doc = fromNote(note);
  assert.ok(readDoc(doc));
  assert.equal(lettersOfDoc(doc), lettersOfNote(note));
  const ids: unknown[] = [];
  const collect = (n: DocNode) => { if (n.attrs?.['id']) ids.push(n.attrs['id']); n.content?.forEach(collect); };
  collect(doc);
  assert.equal(new Set(ids).size, ids.length);
  for (const b of blocks) assert.ok(ids.includes(b.id), b.id);
  assert.equal(doc.content!.filter((n) => n.type === 'bullet_list').at(-1)!.content!.length, 2, 'neighbours are one list');
  assert.match(JSON.stringify(doc), /"done":true/);
});

test('a formula too long for a formula stays whole, as code', () => {
  const note: Note = { version: 1, id: 'n', title: '', lesson: null, createdAt: 1, updatedAt: 2, blocks: [{ id: 'a', t: 'math', text: 'x'.repeat(9000) }] };
  assert.equal(lettersOfDoc(fromNote(note)).length, 9000);
  assert.ok(readDoc(fromNote(note)));
});

test('Markdown is read block by block', () => {
  assert.deepEqual(shape(node('## Um\n### Dois\n- a\n  - b\n- c\n\n1. x\n2. y\n\n- [x] feito\n- [ ] falta\n\n> cita\n\n---\n\n```python\nx = 1\n\ny\n```\n$$x^2$$').toJSON() as DocNode), ['doc', ['heading', 'Um'], ['heading', 'Dois'],
    ['bullet_list', ['list_item', ['paragraph', 'a'], ['bullet_list', ['list_item', ['paragraph', 'b']]]], ['list_item', ['paragraph', 'c']]],
    ['ordered_list', ['list_item', ['paragraph', 'x']], ['list_item', ['paragraph', 'y']]],
    ['task_list', ['task_item', ['paragraph', 'feito']], ['task_item', ['paragraph', 'falta']]], ['blockquote', ['paragraph', 'cita']], ['divider'], ['code_block', 'x = 1\n\ny'], ['math_block']]);
});

test('Markdown is read letter by letter', () => {
  const inline = (md: string) => (shape(node(md).toJSON() as DocNode) as [string, [string, ...unknown[]]])[1].slice(1);
  assert.deepEqual(inline('a **b *c* d** `e*f` ~~g~~ ==h== [i](https://x.org/a) $x_1$ fim'), ['a ', 'b |bold', 'c|bold|italic', ' d|bold', ' ', 'e*f|code', ' ', 'g|strike', ' ', 'h|highlight', ' ', 'i|link', ' ', ['math'], ' fim']);
  assert.deepEqual(inline('2 * 3 * 4'), ['2 * 3 * 4']);
  assert.deepEqual(inline('nome_de_coisa e R$ 5 ou R$ 6'), ['nome_de_coisa e R$ 5 ou R$ 6']);
  assert.deepEqual(inline('\\*não\\*'), ['*não*']);
  assert.deepEqual(inline('[x](javascript:alert(1))'), ['x)']);
});

test('what is written comes back from Markdown the same', () => {
  const source = '## Título com *ênfase*\n\nTexto **forte**, `co*de` e $\\frac{1}{2}$.\n\n- um\n- dois\n  1. dentro\n  2. outro\n\n- [x] feito\n- [ ] falta\n\n> cita\n>\n> outra\n\n> [!TIP]\n> ideia\n\n<details>\n<summary>Ver</summary>\n\ncorpo\n\n</details>\n\n```js\na`b\n```\n\n$$\nx^2\n$$\n\n| a | b |\n| --- | --- |\n| 1 | 2\\|3 |\n\n---\n';
  const first = node(source);
  const again = node(toMarkdown(first));
  const strip = (n: DocNode): unknown => ({ t: n.type, x: n.text, m: n.marks, a: Object.fromEntries(Object.entries(n.attrs ?? {}).filter(([k]) => k !== 'id')), c: n.content?.map(strip) });
  assert.deepEqual(strip(again.toJSON() as DocNode), strip(first.toJSON() as DocNode));
});

test('text that looks like a mark is not one after going out and in', () => {
  for (const text of ['# não é título', '- não é lista', '1. não é item', '> não é citação', '*a* _b_ `c` [d](e) $f$ ==g==', '<u>x</u>', '| a | b |']) {
    const doc = readDoc(docOf([{ type: 'paragraph', attrs: { id: 'a' }, content: [{ type: 'text', text }] }]))!;
    const back = node(toMarkdown(doc));
    assert.equal(back.childCount, 1, text);
    assert.equal(back.firstChild!.type.name, 'paragraph', text);
    assert.equal(back.textContent, text);
  }
});

test('hostile Markdown and hostile text never become markup', () => {
  const doc = node('<img src=x onerror=alert(1)>\n\n<script>alert(1)</script>\n\n[a](javascript:alert(1)) [b](data:text/html,x)\n\n![p](https://evil.example/x.png)\n\n```"><script>\n</script>\n```');
  const out = toHtml(doc, '</title><script>alert(1)</script>', draw);
  assert.doesNotMatch(out, /<script|<img src|onerror=alert\(1\)>|javascript:[^<]*"/);
  assert.doesNotMatch(out, /evil\.example/);
  assert.match(out, /default-src 'none'/);
});

test('a file wrapped at a column joins its lines; pasted lines stay lines', () => {
  assert.equal(node('uma linha\nque continua', true).childCount, 1);
  assert.equal(node('uma linha\noutra').childCount, 2);
  assert.equal(toText(node('uma linha\nque continua', true)), 'uma linha que continua');
});

test('the reader never hangs or fails on noise', () => {
  const pieces = ['*', '**', '_', '`', '```', '$', '$$', '[', '](', ')', '|', '\n', '- ', '1. ', '> ', '#', ' ', 'a', '<details>', '</details>', '==', '~~', '\\', '- [x] '];
  let seed = 7;
  const next = () => (seed = (seed * 48271) % 2147483647);
  for (let i = 0; i < 1500; i++) node(Array.from({ length: next() % 40 }, () => pieces[next() % pieces.length]).join(''));
  const start = Date.now();
  node('*'.repeat(3000)); node('['.repeat(3000)); node('> '.repeat(500)); node('`'.repeat(3000)); node('$a'.repeat(1500));
  assert.ok(Date.now() - start < 3000, `${Date.now() - start} ms`);
});

test('a document from outside is refused when anything in it is not of the schema', () => {
  const ok = { type: 'doc', content: [{ type: 'paragraph', attrs: { id: 'a' }, content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'https://a.org/' } }] }] }] };
  assert.ok(readDoc(ok));
  const bad = (edit: (d: typeof ok) => void) => { const d = structuredClone(ok); edit(d); assert.equal(readDoc(d), null); };
  bad((d) => { d.content[0]!.content[0]!.marks[0]!.attrs.href = 'javascript:alert(1)'; });
  bad((d) => { d.content[0]!.type = 'iframe'; });
  bad((d) => { d.content[0]!.attrs.id = '"><img>'; });
  bad((d) => { d.content = []; });
  assert.equal(readDoc(null), null);
  assert.equal(safeHref('  https://a.org  '), 'https://a.org/');
  for (const v of ['javascript:1', 'JAVASCRIPT:1', 'data:text/html,1', '//a.org', 'file:///etc', '', 7]) assert.equal(safeHref(v), null, String(v));
});
