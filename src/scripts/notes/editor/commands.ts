// What can be done to the blocks of a document. Pure over the editor's state: no screen here.
import { Fragment, type Node as PMNode, type NodeType } from 'prosemirror-model';
import { NodeSelection, Selection, TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state';
import { newId } from '../../../lib/notes/model.ts';
import { schema, type Tone } from '../../../lib/notes/schema.ts';
import { msg } from '../../../i18n/words/editor.ts';

const N = schema.nodes as Record<string, NodeType>;
export const para = (content?: Fragment | PMNode): PMNode => N['paragraph']!.create(null, content);

/** The blocks of the first level that the selection touches. */
export function blocksOf(state: EditorState): { from: number; to: number; first: number; last: number } {
  const { $from, $to } = state.selection;
  const first = $from.depth ? $from.index(0) : state.doc.childAfter($from.pos).index;
  const last = $to.depth ? $to.index(0) : Math.max(first, state.doc.childBefore($to.pos).index);
  let from = 0;
  for (let i = 0; i < first; i++) from += state.doc.child(i).nodeSize;
  let to = from;
  for (let i = first; i <= last; i++) to += state.doc.child(i).nodeSize;
  return { from, to, first, last };
}
export const startOf = (doc: PMNode, index: number): number => { let at = 0; for (let i = 0; i < index; i++) at += doc.child(i).nodeSize; return at; };

/** Alt and an arrow: the item inside its list; at its end, or anywhere else, the whole block. */
export const move = (by: -1 | 1): Command => (state, dispatch) => {
  const { $from, $to } = state.selection;
  const swap = (parent: PMNode, start: number, first: number, last: number): boolean => {
    const other = by < 0 ? first - 1 : last + 1;
    if (other < 0 || other >= parent.childCount) return false;
    let from = start;
    for (let i = 0; i < first; i++) from += parent.child(i).nodeSize;
    let to = from;
    for (let i = first; i <= last; i++) to += parent.child(i).nodeSize;
    const node = parent.child(other);
    // It is the neighbour that goes to the other side, so what is selected stays selected.
    const tr = by < 0 ? state.tr.insert(to, node).delete(from - node.nodeSize, from) : state.tr.delete(to, to + node.nodeSize).insert(from, node);
    dispatch?.(tr.scrollIntoView());
    return true;
  };
  for (let d = $from.sharedDepth($to.pos); d > 1; d--) {
    const parent = $from.node(d - 1);
    if (/_item$/.test($from.node(d).type.name) && swap(parent, $from.start(d - 1), $from.index(d - 1), $from.index(d - 1))) return true;
    if (/_list$/.test($from.node(d).type.name) && swap($from.node(d), $from.start(d), $from.index(d), $to.index(d))) return true;
  }
  const { first, last } = blocksOf(state);
  return swap(state.doc, 0, first, last);
};
/** Takes the blocks from first to last to before the block at `to`. */
export function moveTo(state: EditorState, first: number, last: number, to: number): Transaction | null {
  if (to >= first && to <= last + 1) return null;
  const [a, b] = [startOf(state.doc, first), startOf(state.doc, last + 1)];
  const slice = state.doc.slice(a, b);
  const tr = state.tr;
  const target = startOf(state.doc, to);
  tr.delete(a, b);
  const at = tr.mapping.map(target);
  tr.insert(at, slice.content);
  return tr.setSelection(Selection.near(tr.doc.resolve(at + 1)));
}
export const duplicate: Command = (state, dispatch) => {
  const { from, to } = blocksOf(state);
  if (dispatch) { const tr = state.tr.insert(to, state.doc.slice(from, to).content); dispatch(tr.setSelection(Selection.near(tr.doc.resolve(to + 1))).scrollIntoView()); }
  return true;
};
export const remove: Command = (state, dispatch) => {
  const { from, to } = blocksOf(state);
  if (dispatch) {
    const tr = to - from === state.doc.content.size ? state.tr.replaceWith(from, to, para()) : state.tr.delete(from, to);
    dispatch(tr.setSelection(Selection.near(tr.doc.resolve(Math.min(from, tr.doc.content.size)), from > 0 ? -1 : 1)).scrollIntoView());
  }
  return true;
};
/** Escape: from the letters to the block. Again: back to the letters. */
export const selectBlock: Command = (state, dispatch) => {
  const { from } = blocksOf(state);
  if (state.selection instanceof NodeSelection) return false;
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, from)));
  return true;
};

export type Kind = 'paragraph' | 'h1' | 'h2' | 'h3' | 'bullet_list' | 'ordered_list' | 'task_list' | 'blockquote' | 'callout' | 'details' | 'code_block';
export const KIND_NAMES: Readonly<Record<Kind, string>> = { paragraph: msg('commands.texto'), h1: msg('commands.titulo'), h2: msg('commands.subtitulo'), h3: msg('commands.tituloMenor'), bullet_list: msg('commands.lista'), ordered_list: msg('commands.listaNumerada'), task_list: msg('commands.listaDeTarefas'), blockquote: msg('commands.citacao'), callout: msg('commands.destaque'), details: msg('commands.secaoRecolhivel'), code_block: msg('commands.codigo') };
export function kindOf(node: PMNode): Kind | null {
  const name = node.type.name === 'heading' ? `h${node.attrs['level']}` : node.type.name;
  return name in KIND_NAMES ? name as Kind : null;
}
/** Every run of text inside a block, in order. Atoms (a formula, an image) are kept as they are. */
function lines(node: PMNode): (Fragment | PMNode)[] {
  if (node.isTextblock) {
    if (!node.type.spec.code) return [node.content];
    return node.textContent.split('\n').map((l) => (l ? Fragment.from(schema.text(l)) : Fragment.empty));
  }
  if (node.isAtom || node.type.name === 'table' || node.type.name === 'divider') return [node];
  const out: (Fragment | PMNode)[] = [];
  node.forEach((c) => { out.push(...lines(c)); });
  return out;
}
const LISTS = ['bullet_list', 'ordered_list', 'task_list'];
/** The same list with other marks, its levels kept. */
function relist(node: PMNode, type: string): PMNode {
  const items: PMNode[] = [];
  node.forEach((item) => { const inside: PMNode[] = []; item.forEach((c) => { inside.push(LISTS.includes(c.type.name) ? relist(c, type) : c); }); items.push(N[type === 'task_list' ? 'task_item' : 'list_item']!.create({ id: item.attrs['id'] }, inside)); });
  return N[type]!.create({ id: node.attrs['id'] }, items);
}
export function make(kind: Kind, parts: (Fragment | PMNode)[], tone: Tone = 'note'): PMNode[] {
  const texts = parts.map((p) => (p instanceof Fragment ? para(p) : p));
  if (LISTS.includes(kind)) {
    const item = N[kind === 'task_list' ? 'task_item' : 'list_item']!;
    const items = parts.map((p) => (p instanceof Fragment ? item.create(null, para(p)) : item.create(null, [para(), p])));
    return [N[kind]!.create(null, items)];
  }
  if (kind === 'blockquote') return [N['blockquote']!.create(null, texts)];
  if (kind === 'callout') return [N['callout']!.create({ tone }, texts)];
  if (kind === 'details') { const [head, ...rest] = parts; return [N['details']!.create({ open: true }, [N['summary']!.create(null, head instanceof Fragment ? head : undefined), ...(head instanceof Fragment || !head ? [] : [head]), ...(rest.length ? rest.map((p) => (p instanceof Fragment ? para(p) : p)) : [para()])])]; }
  if (kind === 'code_block') {
    const text = parts.filter((p): p is Fragment => p instanceof Fragment).map((f) => f.textBetween(0, f.size, '', (leaf) => (leaf.type.name === 'hard_break' ? '\n' : String(leaf.attrs['tex'] ?? leaf.attrs['title'] ?? '')))).join('\n');
    return [N['code_block']!.create(null, text ? schema.text(text) : undefined), ...parts.filter((p): p is PMNode => !(p instanceof Fragment))];
  }
  const level = /^h([123])$/.exec(kind);
  return parts.map((p) => (p instanceof Fragment ? (level ? N['heading']!.create({ level: Number(level[1]) }, p) : para(p)) : p));
}
export const turnInto = (kind: Kind, tone: Tone = 'note'): Command => (state, dispatch) => {
  const { from, to, first, last } = blocksOf(state);
  const nodes: PMNode[] = [];
  let run: (Fragment | PMNode)[] = [];
  const flush = () => { if (run.length) nodes.push(...make(kind, run, tone)); run = []; };
  for (let i = first; i <= last; i++) {
    const node = state.doc.child(i);
    if (LISTS.includes(kind) && LISTS.includes(node.type.name)) { flush(); nodes.push(relist(node, kind)); } else run.push(...lines(node));
  }
  flush();
  // Quotes and boxes hold handwriting and tables too; what an atom alone cannot become stays itself.
  if (first === last && state.doc.child(first).isAtom) return false;
  if (dispatch) {
    // The caret stays on its letter: counted from the end, in letters, whatever wraps them now.
    const after = state.doc.textBetween(state.selection.$to.pos, to, '\n').replace(/\n/g, '').length;
    const tr = state.tr.replaceWith(from, to, nodes);
    const size = nodes.reduce((n, x) => n + x.nodeSize, 0);
    let left = after;
    let at = from + 1;
    tr.doc.nodesBetween(from, from + size, () => true);
    let found = -1;
    const spots: [number, number][] = [];
    tr.doc.nodesBetween(from, from + size, (n, pos) => { if (n.isTextblock) spots.push([pos + 1, n.content.size]); });
    for (const [start, length] of spots.reverse()) { if (left <= length) { found = start + length - left; break; } left -= length; }
    if (found >= 0) at = found;
    dispatch(tr.setSelection(TextSelection.between(tr.doc.resolve(at), tr.doc.resolve(at))).scrollIntoView());
  }
  return true;
};

/** A new block: in the place of an empty paragraph, or after the block of the caret. */
export function insert(state: EditorState, nodes: PMNode[]): Transaction {
  const { $from, empty } = state.selection;
  const here = empty && $from.parent.type.name === 'paragraph' && !$from.parent.content.size;
  const tr = state.tr;
  const inTable = Array.from({ length: $from.depth }, (_, i) => $from.node(i + 1)).some((n) => n.type.name === 'table');
  let from: number;
  if (here && !inTable && $from.node(-1).canReplaceWith($from.index(-1), $from.index(-1) + 1, nodes[0]!.type)) { from = $from.before(); tr.replaceWith(from, $from.after(), nodes); }
  else { from = blocksOf(state).to; tr.insert(from, nodes); }
  const end = from + nodes.reduce((n, x) => n + x.nodeSize, 0);
  // After something that is not written in, there is always a line to go on.
  if (nodes.at(-1)!.isAtom && !tr.doc.resolve(end).nodeAfter) tr.insert(end, para());
  const spot = Selection.findFrom(tr.doc.resolve(nodes[0]!.isAtom ? end : from), 1, true);
  return (spot ? tr.setSelection(spot) : tr).scrollIntoView();
}
export const table = (rows = 3, cols = 3): PMNode => N['table']!.create(null, Array.from({ length: rows }, (_, r) => N['table_row']!.create(null, Array.from({ length: cols }, () => N[r ? 'table_cell' : 'table_header']!.create(null, para())))));
export const ink = (use: 'write' | 'draw'): PMNode => N['ink']!.create({ surface: newId(), use, height: use === 'draw' ? 360 : 320, paper: use === 'draw' ? 'plain' : 'ruled' });
