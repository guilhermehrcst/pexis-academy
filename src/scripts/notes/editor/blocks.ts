// How each block of a document is drawn and touched. Blocks that are written in keep the caret of the browser;
// the others are one thing, with their own controls.
import type { Node as PMNode } from 'prosemirror-model';
import { NodeSelection } from 'prosemirror-state';
import type { EditorView, NodeView } from 'prosemirror-view';
import { langOf, LANGS } from '../../../lib/notes/code.ts';
import { TONES, type Tone } from '../../../lib/notes/schema.ts';
import type { FileRecord } from '../../../lib/notes/model.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { library, toast } from '../store.ts';
import { askFormula, drawFormula } from './formula.ts';
import { button, menu } from './pop.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { intl } from '../../../i18n/core.ts';

export type Pos = () => number | undefined;
export interface Block extends NodeView { dom: HTMLElement }
export type MakeBlock = (node: PMNode, view: EditorView, pos: Pos) => Block;

export const setAttr = (view: EditorView, pos: Pos, name: string, value: unknown): void => { const p = pos(); if (p !== undefined) view.dispatch(view.state.tr.setNodeAttribute(p, name, value)); };
export const select = (view: EditorView, pos: Pos): void => { const p = pos(); if (p !== undefined) view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, p))); };
/** Changes inside its controls are its own business. */
const own = (contentDOM?: HTMLElement) => ({ ignoreMutation: (m: { type: string; target: Node }) => m.type !== 'selection' && !contentDOM?.contains(m.target) });

/* ---- Files kept with the page. */
const urls = new Map<string, Promise<string | null>>();
/** An address for a stored file, for as long as this page of the site is open. */
export function fileUrl(id: string): Promise<string | null> {
  let url = urls.get(id);
  if (!url) {
    url = library.then((lib) => lib.file(id)).then((f) => (f ? URL.createObjectURL(new Blob([f.data], { type: f.type })) : null)).catch(() => null);
    urls.set(id, url);
    void url.then((u) => { if (!u) urls.delete(id); }); // it may still be on its way
  }
  return url;
}
export const sizeText = (n: number): string => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${intl.number(n / 1024 ** 2, { maximumFractionDigits: 1 })} MB`);
export function downloadFile(file: Pick<FileRecord, 'data' | 'name'>): void {
  // Never opened as a page of this site, whatever it says it is.
  save(new Blob([file.data], { type: 'application/octet-stream' }), file.name);
}
export function save(blob: Blob, name: string): void {
  const link = h('a', { href: URL.createObjectURL(blob), download: name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 120) || 'arquivo' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
}

const formula = (display: boolean): MakeBlock => (first, view, pos) => {
  let node = first;
  const dom = h(display ? 'div' : 'span', { class: display ? 'ed-math' : 'ed-conta', role: 'button', title: msg('blocks.editarAFormula') });
  const draw = () => void drawFormula(dom, node.attrs['tex'], node.attrs['syntax'], display);
  const edit = () => {
    askFormula(() => dom.getBoundingClientRect(), node.attrs['tex'], display, (tex, syntax) => {
      const p = pos();
      if (p === undefined) return;
      const tr = view.state.tr;
      if (tex) tr.setNodeMarkup(p, null, { ...node.attrs, tex, syntax }); else if (display || node.attrs['tex'] || view.state.doc.nodeAt(p) === node) tr.delete(p, p + node.nodeSize);
      view.dispatch(tr);
      view.focus();
    }, () => {
      // Given up before it was ever written: nothing is left behind.
      const p = pos();
      if (!node.attrs['tex'] && p !== undefined && view.state.doc.nodeAt(p)?.type === node.type) view.dispatch(view.state.tr.delete(p, p + node.nodeSize));
      view.focus();
    });
  };
  dom.addEventListener('click', edit);
  draw();
  const block: Block & { edit(): void } = { dom, edit, update(next) { if (next.type !== node.type) return false; const changed = next.attrs['tex'] !== node.attrs['tex']; node = next; if (changed) draw(); return true; }, ...own() };
  editors.set(dom, edit);
  return block;
};
/** What opens a block for writing right after it is inserted. */
export const editors = new WeakMap<Element, () => void>();

const task: MakeBlock = (first, view, pos) => {
  let node = first;
  const box = h('input', { type: 'checkbox', 'aria-label': msg('blocks.concluida') });
  const contentDOM = h('div', { class: 'ed-item' });
  const dom = h('li', { class: 'ed-task' }, h('span', { contenteditable: 'false' }, box), contentDOM);
  const show = () => { box.checked = node.attrs['done']; dom.toggleAttribute('data-checked', box.checked); };
  box.addEventListener('change', () => setAttr(view, pos, 'done', box.checked));
  show();
  return { dom, contentDOM, update(next) { if (next.type !== node.type) return false; node = next; show(); return true; }, stopEvent: (e) => e.target === box, ...own(contentDOM) };
};

const details: MakeBlock = (first, view, pos) => {
  let node = first;
  const contentDOM = h('div', { class: 'ed-fold-body' });
  const toggle = h('button', { type: 'button', class: 'ed-fold-mark', contenteditable: 'false', onclick: () => setAttr(view, pos, 'open', !node.attrs['open']) }, icon('fold'));
  const dom = h('div', { class: 'ed-fold' }, toggle, contentDOM);
  const show = () => { dom.toggleAttribute('data-open', node.attrs['open']); toggle.setAttribute('aria-expanded', String(node.attrs['open'])); toggle.setAttribute('aria-label', node.attrs['open'] ? msg('blocks.recolherSecao') : msg('blocks.abrirSecao')); };
  show();
  return { dom, contentDOM, update(next) { if (next.type !== node.type) return false; node = next; show(); return true; }, stopEvent: (e) => toggle.contains(e.target as Node), ...own(contentDOM) };
};

const callout: MakeBlock = (first, view, pos) => {
  let node = first;
  const contentDOM = h('div', {});
  const tone = h('button', { type: 'button', contenteditable: 'false', class: 'ed-tone', 'aria-haspopup': 'menu', onclick: () => menu((Object.keys(TONES) as Tone[]).map((t) => ({ label: TONES[t], pressed: node.attrs['tone'] === t, run: () => setAttr(view, pos, 'tone', t) })), { from: tone, label: msg('blocks.tipoDeDestaque') }) });
  const dom = h('aside', { class: 'ed-callout' }, tone, contentDOM);
  const show = () => { dom.dataset['tone'] = node.attrs['tone']; const name = TONES[node.attrs['tone'] as Tone]; tone.replaceChildren(icon(({ note: 'info', idea: 'hint', warn: 'warn' } as const)[node.attrs['tone'] as Tone])); tone.setAttribute('aria-label', msg('blocks.trocarOTipoDeDestaque', { name })); };
  show();
  return { dom, contentDOM, update(next) { if (next.type !== node.type) return false; node = next; show(); return true; }, stopEvent: (e) => tone.contains(e.target as Node), ...own(contentDOM) };
};

const code: MakeBlock = (first, view, pos) => {
  let node = first;
  const contentDOM = h('code', { spellcheck: 'false' });
  const lang = h('select', { 'aria-label': msg('blocks.linguagem') }, Object.entries(LANGS).map(([id, l]) => h('option', { value: id }, l.name)));
  const dom = h('div', { class: 'ed-code' },
    h('div', { class: 'ed-code-bar', contenteditable: 'false' }, lang, button(msg('blocks.copiarCodigo'), 'copy', () => { navigator.clipboard?.writeText(node.textContent).then(() => toast(msg('blocks.codigoCopiado')), () => toast(msg('blocks.oNavegadorNaoPermitiuCopiar'))); })),
    h('pre', {}, contentDOM));
  const show = () => { lang.value = langOf(node.attrs['lang']); };
  lang.addEventListener('change', () => { setAttr(view, pos, 'lang', lang.value); view.focus(); });
  show();
  return { dom, contentDOM, update(next) { if (next.type !== node.type) return false; node = next; show(); return true; }, stopEvent: (e) => !contentDOM.contains(e.target as Node), ...own(contentDOM) };
};

const image: MakeBlock = (first, view, pos) => {
  let node = first;
  const img = h('img', { alt: '', draggable: 'false' });
  const alt = h('input', { type: 'text', maxlength: '500', placeholder: msg('blocks.descrevaAImagem'), 'aria-label': msg('blocks.descricaoDaImagem') });
  const sizes = h('div', { class: 'ed-sizes', role: 'group', 'aria-label': msg('blocks.largura') }, ([[msg('blocks.pequena'), 40], [msg('blocks.media'), 70], [msg('blocks.inteira'), 100]] as const).map(([name, w]) => h('button', { type: 'button', 'data-w': String(w), onclick: () => setAttr(view, pos, 'width', w) }, name)));
  const dom = h('figure', { class: 'ed-image' }, img, h('figcaption', {}, alt, sizes));
  const show = () => {
    img.alt = node.attrs['alt'];
    if (document.activeElement !== alt) alt.value = node.attrs['alt'];
    dom.style.setProperty('--w', `${node.attrs['width']}%`);
    for (const b of sizes.querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.dataset['w']) === node.attrs['width']));
  };
  const load = () => void fileUrl(node.attrs['file']).then((u) => { if (u) img.src = u; else { dom.dataset['missing'] = ''; img.alt = msg('blocks.imagemNaoEncontradaNesteNavegador'); } });
  alt.addEventListener('change', () => setAttr(view, pos, 'alt', alt.value));
  show();
  load();
  return { dom, update(next) { if (next.type !== node.type || next.attrs['file'] !== node.attrs['file']) return false; node = next; show(); return true; }, stopEvent: (e) => alt.contains(e.target as Node) || sizes.contains(e.target as Node), ...own() };
};

const attachment: MakeBlock = (node) => {
  const size = h('span', { class: 'nt-muted nt-small' });
  const get = () => void library.then((lib) => lib.file(node.attrs['file'])).then((f) => { if (f) downloadFile(f); else toast(msg('blocks.esteArquivoNaoEstaNeste')); });
  const down = button(msg('blocks.baixar', { n: node.attrs['name'] }), 'export', get);
  void library.then((lib) => lib.file(node.attrs['file'])).then((f) => { size.textContent = f ? sizeText(f.size) : msg('blocks.naoEstaNesteNavegador'); }).catch(() => {});
  const dom = h('div', { class: 'ed-file' }, icon('file'), h('span', {}, h('strong', {}, node.attrs['name']), size), down);
  return { dom, stopEvent: (e) => down.contains(e.target as Node), ...own() };
};

export const BLOCKS: Record<string, MakeBlock> = { math_block: formula(true), math: formula(false), task_item: task, details, callout, code_block: code, image, attachment };
