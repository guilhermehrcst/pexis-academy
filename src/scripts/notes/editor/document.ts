// The document of a page: ProseMirror over the schema of Notes+, with a menu at "/", a bar for the letters, a
// handle for the blocks and drag, and one order of undoing for text and handwriting.
import { baseKeymap, chainCommands, createParagraphNear, exitCode, liftEmptyBlock, newlineInCode, splitBlock, toggleMark } from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { closeHistory, history, redo, undo, undoDepth } from 'prosemirror-history';
import { InputRule, inputRules, textblockTypeInputRule, undoInputRule, wrappingInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { Fragment, Slice, type MarkType, type Node as PMNode, type NodeType } from 'prosemirror-model';
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list';
import { EditorState, NodeSelection, Plugin, TextSelection, type Command } from 'prosemirror-state';
import { addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, goToNextCell, isInTable, tableEditing, toggleHeaderRow } from 'prosemirror-tables';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import { highlight } from '../../../lib/notes/code.ts';
import { fromMarkdown, looksMarked } from '../../../lib/notes/convert.ts';
import { identities } from '../../../lib/notes/ids.ts';
import { newId, type DocNode } from '../../../lib/notes/model.ts';
import { COLORS, COLOR_NAMES, readDoc, safeHref, schema, syntaxOf } from '../../../lib/notes/schema.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { appear } from '../motion.ts';
import { toast } from '../store.ts';
import { BLOCKS, editors, type MakeBlock } from './blocks.ts';
import * as cmd from './commands.ts';
import { choose, type Choice } from './insert.ts';
import { closePop, menu, pop, put, type Pop } from './pop.ts';
import type { Timeline } from './timeline.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { language } from '../../../i18n/core.ts';

const N = schema.nodes as Record<string, NodeType>;
const M = schema.marks as Record<string, MarkType>;
const touchy = matchMedia('(hover: none)');

export interface DocumentHost {
  timeline: Timeline;
  changed(): void;
  /** More to insert, given by who holds the page: files, handwriting, links to pages. */
  choices(editor: DocumentEditor): Choice[];
  blocks: Record<string, MakeBlock>;
  files(files: File[]): void;
  copySurface(from: string, to: string): void;
  openLink(href: string): void;
  /** A plain tap on a link: true when it was answered. */
  tap(href: string): boolean;
}
export interface DocumentEditor {
  view: EditorView;
  json(): DocNode;
  blank(): boolean;
  insert(nodes: PMNode[]): void;
  append(kind: 'h2' | 'paragraph', text: string): void;
  /** Finished blocks, at the end of the page. `write`: the writing goes on from there. */
  add(nodes: DocNode[], write?: boolean): void;
  replace(doc: DocNode): void;
  rename(surfaces: Map<string, string>): void;
  openInsert(from: HTMLElement): void;
  destroy(): void;
}

/* ---- Typing that turns into something. */
const markRule = (pattern: RegExp, type: MarkType, attrs?: Record<string, unknown>) => new InputRule(pattern, (state, m, from, to) => {
  const text = m[2]!;
  const start = from + m[0].indexOf(m[1]!);
  return state.tr.replaceWith(start, to, schema.text(text, [...state.doc.resolve(from).marks(), type.create(attrs)])).removeStoredMark(type);
});
const rules = inputRules({ rules: [
  textblockTypeInputRule(/^(#{1,3})\s$/, N['heading']!, (m) => ({ level: m[1]!.length })),
  wrappingInputRule(/^\s*[-*]\s$/, N['bullet_list']!),
  wrappingInputRule(/^(\d+)[.)]\s$/, N['ordered_list']!, (m) => ({ order: Number(m[1]) }), (m, node) => node.childCount + node.attrs['order'] === Number(m[1])),
  new InputRule(/^\[([ xX]?)\]\s$/, (state, m, from, to) => {
    const $from = state.doc.resolve(from);
    if ($from.parent.type.name !== 'paragraph') return null;
    const inItem = $from.depth > 2 && $from.node(-1).type.name === 'list_item';
    // "- [ ] " too: the list just made becomes one of tasks.
    if (inItem && ($from.node(-2).childCount > 1 || $from.node(-1).childCount > 1)) return null;
    const depth = inItem ? $from.depth - 2 : $from.depth;
    const list = N['task_list']!.create(null, N['task_item']!.create({ done: /x/i.test(m[1]!) }, cmd.para($from.parent.content.cut(to - $from.start()))));
    const tr = state.tr.replaceWith($from.before(depth), $from.after(depth), list);
    return tr.setSelection(TextSelection.create(tr.doc, $from.before(depth) + 3));
  }),
  wrappingInputRule(/^\s*>\s$/, N['blockquote']!),
  textblockTypeInputRule(/^```([\w+#-]*)\s$/, N['code_block']!, (m) => ({ lang: m[1] })),
  new InputRule(/^---$/, (state, _m, from) => { const $f = state.doc.resolve(from); return $f.depth === 1 ? state.tr.replaceWith($f.before(), $f.after(), [N['divider']!.create(), cmd.para()]).setSelection(TextSelection.near(state.tr.doc.resolve($f.before() + 1))) : null; }),
  new InputRule(/(?:^|[\s(])(\$([^$\s](?:[^$]*[^$\s])?)\$)$/, (state, m, from, to) => state.tr.replaceWith(from + m[0].indexOf('$'), to, N['math']!.create({ tex: m[2], syntax: syntaxOf(m[2]!) }))),
  markRule(/(?:^|[^*])(\*\*([^*\s](?:[^*]*[^*\s])?)\*\*)$/, M['bold']!),
  markRule(/(?:^|[^*\w])(\*([^*\s](?:[^*]*[^*\s])?)\*)$/, M['italic']!),
  markRule(/(?:^|[^~])(~~([^~\s](?:[^~]*[^~\s])?)~~)$/, M['strike']!),
  markRule(/(?:^|[^=])(==([^=\s](?:[^=]*[^=\s])?)==)$/, M['highlight']!, { color: 'yellow' }),
  markRule(/(?:^|[^`])(`([^`\s](?:[^`]*[^`\s])?)`)$/, M['code']!),
] });

const inItem = (name: string): Command => (state, dispatch, view) => splitListItem(N[name]!)(state, dispatch, view);
const breakLine: Command = (state, dispatch) => { dispatch?.(state.tr.replaceSelectionWith(N['hard_break']!.create()).scrollIntoView()); return true; };
/** At the start of something that is not a plain line, Backspace first makes it one. */
const plainAtStart: Command = (state, dispatch) => {
  const { $cursor } = state.selection as TextSelection;
  if (!$cursor || $cursor.parentOffset > 0) return false;
  if (['heading', 'code_block'].includes($cursor.parent.type.name)) { dispatch?.(state.tr.setNodeMarkup($cursor.before(), N['paragraph']!, { id: $cursor.parent.attrs['id'] })); return true; }
  if ($cursor.depth > 2 && /_item$/.test($cursor.node(-1).type.name) && $cursor.index(-1) === 0) return liftListItem($cursor.node(-1).type)(state, dispatch);
  return false;
};
const tick: Command = (state, dispatch) => {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) if ($from.node(d).type.name === 'task_item') { dispatch?.(state.tr.setNodeAttribute($from.before(d), 'done', !$from.node(d).attrs['done'])); return true; }
  return false;
};
const inList = (run: (type: NodeType) => Command): Command => (state, dispatch) => run(N['task_item']!)(state, dispatch) || run(N['list_item']!)(state, dispatch);
const inCode = (text: string): Command => (state, dispatch) => { if (!state.selection.$from.parent.type.spec.code) return false; dispatch?.(state.tr.insertText(text)); return true; };
/** Down from the last block when it is not a line of text: a line to go on. */
const leaveLast: Command = (state, dispatch) => {
  const { $to } = state.selection;
  const last = state.doc.lastChild!;
  if (last.type.name === 'paragraph' || cmd.blocksOf(state).last !== state.doc.childCount - 1 || (!last.isAtom && $to.pos < state.doc.content.size - ($to.depth || 0))) return false;
  if (dispatch) { const tr = state.tr.insert(state.doc.content.size, cmd.para()); dispatch(tr.setSelection(TextSelection.create(tr.doc, tr.doc.content.size - 1)).scrollIntoView()); }
  return true;
};

export const BLOCK_ITEMS = Object.keys(cmd.KIND_NAMES) as cmd.Kind[];
const KIND_ICON = { paragraph: 'text', h1: 'title', h2: 'title', h3: 'title', bullet_list: 'list', ordered_list: 'list', task_list: 'task', blockquote: 'quote', callout: 'info', details: 'fold', code_block: 'code' } as const;
const KIND_WORDS: Record<cmd.Kind, [string, string, string]> = {
  paragraph: [msg('document.umParagrafo'), 'paragrafo', ''], h1: [msg('document.abreUmaParte'), 'titulo h1 cabecalho', '#'], h2: [msg('document.umaParteDentroDeOutra'), 'h2 titulo', '##'], h3: [msg('document.oMenorDeles'), 'h3 subtitulo', '###'],
  bullet_list: [msg('document.comMarcadores'), 'lista marcadores itens', '-'], ordered_list: [msg('document.umPassoDepoisDoOutro'), 'lista numerada passos', '1.'], task_list: [msg('document.comCaixasParaMarcar'), 'checklist tarefas afazeres todo', '[]'],
  blockquote: [msg('document.oQueAlguemDisse'), 'citacao aspas', '>'], callout: [msg('document.notaIdeiaOuAtencao'), 'destaque nota aviso caixa callout', ''], details: [msg('document.abreEFecha'), 'recolhivel esconder toggle dobrar', ''], code_block: [msg('document.comCoresPorLinguagem'), 'codigo programa', '```'],
};

export function createDocument(root: HTMLElement, first: DocNode, host: DocumentHost): DocumentEditor {
  const run = (command: Command) => { const done = command(view.state, view.dispatch, view); view.focus(); return done; };

  /* ---- Letters in code, and the words of an empty line. */
  const colored: Plugin<DecorationSet> = new Plugin<DecorationSet>({
    state: {
      init: (_, state) => paint(state.doc),
      apply: (tr, old) => (tr.docChanged ? paint(tr.doc) : old),
    },
    props: { decorations(state) { return colored.getState(state); } },
  });
  function paint(doc: PMNode): DecorationSet {
    const list: Decoration[] = [];
    doc.descendants((node, pos) => {
      if (node.type.name === 'code_block') for (const r of highlight(node.textContent, node.attrs['lang'])) list.push(Decoration.inline(pos + 1 + r.from, pos + 1 + r.to, { class: `code-${r.tone}` }));
      return !node.isTextblock;
    });
    return list.length ? DecorationSet.create(doc, list) : DecorationSet.empty;
  }
  const hints = new Plugin({
    props: {
      decorations(state) {
        const { $from, empty } = state.selection;
        const list: Decoration[] = [];
        const hint = (pos: number, node: PMNode, text: string) => list.push(Decoration.node(pos, pos + node.nodeSize, { class: 'ed-empty', 'data-hint': text }));
        state.doc.descendants((node, pos, parent) => {
          if (!node.isTextblock || node.content.size) return !node.isTextblock;
          const here = empty && $from.parent === node && $from.before() === pos;
          if (node.type.name === 'heading') hint(pos, node, cmd.KIND_NAMES[`h${node.attrs['level']}` as cmd.Kind]);
          else if (node.type.name === 'summary') hint(pos, node, msg('document.tituloDaSecao'));
          else if (node.type.name === 'paragraph' && parent?.type.name === 'doc' && (here || state.doc.childCount === 1)) hint(pos, node, touchy.matches ? msg('document.escrevaOuToqueEmPara') : msg('document.escrevaOuDigiteParaInserir'));
          return false;
        });
        return DecorationSet.create(state.doc, list);
      },
    },
  });

  /* ---- "/" and the list of blocks. */
  const kinds = (): Choice[] => BLOCK_ITEMS.map((k) => ({ id: { bullet_list: 'lista', task_list: 'checklist', ordered_list: 'numerada', paragraph: 'texto', h1: 'titulo', blockquote: 'citacao', code_block: 'codigo', callout: 'destaque', details: 'recolhivel', h2: 'subtitulo', h3: 'menor' }[k], label: cmd.KIND_NAMES[k], about: KIND_WORDS[k][0], words: KIND_WORDS[k][1], hint: KIND_WORDS[k][2], icon: KIND_ICON[k], run: () => {
    const { $from, empty } = view.state.selection;
    // An empty line becomes it; after a written one comes a new one.
    if (empty && !$from.parent.content.size && $from.parent.type.name === 'paragraph') { if ($from.depth === 1) { run(cmd.turnInto(k)); return; } }
    view.dispatch(cmd.insert(view.state, cmd.make(k, [Fragment.empty])));
    view.focus();
  } }));
  const openAfter = (nodes: PMNode[]) => {
    editor.insert(nodes);
    const id = (nodes[0]!.attrs['tex'] === '' && nodes[0]!.type.name);
    if (id) queueMicrotask(() => { const el = [...view.dom.querySelectorAll('.ed-math, .ed-conta')].find((e) => (e as HTMLElement).dataset['tex'] === ''); if (el) editors.get(el)?.(); });
  };
  const choices = (): Choice[] => [
    ...kinds(),
    { id: 'formula', label: msg('document.formula'), about: msg('document.latexOu34Raiz'), words: 'formula matematica equacao latex quimica integral matriz', hint: '$$', icon: 'sigma', run: () => openAfter([N['math_block']!.create({ tex: '' })]) },
    { id: 'conta', label: msg('document.formulaNaLinha'), about: msg('document.noMeioDoTexto'), words: 'formula matematica inline conta', hint: '$x$', icon: 'sigma', run: () => { view.dispatch(view.state.tr.replaceSelectionWith(N['math']!.create({ tex: '' }))); view.focus(); queueMicrotask(() => { const el = [...view.dom.querySelectorAll('.ed-conta')].find((e) => (e as HTMLElement).dataset['tex'] === ''); if (el) editors.get(el)?.(); }); } },
    { id: 'tabela', label: msg('document.tabela'), about: msg('document.tresLinhasTresColunas'), words: 'tabela grade colunas linhas', icon: 'table', run: () => editor.insert([cmd.table()]) },
    ...host.choices(editor),
    { id: 'divisor', label: msg('document.divisor'), about: msg('document.umaLinhaEntrePartes'), words: 'divisor separador linha', hint: '---', icon: 'minus', run: () => editor.insert([N['divider']!.create()]) },
  ];
  let slash: { pop: Pop; from: number; list: Choice[]; at: number; query: string } | null = null;
  let refused = -1;
  const optionsOf = (list: Choice[], at: number, pick: (c: Choice) => void) => (list.length ? list.map((c, i) => h('button', { type: 'button', role: 'option', id: `ed-op-${i}`, tabindex: '-1', 'aria-selected': String(i === at), onpointerdown: (e: Event) => e.preventDefault(), onclick: () => pick(c) }, icon(c.icon), h('span', {}, h('strong', {}, c.label), h('small', {}, c.about)), c.hint ? h('kbd', {}, c.hint) : null)) : [h('p', { class: 'nt-muted nt-small' }, msg('document.nadaComEsseNome'))]);
  const slashAt = (state: EditorState): { from: number; query: string } | null => {
    const { $from, empty } = state.selection;
    if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code) return null;
    const m = /(?:^|\s)\/([\p{L}\d ]{0,24})$/u.exec($from.parent.textBetween(0, $from.parentOffset, '\n', '\ufffc'));
    return m ? { from: $from.pos - m[1]!.length - 1, query: m[1]! } : null;
  };
  const pickSlash = (c: Choice) => {
    const s = slash!;
    closePop();
    view.dispatch(view.state.tr.delete(s.from, view.state.selection.from));
    c.run();
  };
  function drawSlash(): void {
    if (!slash) return;
    slash.pop.el.replaceChildren(...optionsOf(slash.list, slash.at, pickSlash));
    slash.pop.place();
    slash.pop.el.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    view.dom.setAttribute('aria-activedescendant', `ed-op-${slash.at}`);
  }
  function updateSlash(typed: boolean): void {
    const now = slashAt(view.state);
    if (!now || now.from === refused) { if (!now) refused = -1; if (slash) closePop(); return; }
    if (!slash && !typed) return;
    const list = choose(choices(), now.query);
    if (!list.length && now.query.includes(' ')) { if (slash) closePop(); refused = now.from; return; }
    if (!slash) {
      const box = () => { const c = view.coordsAtPos(Math.min(now.from, view.state.doc.content.size)); return new DOMRect(c.left, c.top, 1, c.bottom - c.top); };
      const p = pop([], { box, label: msg('document.inserir'), role: 'listbox', class: 'ed-list', keep: (t) => view.dom.contains(t), onclose: () => { slash = null; view.dom.removeAttribute('aria-activedescendant'); view.dom.removeAttribute('aria-controls'); } });
      p.el.id = 'ed-insert';
      view.dom.setAttribute('aria-controls', 'ed-insert');
      slash = { pop: p, from: now.from, list, at: 0, query: now.query };
      drawSlash();
    } else if (slash.query !== now.query) { Object.assign(slash, { list, at: 0, query: now.query }); drawSlash(); }
  }
  function openInsert(from: HTMLElement): void {
    const all = choices();
    let list = all;
    let at = 0;
    const field = h('input', { type: 'search', placeholder: msg('document.procurar'), 'aria-label': msg('document.procurarOQueInserir'), role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'ed-insert', autocomplete: 'off' });
    const box = h('div', { role: 'listbox', id: 'ed-insert', 'aria-label': msg('document.inserir'), class: 'ed-list-in' });
    const pick = (c: Choice) => { p.close(); c.run(); };
    const draw = () => { box.replaceChildren(...optionsOf(list, at, pick)); field.setAttribute('aria-activedescendant', `ed-op-${at}`); box.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); };
    const p = pop([field, box], { from, label: msg('document.inserir'), class: 'ed-list' });
    field.addEventListener('input', () => { list = choose(all, field.value); at = 0; draw(); });
    field.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step && list.length) { e.preventDefault(); at = (at + step + list.length) % list.length; draw(); }
      if (e.key === 'Enter' && list[at]) { e.preventDefault(); pick(list[at]!); }
    });
    draw();
    p.place();
    // With a finger the list is enough: the keyboard would cover it.
    if (touchy.matches) p.el.focus({ preventScroll: true }); else field.focus({ preventScroll: true });
  }

  /* ---- Links. */
  function askLink(): void {
    const { from, to, empty, $from } = view.state.selection;
    const now = $from.marks().find((m) => m.type === M['link']) ?? view.state.doc.nodeAt(from)?.marks.find((m) => m.type === M['link']);
    if (empty && !now) return;
    let [a, b] = [from, to];
    if (now) view.state.doc.nodesBetween($from.start(), $from.end(), (n, pos) => { if (now.isInSet(n.marks) && pos <= to && pos + n.nodeSize >= from) { a = Math.min(a, pos); b = Math.max(b, pos + n.nodeSize); } });
    const field = h('input', { type: 'url', inputmode: 'url', placeholder: 'https://', 'aria-label': msg('document.enderecoDoLink'), autocomplete: 'off', value: String(now?.attrs['href'] ?? '') });
    const wrong = h('p', { class: 'nt-small ed-wrong', role: 'status' });
    const keep = () => {
      const typed = field.value.trim();
      const href = typed ? safeHref(typed) ?? safeHref(/^[^\s@]+@[^\s@]+\.\w+$/.test(typed) ? `mailto:${typed}` : /^[\w-]+(\.[\w-]+)+/.test(typed) ? `https://${typed}` : '') : '';
      if (href === null) { wrong.textContent = msg('document.useUmEnderecoCompletoComo'); return; }
      p.close();
      const tr = view.state.tr.removeMark(a, b, M['link']!);
      if (href) tr.addMark(a, b, M['link']!.create({ href }));
      view.dispatch(tr);
      view.focus();
    };
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); keep(); } });
    const p = pop([h('div', { class: 'nt-row' }, field, h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: keep }, msg('document.aplicar'))),
      now ? h('div', { class: 'nt-row' }, h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => { p.close(); host.openLink(now.attrs['href']); } }, msg('document.abrir')), h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => { field.value = ''; keep(); } }, msg('document.removerLink'))) : null, wrong],
    { label: msg('document.link'), class: 'ed-link', box: () => selectionBox() });
    field.focus({ preventScroll: true });
  }
  const selectionBox = (): DOMRect => { const { from, to } = view.state.selection; const [a, b] = [view.coordsAtPos(from), view.coordsAtPos(to, -1)]; const left = Math.min(a.left, b.left); return new DOMRect(left, a.top, Math.max(1, Math.abs(b.right - a.left)), b.bottom - a.top); };

  /* ---- The bar of the letters: over what is selected; with a finger, over the keyboard while writing. */
  const mark = (name: string, label: string, glyph: Node | string, hint: string) => h('button', { type: 'button', 'aria-label': label, title: `${label} (${hint})`, 'aria-pressed': 'false', 'data-mark': name, onclick: () => run(toggleMark(M[name]!)) }, glyph);
  const swatches = (type: 'color' | 'highlight', from: HTMLElement) => {
    const set = (color: string | null) => { const { from: a, to: b, empty } = view.state.selection; const tr = view.state.tr; if (empty) { if (color) tr.addStoredMark(M[type]!.create({ color })); else tr.removeStoredMark(M[type]!); } else { tr.removeMark(a, b, M[type]!); if (color) tr.addMark(a, b, M[type]!.create({ color })); } p.close(); view.dispatch(tr); view.focus(); };
    const p = pop([h('div', { class: 'ed-swatches', 'data-for': type }, h('button', { type: 'button', 'aria-label': type === 'color' ? msg('document.corDoTexto') : msg('document.semMarcaTexto'), title: type === 'color' ? msg('document.corDoTexto') : msg('document.semMarcaTexto'), 'data-none': '', onclick: () => set(null) }), COLORS.map((c) => h('button', { type: 'button', 'aria-label': COLOR_NAMES[c], title: COLOR_NAMES[c], 'data-swatch': c, onclick: () => set(c) })))], { from, label: type === 'color' ? msg('document.corDoTexto') : msg('document.marcaTexto'), above: touchy.matches });
    p.el.querySelector('button')!.focus({ preventScroll: true });
  };
  const kindButton = h('button', { type: 'button', class: 'ed-kind', 'aria-haspopup': 'menu', title: msg('document.tipoDoBloco'), onclick: () => menu(BLOCK_ITEMS.map((k) => ({ label: cmd.KIND_NAMES[k], icon: KIND_ICON[k], pressed: currentKind() === k, run: () => run(cmd.turnInto(k)) })), { from: kindButton, label: msg('document.tipoDoBloco'), above: touchy.matches }) });
  const currentKind = () => { const { doc } = view.state; const { first } = cmd.blocksOf(view.state); return first < doc.childCount ? cmd.kindOf(doc.child(first)) : null; };
  const insertButton = h('button', { type: 'button', class: 'ed-bar-insert', 'aria-label': msg('document.inserir'), onclick: () => openInsert(insertButton) }, icon('plus'));
  const colorButton = h('button', { type: 'button', 'aria-label': msg('document.corDoTexto'), title: msg('document.corDoTexto'), onclick: () => swatches('color', colorButton) }, h('span', { class: 'ed-glyph-color' }, 'A'));
  const markButton = h('button', { type: 'button', 'aria-label': msg('document.marcaTexto'), title: msg('document.marcaTexto'), onclick: () => swatches('highlight', markButton) }, icon('marker'));
  const linkButton = h('button', { type: 'button', 'aria-label': msg('document.link'), title: msg('document.link'), 'data-mark': 'link', onclick: askLink }, icon('link'));
  const mathButton = h('button', { type: 'button', 'aria-label': msg('document.formulaNaLinha'), title: msg('document.formulaNaLinha'), onclick: () => {
    const { from, to } = view.state.selection;
    const tex = view.state.doc.textBetween(from, to).trim();
    if (tex) { view.dispatch(view.state.tr.replaceSelectionWith(N['math']!.create({ tex, syntax: syntaxOf(tex) }))); view.focus(); } else choices().find((c) => c.id === 'conta')!.run();
  } }, icon('sigma'));
  const bar = h('div', { class: 'ed-bar', role: 'toolbar', 'aria-label': msg('document.formatacao'), hidden: true, onpointerdown: (e: Event) => { if (e.target !== bar) e.preventDefault(); } }, insertButton, kindButton,
    mark('bold', msg('document.negrito'), h('b', {}, 'B'), 'Ctrl B'), mark('italic', msg('document.italico'), h('i', {}, 'I'), 'Ctrl I'), mark('underline', msg('document.sublinhado'), h('u', {}, 'U'), 'Ctrl U'), mark('strike', msg('document.riscado'), h('s', {}, 'S'), 'Ctrl Shift X'), mark('code', msg('commands.codigo'), icon('code'), 'Ctrl E'), linkButton, colorButton, markButton, mathButton);
  bar.addEventListener('keydown', (e) => {
    const list = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); list[(list.indexOf(document.activeElement as HTMLButtonElement) + step + list.length) % list.length]!.focus(); }
    if (e.key === 'Escape') { e.preventDefault(); view.focus(); }
  });
  let pressing = false;
  function updateBar(): void {
    const { selection } = view.state;
    const letters = selection instanceof TextSelection && !selection.$from.parent.type.spec.code;
    const focused = view.hasFocus() || bar.contains(document.activeElement);
    const docked = touchy.matches;
    const show = focused && view.editable && letters && (docked || !selection.empty) && !pressing;
    const was = bar.hidden;
    bar.hidden = !show;
    bar.toggleAttribute('data-docked', docked);
    if (!show) return;
    kindButton.textContent = cmd.KIND_NAMES[currentKind() ?? 'paragraph'];
    for (const b of bar.querySelectorAll<HTMLElement>('[data-mark]')) {
      const type = M[b.dataset['mark']!]!;
      const { from, to, empty, $from } = selection;
      b.setAttribute('aria-pressed', String(empty ? Boolean(type.isInSet(view.state.storedMarks ?? $from.marks())) : view.state.doc.rangeHasMark(from, to, type)));
    }
    placeBar();
    if (was && !docked) appear(bar);
  }
  function placeBar(): void {
    if (bar.hidden) return;
    if (bar.hasAttribute('data-docked')) { const v = window.visualViewport; bar.style.transform = `translateY(${v ? Math.round(v.offsetTop + v.height - innerHeight) : 0}px)`; bar.style.left = bar.style.top = ''; } else { bar.style.transform = ''; put(bar, selectionBox(), true); }
  }

  /* ---- Rows and columns. */
  const tableBar = h('div', { class: 'ed-tablebar', role: 'toolbar', 'aria-label': msg('document.tabela'), hidden: true, onpointerdown: (e: Event) => e.preventDefault() },
    ...([[msg('document.linhaAbaixo'), msg('document.linha'), addRowAfter], [msg('document.colunaADireita'), msg('document.coluna'), addColumnAfter], [msg('document.apagarLinha'), msg('document.linha2'), deleteRow], [msg('document.apagarColuna'), msg('document.coluna2'), deleteColumn], [msg('document.ligarOuDesligarCabecalho'), msg('document.cabecalho'), toggleHeaderRow], [msg('document.apagarTabela'), msg('document.apagar'), deleteTable]] as [string, string, Command][]).map(([label, text, command]) => h('button', { type: 'button', 'aria-label': label, onclick: () => run(command) }, text)));

  /* ---- The handle of a block: its menu, and dragging. */
  const handle = h('button', { type: 'button', class: 'ed-handle', 'aria-label': msg('document.opcoesDoBloco'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', hidden: true });
  const line = h('div', { class: 'ed-drop', hidden: true });
  let held = -1;
  const child = (i: number) => view.dom.children[i] as HTMLElement | undefined;
  function placeHandle(): void {
    const el = held >= 0 && held < view.state.doc.childCount ? view.nodeDOM(cmd.startOf(view.state.doc, held)) as HTMLElement | null : null;
    handle.hidden = !el || !view.editable;
    if (!el || !(el instanceof HTMLElement)) return;
    const node = view.state.doc.child(held);
    const box = root.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    const height = node.isTextblock ? Math.min(own.height, parseFloat(getComputedStyle(el).lineHeight) + parseFloat(getComputedStyle(el).paddingTop) * 2) : Math.min(own.height, 44);
    handle.style.transform = `translate(0, ${Math.round(own.top - box.top + height / 2 - 20)}px)`;
    const empty = node.type.name === 'paragraph' && !node.content.size;
    if (handle.dataset['of'] !== String(empty)) { handle.dataset['of'] = String(empty); handle.replaceChildren(icon(empty ? 'plus' : 'grip')); handle.setAttribute('aria-label', empty ? msg('document.inserir') : msg('document.opcoesDoBloco')); }
  }
  const hold = (i: number) => { if (i !== held) { held = i; placeHandle(); } };
  const under = (y: number): number => { for (let i = 0; i < view.state.doc.childCount; i++) { const el = view.nodeDOM(cmd.startOf(view.state.doc, i)); if (el instanceof HTMLElement && y < el.getBoundingClientRect().bottom + 4) return i; } return view.state.doc.childCount - 1; };
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !dragging && !e.buttons) hold(under(e.clientY)); });
  const toBlock = (i: number) => { const { first, last } = cmd.blocksOf(view.state); if (i < first || i > last) { const pos = cmd.startOf(view.state.doc, i); const node = view.state.doc.child(i); view.dispatch(view.state.tr.setSelection(node.isAtom ? NodeSelection.create(view.state.doc, pos) : TextSelection.near(view.state.doc.resolve(pos + 1)))); } };
  function openHandle(): void {
    toBlock(held);
    const node = view.state.doc.child(held);
    if (handle.dataset['of'] === 'true') { openInsert(handle); return; }
    const { first, last } = cmd.blocksOf(view.state);
    menu([
      { label: msg('document.inserirAbaixo'), icon: 'plus', run: () => openInsert(handle) },
      ...(node.isAtom ? [] : [{ label: msg('document.transformarEm'), icon: 'text' as const, run: () => menu(BLOCK_ITEMS.map((k) => ({ label: cmd.KIND_NAMES[k], icon: KIND_ICON[k], pressed: cmd.kindOf(node) === k, run: () => run(cmd.turnInto(k)) })), { from: handle, label: msg('document.transformarEm2') }) }]),
      { label: msg('document.moverParaCima'), icon: 'up', hint: 'Alt ↑', disabled: first === 0, run: () => run(cmd.move(-1)), line: true },
      { label: msg('document.moverParaBaixo'), icon: 'down', hint: 'Alt ↓', disabled: last === view.state.doc.childCount - 1, run: () => run(cmd.move(1)) },
      { label: msg('document.duplicar'), icon: 'copy', hint: 'Alt Shift ↓', run: () => run(cmd.duplicate) },
      { label: msg('document.copiar'), icon: 'copy', run: () => copyBlocks() },
      { label: first === last ? msg('document.apagarBloco') : msg('document.apagarBlocos', { n: last - first + 1 }), icon: 'trash', danger: true, line: true, run: () => { run(cmd.remove); toast(msg('document.blocoApagado'), { label: msg('document.desfazer'), run: () => { host.timeline.undo(); view.focus(); } }); } },
    ], { from: handle, label: msg('document.opcoesDoBloco') });
  }
  function copyBlocks(): void {
    const { from, to } = cmd.blocksOf(view.state);
    const { dom, text } = view.serializeForClipboard(view.state.doc.slice(from, to));
    const done = () => toast(msg('document.blocoCopiado'));
    const no = () => toast(msg('document.oNavegadorNaoPermitiuCopiar'));
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) { no(); return; }
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([dom.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]).then(done, no);
  }
  let dragging = false;
  handle.addEventListener('pointerdown', (down) => {
    if (down.button) return;
    handle.setPointerCapture(down.pointerId);
    let gap = -1;
    let scroll = 0;
    const frame = root.closest<HTMLElement>('.nt-main, .ls-panel, [data-scrolls]');
    const { first, last } = (() => { const r = cmd.blocksOf(view.state); return held >= r.first && held <= r.last ? r : { first: held, last: held }; })();
    const step = () => { if (dragging && scroll) { frame?.scrollBy({ top: scroll, behavior: 'instant' }); requestAnimationFrame(step); } };
    const to = (e: PointerEvent) => {
      if (!dragging && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) return;
      if (!dragging) { dragging = true; closePop(); root.dataset['dragging'] = ''; for (let i = first; i <= last; i++) child(i)?.setAttribute('data-lifted', ''); }
      const count = view.state.doc.childCount;
      gap = count;
      for (let i = 0; i < count; i++) { const el = view.nodeDOM(cmd.startOf(view.state.doc, i)); if (el instanceof HTMLElement) { const b = el.getBoundingClientRect(); if (e.clientY < b.top + b.height / 2) { gap = i; break; } } }
      const near = view.nodeDOM(cmd.startOf(view.state.doc, Math.min(gap, count - 1))) as HTMLElement;
      const b = near.getBoundingClientRect();
      line.hidden = false;
      line.style.transform = `translateY(${Math.round((gap < count ? b.top - 3 : b.bottom + 3) - root.getBoundingClientRect().top)}px)`;
      const box = frame?.getBoundingClientRect();
      const was = scroll;
      scroll = box ? (e.clientY < box.top + 60 ? -8 : e.clientY > box.bottom - 60 ? 8 : 0) : 0;
      if (scroll && !was) requestAnimationFrame(step);
    };
    const end = (e: PointerEvent) => {
      handle.removeEventListener('pointermove', to);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      line.hidden = true;
      scroll = 0;
      delete root.dataset['dragging'];
      for (const el of view.dom.querySelectorAll('[data-lifted]')) el.removeAttribute('data-lifted');
      const was = dragging;
      // The click that ends a drag is not a click on the handle.
      setTimeout(() => { dragging = false; });
      if (was && e.type === 'pointerup' && gap >= 0) { const tr = cmd.moveTo(view.state, first, last, gap); if (tr) { view.dispatch(tr); held = cmd.blocksOf(view.state).first; placeHandle(); } view.focus(); }
    };
    handle.addEventListener('pointermove', to);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });
  handle.addEventListener('click', () => { if (!dragging) openHandle(); });

  /* ---- The editor. */
  const read = (doc: DocNode): PMNode => readDoc(doc) ?? schema.node('doc', null, [cmd.para()]);
  const time = (step: 'undo' | 'redo'): Command => () => host.timeline[step]();
  const plugins = [
    new Plugin({ props: { handleKeyDown(_v, e) {
      if (!slash) return false;
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step && slash.list.length) { slash.at = (slash.at + step + slash.list.length) % slash.list.length; drawSlash(); return true; }
      if ((e.key === 'Enter' || e.key === 'Tab') && slash.list[slash.at]) { pickSlash(slash.list[slash.at]!); return true; }
      if (e.key === 'Escape') { refused = slash.from; closePop(); return true; }
      return false;
    } } }),
    rules,
    keymap({
      'Mod-z': time('undo'), 'Mod-y': time('redo'), 'Mod-Shift-z': time('redo'),
      'Mod-b': toggleMark(M['bold']!), 'Mod-i': toggleMark(M['italic']!), 'Mod-u': toggleMark(M['underline']!), 'Mod-Shift-x': toggleMark(M['strike']!), 'Mod-e': toggleMark(M['code']!), 'Mod-Shift-h': toggleMark(M['highlight']!, { color: 'yellow' }),
      // With letters selected this is a link; with none, the search of Notes+ gets the keys.
      'Mod-k': (state) => { if (state.selection.empty) return false; askLink(); return true; },
      'Mod-Alt-0': cmd.turnInto('paragraph'), 'Mod-Alt-1': cmd.turnInto('h1'), 'Mod-Alt-2': cmd.turnInto('h2'), 'Mod-Alt-3': cmd.turnInto('h3'), 'Mod-Shift-7': cmd.turnInto('ordered_list'), 'Mod-Shift-8': cmd.turnInto('bullet_list'), 'Mod-Shift-9': cmd.turnInto('task_list'),
      'Alt-ArrowUp': cmd.move(-1), 'Alt-ArrowDown': cmd.move(1), 'Alt-Shift-ArrowDown': cmd.duplicate, 'Mod-Shift-Backspace': cmd.remove,
      'Mod-.': () => { held = cmd.blocksOf(view.state).first; placeHandle(); openHandle(); return true; },
      Escape: cmd.selectBlock,
      Enter: chainCommands((s, d, v) => { const sel = s.selection; if (sel instanceof NodeSelection && v) { const el = v.nodeDOM(sel.from); const open = el && editors.get(el as Element); if (open && d) { open(); return true; } } return false; }, inItem('task_item'), inItem('list_item'), newlineInCode, createParagraphNear, liftEmptyBlock, splitBlock),
      'Mod-Enter': chainCommands(tick, exitCode), 'Shift-Enter': chainCommands(newlineInCode, breakLine),
      Backspace: chainCommands(undoInputRule, plainAtStart),
      Tab: chainCommands(goToNextCell(1), inCode('  '), inList(sinkListItem)), 'Shift-Tab': chainCommands(goToNextCell(-1), inList(liftListItem)),
      ArrowDown: leaveLast,
    }),
    keymap(baseKeymap),
    dropCursor({ color: 'currentColor', width: 2 }), gapCursor(), tableEditing(), history({ depth: 500 }), identities(host.copySurface), colored, hints,
  ];
  const view: EditorView = new EditorView({ mount: h('div', { class: 'ed-doc' }) }, {
    state: EditorState.create({ doc: read(first), plugins }),
    attributes: { class: 'ed-doc', role: 'textbox', 'aria-multiline': 'true', 'aria-label': msg('document.conteudoDaPagina'), lang: language === 'pt-BR' ? language : '' },
    nodeViews: Object.fromEntries(Object.entries({ ...BLOCKS, ...host.blocks }).map(([name, make]) => [name, (node, v, pos) => {
      const made = make(node, v, pos);
      if (node.isInline || !made.dom) return made;
      // The editor makes a chosen block draggable by any point of it, and then no text inside it can be selected. Blocks move by their handle.
      return Object.assign(made, { selectNode: made.selectNode ?? (() => made.dom.classList.add('ProseMirror-selectednode')), deselectNode: made.deselectNode ?? (() => made.dom.classList.remove('ProseMirror-selectednode')) });
    }])),
    dispatchTransaction(tr) {
      const before = undoDepth(view.state);
      const state = view.state.apply(tr);
      const selected = !state.selection.eq(view.state.selection);
      view.updateState(state);
      if (undoDepth(state) !== before && !tr.getMeta('history$')) host.timeline.record({ undo: () => undo(view.state, view.dispatch), redo: () => redo(view.state, view.dispatch) });
      if (tr.docChanged && !tr.getMeta('quiet')) host.changed();
      updateSlash(tr.docChanged && !tr.getMeta('history$'));
      if (touchy.matches && (selected || tr.docChanged)) held = cmd.blocksOf(state).first;
      requestAnimationFrame(after);
    },
    handleDOMEvents: {
      focus: () => { if (touchy.matches) hold(cmd.blocksOf(view.state).first); requestAnimationFrame(after); return false; },
      blur: () => { requestAnimationFrame(after); return false; },
      pointerdown: (_v, e) => { pressing = e.pointerType === 'mouse'; return false; },
    },
    handleClick(_v, _pos, e) {
      const a = (e.target as Element).closest?.('a[href]');
      if (!a) return false;
      if (e.metaKey || e.ctrlKey || !view.editable) { host.openLink(a.getAttribute('href')!); return true; }
      return host.tap(a.getAttribute('href')!);
    },
    handlePaste(_v, e) {
      const files = [...(e.clipboardData?.files ?? [])];
      if (!files.length || e.clipboardData?.getData('text/html')) return false;
      host.files(files);
      return true;
    },
    handleDrop(_v, e) {
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!files.length) return false;
      e.preventDefault();
      const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
      if (at) view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))));
      host.files(files);
      return true;
    },
    // Handwriting that comes by the clipboard, from this page or from another, is a copy: never the same ink twice.
    transformPasted(slice) {
      const own = (f: Fragment): Fragment => {
        const out: PMNode[] = [];
        f.forEach((n) => {
          const from = n.attrs['surface'] as string | undefined;
          if (!from) { out.push(n.isText || !n.childCount ? n : n.copy(own(n.content))); return; }
          const to = newId();
          host.copySurface(from, to);
          out.push(n.type.create({ ...n.attrs, surface: to }, n.content, n.marks));
        });
        return Fragment.fromArray(out);
      };
      return new Slice(own(slice.content), slice.openStart, slice.openEnd);
    },
    clipboardTextParser(text, $context, plain) {
      if (plain || $context.parent.type.spec.code || !looksMarked(text)) return new Slice(Fragment.fromArray(text.split(/\n+/).map((l) => cmd.para(l ? schema.text(l) : undefined))), 1, 1);
      const doc = readDoc({ type: 'doc', content: fromMarkdown(text).concat() });
      if (!doc) return new Slice(Fragment.from(cmd.para(schema.text(text))), 1, 1);
      const [a, b] = [doc.firstChild!, doc.lastChild!];
      return new Slice(doc.content, a.type.name === 'paragraph' ? 1 : 0, b.type.name === 'paragraph' ? 1 : 0);
    },
  });
  const released = () => { if (pressing) { pressing = false; updateBar(); } };
  document.addEventListener('pointerup', released);
  function after(): void {
    if (view.isDestroyed) return;
    updateBar();
    placeHandle();
    const { $from } = view.state.selection;
    const show = isInTable(view.state) && view.hasFocus();
    tableBar.hidden = !show;
    if (show) for (let d = $from.depth; d > 0; d--) if ($from.node(d).type.name === 'table') { const el = view.nodeDOM($from.before(d)) as HTMLElement; const b = el.getBoundingClientRect(); const r = root.getBoundingClientRect(); tableBar.style.transform = `translate(${Math.round(b.left - r.left)}px, ${Math.round(b.bottom - r.top + 6)}px)`; }
  }
  const moved = () => { placeBar(); };
  const sized = new ResizeObserver(() => requestAnimationFrame(after));
  root.replaceChildren(handle, view.dom, tableBar, line);
  document.body.append(bar);
  sized.observe(view.dom);
  document.addEventListener('scroll', moved, true);
  window.visualViewport?.addEventListener('resize', moved);
  window.visualViewport?.addEventListener('scroll', moved);

  const editor: DocumentEditor = {
    view,
    json: () => view.state.doc.toJSON() as DocNode,
    blank() { let some = false; view.state.doc.descendants((n) => { if (n.isText || (n.isAtom && n.type.name !== 'hard_break')) some = true; return !some; }); return !some; },
    insert(nodes) { view.dispatch(closeHistory(cmd.insert(view.state, nodes))); view.focus(); },
    add(nodes, write = false) {
      const { doc } = view.state;
      const last = doc.lastChild!;
      const end = doc.content.size;
      const made = Fragment.fromArray(nodes.map((n) => schema.nodeFromJSON(n)));
      view.dispatch(closeHistory(last.type.name === 'paragraph' && !last.content.size ? view.state.tr.replaceWith(end - last.nodeSize, end, made) : view.state.tr.insert(end, made)));
      if (write) { view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc))); view.focus(); }
      (view.dom.lastElementChild as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
    },
    append(kind, text) {
      const { doc } = view.state;
      const last = doc.lastChild!;
      const node = cmd.make(kind, [text ? Fragment.from(schema.text(text)) : Fragment.empty])[0]!;
      const reuse = last.type.name === 'paragraph' && !last.content.size;
      const end = doc.content.size;
      const tr = reuse ? view.state.tr.replaceWith(end - last.nodeSize, end, node) : view.state.tr.insert(end, node);
      view.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)).scrollIntoView());
      view.focus();
    },
    replace(doc) {
      const next = read(doc);
      const tr = view.state.tr.replaceWith(0, view.state.doc.content.size, next.content);
      view.dispatch(tr.setMeta('addToHistory', false).setMeta('quiet', true));
      host.timeline.clear();
    },
    rename(surfaces) {
      const tr = view.state.tr;
      view.state.doc.descendants((n, pos) => { const s = surfaces.get(n.attrs['surface'] as string); if (s) tr.setNodeAttribute(pos, 'surface', s); });
      if (tr.docChanged) view.dispatch(tr.setMeta('addToHistory', false).setMeta('quiet', true));
    },
    openInsert,
    destroy() {
      closePop();
      document.removeEventListener('pointerup', released);
      document.removeEventListener('scroll', moved, true);
      window.visualViewport?.removeEventListener('resize', moved);
      window.visualViewport?.removeEventListener('scroll', moved);
      sized.disconnect();
      bar.remove();
      view.destroy();
    },
  };
  return editor;
}
