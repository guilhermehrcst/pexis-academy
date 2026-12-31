// The document of the editor. Everything that enters it (typing, pasting, importing, restoring) goes through
// this schema: what is not here does not exist, so markup, scripts and outside addresses have no way in.
import { Schema, type Attrs, type DOMOutputSpec, type MarkSpec, type Node as PMNode, type NodeSpec } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';
import { COLOR_NAMES, COLORS, isId, PAPER_TONES, PAPERS, SPACING } from './model.ts';
import { msg } from '../../i18n/words/editor.ts';

/** Colours by name: each theme gives them its own legible value (notes.css). */
export { COLOR_NAMES, COLORS };
export const TONES = { note: msg('schema.nota'), idea: msg('schema.ideia'), warn: msg('schema.atencao') } as const;
export type Tone = keyof typeof TONES;

/** Where a link may lead. Everything else (javascript:, data:, relative) is not a link. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  const v = value.trim();
  if (/^#[a-z0-9-]{1,64}$/.test(v)) return v;
  try { const u = new URL(v); return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : null; } catch { return null; }
}

/** Two ways to write a formula: LaTeX, told by its signs, or the short notation of the lessons: 3/4, raiz(16). */
export const syntaxOf = (tex: string): 'latex' | 'simple' => (/[\\{}&~#$'"]|_\w/.test(tex) ? 'latex' : 'simple');

const idAttr = { default: null, validate: (v: unknown) => { if (v !== null && !isId(v)) throw new RangeError('id'); } };
const text = (max: number, fallback = '') => ({ default: fallback, validate: (v: unknown) => { if (typeof v !== 'string' || v.length > max) throw new RangeError('text'); } });
const among = (list: readonly string[], fallback: string) => ({ default: fallback, validate: (v: unknown) => { if (!list.includes(v as string)) throw new RangeError(`not one of ${list.join()}`); } });
const number = (min: number, max: number, fallback: number) => ({ default: fallback, validate: (v: unknown) => { if (typeof v !== 'number' || !(v >= min && v <= max)) throw new RangeError('number'); } });
const flag = { default: false, validate: 'boolean' };
const ref = { validate: (v: unknown) => { if (!isId(v)) throw new RangeError('reference'); } };

const data = (el: HTMLElement, name: string) => el.getAttribute(`data-${name}`);
const num = (el: HTMLElement, name: string, min: number, max: number, fallback: number) => { const v = Number(data(el, name) ?? NaN); return v >= min && v <= max ? v : fallback; };
/** A block that is one thing: written to and read from its data attributes. */
function thing(name: string, attrs: Attrs, read: (el: HTMLElement) => Attrs | false, show: (node: PMNode) => string, inline = false): NodeSpec {
  return {
    group: inline ? 'inline' : 'block', inline, atom: true, draggable: false, attrs: inline ? attrs : { id: idAttr, ...attrs },
    parseDOM: [{ tag: `${inline ? 'span' : 'div'}[data-block="${name}"]`, getAttrs: read }],
    toDOM: (node): DOMOutputSpec => [inline ? 'span' : 'div', { 'data-block': name, ...Object.fromEntries(Object.entries(node.attrs).filter(([k, v]) => k !== 'id' && v !== null).map(([k, v]) => [`data-${k}`, typeof v === 'object' ? JSON.stringify(v) : String(v)])) }, show(node)],
  };
}
const idOf = (el: HTMLElement, name: string) => { const v = data(el, name); return isId(v) ? v : null; };

export interface Graph { exprs: string[]; x: [number, number]; y: [number, number]; tone?: 'brand' }
/** tone: a graph made since the palette of tokens.css has its colours; one without it keeps those it was made with. */
export function isGraph(v: unknown): v is Graph {
  const range = (r: unknown) => Array.isArray(r) && r.length === 2 && r.every((n) => typeof n === 'number' && Math.abs(n) <= 1e6) && r[1] - r[0] > 1e-6;
  return typeof v === 'object' && v !== null && 'exprs' in v && Array.isArray(v.exprs) && v.exprs.length <= 6 && v.exprs.every((e) => typeof e === 'string' && e.length <= 200) && 'x' in v && range(v.x) && 'y' in v && range(v.y) && (!('tone' in v) || v.tone === 'brand');
}
export const FIRST_GRAPH: Graph = { exprs: ['x^2 - 2'], x: [-6, 6], y: [-4, 4], tone: 'brand' };

const nodes: Record<string, NodeSpec> = {
  doc: { content: 'block+' },
  paragraph: { group: 'block', content: 'inline*', attrs: { id: idAttr }, parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] },
  heading: { group: 'block', content: 'inline*', defining: true, attrs: { id: idAttr, level: number(1, 3, 1) }, parseDOM: [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: Math.min(3, n) } })), toDOM: (n) => [`h${n.attrs['level']}`, 0] },
  bullet_list: { group: 'block', content: 'list_item+', attrs: { id: idAttr }, parseDOM: [{ tag: 'ul' }], toDOM: () => ['ul', 0] },
  ordered_list: { group: 'block', content: 'list_item+', attrs: { id: idAttr, order: number(0, 1e6, 1) }, parseDOM: [{ tag: 'ol', getAttrs: (el) => ({ order: el.hasAttribute('start') ? Math.max(0, Math.min(1e6, Number(el.getAttribute('start')) || 1)) : 1 }) }], toDOM: (n) => (n.attrs['order'] === 1 ? ['ol', 0] : ['ol', { start: n.attrs['order'] }, 0]) },
  list_item: { content: 'paragraph block*', defining: true, attrs: { id: idAttr }, parseDOM: [{ tag: 'li' }], toDOM: () => ['li', 0] },
  task_list: { group: 'block', content: 'task_item+', attrs: { id: idAttr }, parseDOM: [{ tag: 'ul[data-tasks]', priority: 60 }], toDOM: () => ['ul', { 'data-tasks': '' }, 0] },
  task_item: { content: 'paragraph block*', defining: true, attrs: { id: idAttr, done: flag }, parseDOM: [{ tag: 'li[data-done]', priority: 60, getAttrs: (el) => ({ done: data(el, 'done') === 'true' }) }], toDOM: (n) => ['li', { 'data-done': String(n.attrs['done']) }, 0] },
  blockquote: { group: 'block', content: 'block+', defining: true, attrs: { id: idAttr }, parseDOM: [{ tag: 'blockquote' }], toDOM: () => ['blockquote', 0] },
  callout: { group: 'block', content: 'block+', defining: true, attrs: { id: idAttr, tone: among(Object.keys(TONES), 'note') }, parseDOM: [{ tag: 'aside', getAttrs: (el) => ({ tone: (data(el, 'tone') ?? '') in TONES ? data(el, 'tone') : 'note' }) }], toDOM: (n) => ['aside', { 'data-tone': n.attrs['tone'] }, 0] },
  details: { group: 'block', content: 'summary block+', defining: true, isolating: true, attrs: { id: idAttr, open: { default: true, validate: 'boolean' } }, parseDOM: [{ tag: 'details', getAttrs: (el) => ({ open: el.hasAttribute('open') }) }], toDOM: (n) => ['details', n.attrs['open'] ? { open: '' } : {}, 0] },
  summary: { content: 'inline*', defining: true, parseDOM: [{ tag: 'summary' }], toDOM: () => ['summary', 0] },
  code_block: { group: 'block', content: 'text*', marks: '', code: true, defining: true, attrs: { id: idAttr, lang: text(20) }, parseDOM: [{ tag: 'pre', preserveWhitespace: 'full', getAttrs: (el) => ({ lang: /language-([\w+#-]{1,20})/.exec(el.querySelector('code')?.className ?? '')?.[1] ?? data(el, 'lang')?.slice(0, 20) ?? '' }) }], toDOM: (n) => ['pre', { 'data-lang': n.attrs['lang'] }, ['code', 0]] },
  divider: { group: 'block', attrs: { id: idAttr }, parseDOM: [{ tag: 'hr' }], toDOM: () => ['hr'] },
  math_block: thing('formula', { tex: text(5000), syntax: among(['latex', 'simple'], 'latex') }, (el) => ({ tex: (data(el, 'tex') ?? '').slice(0, 5000), syntax: data(el, 'syntax') === 'simple' ? 'simple' : 'latex' }), (n) => `$$${n.attrs['tex']}$$`),
  image: thing('imagem', { file: ref, alt: text(500), width: number(10, 100, 100) }, (el) => (idOf(el, 'file') ? { file: idOf(el, 'file'), alt: (data(el, 'alt') ?? '').slice(0, 500), width: num(el, 'width', 10, 100, 100) } : false), (n) => n.attrs['alt']),
  attachment: thing('arquivo', { file: ref, name: text(200) }, (el) => (idOf(el, 'file') ? { file: idOf(el, 'file'), name: (data(el, 'name') ?? '').slice(0, 200) } : false), (n) => n.attrs['name']),
  pdf: thing('pdf', { file: ref, name: text(200), surface: ref }, (el) => (idOf(el, 'file') && idOf(el, 'surface') ? { file: idOf(el, 'file'), name: (data(el, 'name') ?? '').slice(0, 200), surface: idOf(el, 'surface') } : false), (n) => n.attrs['name']),
  ink: thing('tinta', { surface: ref, use: among(['write', 'draw'], 'write'), height: number(80, 6000, 320), paper: among(PAPERS, 'ruled'), spacing: number(SPACING.min, SPACING.max, SPACING.normal), tone: among(PAPER_TONES, 'auto') },
    (el) => (idOf(el, 'surface') ? { surface: idOf(el, 'surface'), use: data(el, 'use') === 'draw' ? 'draw' : 'write', height: num(el, 'height', 80, 6000, 320), paper: (PAPERS as readonly unknown[]).includes(data(el, 'paper')) ? data(el, 'paper') : 'ruled', spacing: num(el, 'spacing', SPACING.min, SPACING.max, SPACING.normal), tone: (PAPER_TONES as readonly unknown[]).includes(data(el, 'tone')) ? data(el, 'tone') : 'auto' } : false), (n) => (n.attrs['use'] === 'draw' ? `[${msg('open.desenho').toLocaleLowerCase()}]` : msg('schema.escritaAMao'))),
  graph: thing('grafico', { graph: { default: FIRST_GRAPH, validate: (v: unknown) => { if (!isGraph(v)) throw new RangeError('graph'); } } }, (el) => { try { const g: unknown = JSON.parse(data(el, 'graph') ?? ''); return isGraph(g) ? { graph: g } : false; } catch { return false; } }, (n) => (n.attrs['graph'] as Graph).exprs.map((e) => `y = ${e}`).join('; ')),
  // Cells hold paragraphs: a table inside a table, or handwriting inside a cell, is not worth its confusion.
  ...tableNodes({ tableGroup: 'block', cellContent: 'paragraph+', cellAttributes: {} }),
  text: { group: 'inline' },
  math: thing('conta', { tex: text(2000), syntax: among(['latex', 'simple'], 'latex') }, (el) => ({ tex: (data(el, 'tex') ?? '').slice(0, 2000), syntax: data(el, 'syntax') === 'simple' ? 'simple' : 'latex' }), (n) => `$${n.attrs['tex']}$`, true),
  page: thing('pagina', { page: ref, title: text(200) }, (el) => (idOf(el, 'page') ? { page: idOf(el, 'page'), title: (data(el, 'title') ?? '').slice(0, 200) } : false), (n) => n.attrs['title'] || msg('schema.pagina'), true),
  hard_break: { group: 'inline', inline: true, selectable: false, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'], leafText: () => '\n' },
};
nodes['table'] = { ...nodes['table']!, attrs: { id: idAttr } };

const colored = (name: string): MarkSpec => ({ attrs: { color: among(COLORS, 'blue') }, parseDOM: [{ tag: `span[data-${name}]`, getAttrs: (el) => ((COLORS as readonly unknown[]).includes(data(el, name)) ? { color: data(el, name) } : false) }], toDOM: (m) => ['span', { [`data-${name}`]: m.attrs['color'] }, 0] });
const marks: Record<string, MarkSpec> = {
  link: { attrs: { href: { validate: (v: unknown) => { if (safeHref(v) !== v) throw new RangeError('href'); } } }, inclusive: false, parseDOM: [{ tag: 'a[href]', getAttrs: (el) => { const href = safeHref(el.getAttribute('href')); return href ? { href } : false; } }], toDOM: (m) => ['a', { href: m.attrs['href'], rel: 'noopener noreferrer', target: '_blank' }, 0] },
  bold: { parseDOM: [{ tag: 'strong' }, { tag: 'b', getAttrs: (el) => (el.style.fontWeight === 'normal' ? false : null) }, { style: 'font-weight', getAttrs: (v) => (/^(bold(er)?|[6-9]\d\d)$/.test(v) ? null : false) }], toDOM: () => ['strong', 0] },
  italic: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM: () => ['em', 0] },
  underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
  strike: { parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }], toDOM: () => ['s', 0] },
  color: colored('color'),
  highlight: { ...colored('mark'), parseDOM: [...colored('mark').parseDOM!, { tag: 'mark', attrs: { color: 'yellow' } }] },
  code: { excludes: 'bold italic underline strike color highlight', parseDOM: [{ tag: 'code' }], toDOM: () => ['code', 0] },
};

export const schema = new Schema({ nodes, marks });

/** A stored or received document, or null when it is not one: unknown blocks, wrong nesting, bad attributes. */
export function readDoc(json: unknown): PMNode | null {
  try { const node = schema.nodeFromJSON(json); node.check(); return node.type.name === 'doc' ? node : null; } catch { return null; }
}
