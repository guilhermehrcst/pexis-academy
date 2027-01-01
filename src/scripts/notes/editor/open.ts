// A page of the notebook, open: its title, its content, and the keeping of both.
import { schema } from '../../../lib/notes/schema.ts';
import { emptyContent, isId, LIMITS, newId, newPage, pageTitle, renamed, type Content, type Page, type PageKind, type PageLink } from '../../../lib/notes/model.ts';
import { fold } from '../../../lib/notes/find.ts';
import { hashOf } from '../../../lib/video/address.ts';
import { momentOf } from '../../../lib/video/markers.ts';
import { h, url } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { library, onChange, settled, toast } from '../store.ts';
import type { MakeBlock } from './blocks.ts';
import { createDocument, type DocumentEditor } from './document.ts';
import { graphBlock } from './graph.ts';
import type { Choice } from './insert.ts';
import { ink as inkNode } from './commands.ts';
import { board, Hand, inkBlock, notebook, type Surfaces } from '../ink/pages.ts';
import { Layer, type InkStore } from '../ink/store.ts';
import type { Mark, Stroke } from '../../../lib/notes/ink/types.ts';
import { pdfBlock } from './pdf.ts';
import { pop } from './pop.ts';
import { session, type Session, type Status } from './session.ts';
import { Timeline } from './timeline.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { msg as own } from '../../../i18n/words/notes.ts';

export interface OpenOptions {
  status(s: Status): void;
  /** Where a link to another page leads. */
  navigate(id: string): void;
  /** Undo and redo became possible or impossible. */
  history?(timeline: Timeline): void;
  readonly?: boolean;
  /** Takes a plain tap on a link of the page, when it has something better to do with it than to edit it: beside a video, a
   *  moment moves the player. */
  tap?(href: string): boolean;
}
export interface Editor {
  readonly page: Page;
  readonly kind: PageKind;
  readonly timeline: Timeline;
  readonly document: DocumentEditor | null;
  readonly ink: InkStore;
  content(): Content;
  flush(): Promise<boolean>;
  /** False when its last words could be kept nowhere: it is still open. */
  close(): Promise<boolean>;
  focus(): void;
}

/* ---- Files brought by the student. */
export const pick = (accept: string, many = true): Promise<File[]> => new Promise((done) => {
  const input = h('input', { type: 'file', accept, multiple: many, hidden: true });
  input.addEventListener('change', () => { done([...(input.files ?? [])]); input.remove(); });
  input.addEventListener('cancel', () => { done([]); input.remove(); });
  document.body.append(input);
  input.click();
});
const IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml', 'image/heic'];
export async function addFiles(editor: DocumentEditor, page: () => string, files: File[]): Promise<void> {
  const lib = await library;
  for (const file of files) {
    if (file.size > LIMITS.file) { toast(msg('open.temMaisDe100Mb', { name: file.name })); continue; }
    const id = newId();
    const name = file.name.slice(0, 200) || 'arquivo';
    const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(name);
    try {
      const data = await file.arrayBuffer();
      await lib.putFile({ id, page: page(), name, type: pdf ? 'application/pdf' : file.type, size: file.size, data, createdAt: Date.now() });
    } catch { toast(msg('open.naoFoiPossivelGuardarPode', { name })); return; }
    const N = schema.nodes;
    editor.insert([IMAGES.includes(file.type) ? N['image']!.create({ file: id }) : pdf ? N['pdf']!.create({ file: id, name, surface: newId() }) : N['attachment']!.create({ file: id, name })]);
  }
}

/** A moment of a video opens here, beside its notes; any other address in a new tab. */
function openOutside(href: string): void {
  const at = momentOf(href);
  if (at) location.assign(`${url('/cursos/assistir/')}${hashOf(at)}`); else window.open(href, '_blank', 'noopener,noreferrer');
}

/** Finds a page to link to, or makes one under this. */
async function askPage(editor: DocumentEditor, here: () => Page): Promise<void> {
  const lib = await library;
  const all = (await lib.pages()).filter((p) => p.id !== here().id && p.trashedAt === null);
  const link = (id: string, title: string) => { p.close(); editor.view.dispatch(editor.view.state.tr.replaceSelectionWith(schema.nodes['page']!.create({ page: id, title: title.slice(0, 200) })).insertText(' ')); editor.view.focus(); };
  const field = h('input', { type: 'search', placeholder: msg('open.nomeDaPagina'), 'aria-label': msg('open.procurarPagina') });
  const list = h('div', { class: 'ed-list-in' });
  const draw = () => {
    const q = fold(field.value.trim());
    const found = all.filter((x) => fold(pageTitle(x)).includes(q)).slice(0, 8);
    list.replaceChildren(...found.map((x) => h('button', { type: 'button', onclick: () => link(x.id, pageTitle(x)) }, icon('notes'), h('span', {}, pageTitle(x)))),
      h('button', { type: 'button', onclick: async () => {
        const title = field.value.trim().slice(0, LIMITS.title);
        const made = newPage({ title, parent: here().id, folder: here().folder });
        const saved = await lib.save(made, emptyContent('document'));
        if (saved.result === 'saved') { link(saved.page.id, title || own('open.semTitulo')); toast(msg('open.subpaginaCriada')); } else toast(msg('open.naoFoiPossivelCriarA'));
      } }, icon('plus'), h('span', {}, field.value.trim() ? msg('open.criar', { n: field.value.trim() }) : msg('open.criarSubpagina'))));
  };
  const p = pop([field, list], { label: msg('open.ligarAUmaPagina'), class: 'ed-list', box: () => { const c = editor.view.coordsAtPos(editor.view.state.selection.from); return new DOMRect(c.left, c.top, 1, c.bottom - c.top); } });
  field.addEventListener('input', draw);
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector('button')?.click(); } });
  draw();
  p.place();
  field.focus({ preventScroll: true });
}
const pageBlock = (navigate: (id: string) => void): MakeBlock => (node) => {
  const id = node.attrs['page'] as string;
  const name = h('span', {}, node.attrs['title'] || msg('open.pagina'));
  const dom = h('a', { class: 'ed-pagelink', href: `${url('/notes/anotacoes/')}#${id}`, contenteditable: 'false' }, icon('notes'), name);
  const load = () => void library.then((lib) => lib.page(id)).then((p) => { dom.toggleAttribute('data-missing', !p || p.trashedAt !== null); if (p) name.textContent = pageTitle(p); }).catch(() => {});
  load();
  const stop = onChange((w) => { if (w.page === id || !w.page) load(); });
  dom.addEventListener('click', (e) => { if (!(e.metaKey || e.ctrlKey)) { e.preventDefault(); navigate(id); } });
  return { dom, ignoreMutation: () => true, destroy: stop };
};

export function openEditor(root: HTMLElement, first: { page: Page; content: Content }, options: OpenOptions): Editor {
  const timeline: Timeline = new Timeline(() => options.history?.(timeline));
  const title = h('textarea', { class: 'ed-title', rows: '1', 'aria-label': msg('open.tituloDaPagina'), placeholder: own('open.semTitulo'), maxlength: String(LIMITS.title), enterkeyhint: 'next' });
  const fit = () => { if (!CSS.supports('field-sizing', 'content')) { title.style.height = 'auto'; title.style.height = `${title.scrollHeight}px`; } };
  const body = h('div', { class: 'ed-body' });
  title.value = first.page.title;
  const store: InkStore = new Layer<Stroke>(timeline, () => keep.touch(), 'strokes');
  const marks = new Layer<Mark>(timeline, () => keep.touch(), 'marks');
  const hand = new Hand(first.content.kind !== 'document');
  root.replaceChildren(hand.el, h('div', { class: 'ed', 'data-kind': first.content.kind }, title, body));
  fit();
  const shared = { timeline, page: () => keep.page, changed: () => keep.touch() };
  let doc: DocumentEditor | null = null;
  let sheets: Surfaces | null = null;
  // Set below, before anything can call them.
  let keep!: Session;
  if (first.content.kind === 'document') {
    doc = createDocument(body, first.content.doc, {
      timeline, changed: shared.changed,
      copySurface: (from, to) => void store.copy(from, to).then(() => marks.reload()).catch(() => toast(msg('open.aCopiaDaEscritaA'))),
      files: (files) => void addFiles(doc!, () => keep.page.id, files),
      openLink: (href) => { if (href.startsWith('#')) options.navigate(href.slice(1)); else if (!options.tap?.(href)) openOutside(href); },
      tap: (href) => options.tap?.(href) ?? false,
      blocks: { page: pageBlock(options.navigate), ink: inkBlock(store, hand), graph: graphBlock, pdf: pdfBlock(store, marks, hand) },
      choices: (e): Choice[] => [
        { id: 'caneta', label: msg('open.escritaAMao'), about: msg('open.umaAreaPautadaQueCresce'), words: 'caneta escrever manuscrito mao lapis tinta', icon: 'pen', run: () => e.insert([inkNode('write')]) },
        { id: 'desenho', label: msg('open.desenho'), about: msg('open.umaAreaParaEsbocosE'), words: 'desenho rabisco esboco formas diagrama', icon: 'shapes', run: () => e.insert([inkNode('draw')]) },
        { id: 'grafico', label: msg('open.grafico'), about: msg('open.deUmaOuMaisFuncoes'), words: 'grafico funcao plano cartesiano eixos parabola curva', icon: 'graph', run: () => e.insert([schema.nodes['graph']!.create()]) },
        { id: 'imagem', label: msg('open.imagem'), about: msg('open.doAparelhoOuDaCamera'), words: 'imagem foto figura camera', icon: 'image', run: () => void pick(IMAGES.join()).then((f) => addFiles(e, () => keep.page.id, f)) },
        { id: 'pdf', label: 'PDF', about: msg('open.paraLerDestacarEEscrever'), words: 'pdf livro apostila lista documento', icon: 'file', run: () => void pick('application/pdf,.pdf').then((f) => addFiles(e, () => keep.page.id, f)) },
        { id: 'arquivo', label: msg('open.arquivo'), about: msg('open.guardadoComAPagina'), words: 'arquivo anexo documento', icon: 'file', run: () => void pick('').then((f) => addFiles(e, () => keep.page.id, f)) },
        { id: 'pagina', label: msg('open.pagina'), about: msg('open.ligarAOutraOuCriar'), words: 'pagina link subpagina ligar', icon: 'notes', run: () => void askPage(e, () => keep.page) },
      ],
    });
  }
  else if (first.content.kind === 'notebook') sheets = notebook(first.content.sheets, store, hand, timeline, shared.changed);
  else sheets = board(first.content, store, hand, timeline, shared.changed);
  if (sheets) body.append(sheets.el);
  const content = (): Content => (doc ? { kind: 'document', doc: doc.json() } : sheets!.content());
  keep = session(first.page, {
    content,
    blank: () => (doc ?? sheets!).blank(),
    ink: { flush: async () => { await store.flush(); await marks.flush(); }, pending: () => store.pending() },
    replace: (page, next) => { title.value = page.title; fit(); if (next.kind === 'document') doc?.replace(next.doc); else { sheets?.replace(next); timeline.clear(); } void store.reload(); void marks.reload(); },
    rename: (surfaces) => { title.value = keep.page.title; doc?.rename(surfaces); sheets?.replace(renamed(content(), (s) => surfaces.get(s) ?? s)); timeline.clear(); },
  }, options.status);
  title.addEventListener('input', () => { title.value = title.value.replace(/\n/g, ' '); fit(); keep.setTitle(title.value); });
  title.addEventListener('keydown', (e) => { if ((e.key === 'Enter' && !e.isComposing) || (e.key === 'ArrowDown' && title.selectionStart === title.value.length)) { e.preventDefault(); if (doc) doc.view.focus(); else sheets!.focus(); } });
  // Undo reaches the page from anywhere in it but a field, which has its own.
  const keys = (e: KeyboardEvent) => {
    const from = e.target as Element;
    if (!(e.metaKey || e.ctrlKey) || e.altKey || from.closest('input, textarea') || (from.closest('.ProseMirror') && !from.closest('.ed-ink'))) return;
    const k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') { e.preventDefault(); if (k === 'y' || e.shiftKey) timeline.redo(); else timeline.undo(); }
  };
  document.addEventListener('keydown', keys);
  addEventListener('resize', fit);
  void document.fonts.ready.then(fit);

  return {
    get page() { return keep.page; },
    kind: first.content.kind,
    timeline,
    document: doc,
    ink: store,
    content,
    flush: () => keep.flush(),
    async close() { if (!await keep.close()) return false; document.removeEventListener('keydown', keys); removeEventListener('resize', fit); doc?.destroy(); sheets?.destroy(); hand.destroy(); return true; },
    focus() { if (keep.page.rev === 0 && !keep.page.title) title.focus(); else if (doc) doc.view.focus(); else sheets!.focus(); },
  };
}

export type Loaded = { page: Page; content: Content };
/** Why a page does not open. `waiting`: its last words are written down apart, and there is still no room for them in the notebook. */
export type Closed = 'newer' | 'damaged' | 'waiting';
/** The page to open: the stored one, or a new one that is stored when something is written. */
export async function load(id: string, draft: { kind?: PageKind; title?: string; link?: PageLink | null; folder?: string | null; parent?: string | null } = {}): Promise<Loaded | Closed> {
  const lib = await library;
  // The stored page is older than what was written in it: opened now, one of the two would be lost.
  if (!await settled(id)) return 'waiting';
  const there = isId(id) ? await lib.open(id) : null;
  if (there === 'newer' || there === 'damaged') return there;
  if (there) return { page: there.page, content: there.body.content };
  const kind = draft.kind ?? 'document';
  return { page: newPage({ id, kind, title: draft.title ?? '', link: draft.link ?? null, folder: draft.folder ?? null, parent: draft.parent ?? null }), content: emptyContent(kind) };
}
