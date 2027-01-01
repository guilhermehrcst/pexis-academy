// Anotações: the shelves and the open page. The address keeps which one is open (#id), so back works.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { hueOf, hueOfLink, hueOfTag } from '../../lib/notes/hue.ts';
import { linkLabel, linkPath } from '../../lib/notes/links.ts';
import { fold } from '../../lib/notes/find.ts';
import { hashOf, videoOfPage } from '../../lib/video/address.ts';
import { newId, pagesIn, pageTitle, tree, type Folder, type Page, type PageKind, type SortBy, type View } from '../../lib/notes/model.ts';
import { dateTime, h, url } from '../study/app.ts';
import { icon } from './dom.ts';
import { exportMenu, importText } from './export.ts';
import { load, openEditor, pick, type Editor } from './editor/open.ts';
import { button, menu, pop, type Item } from './editor/pop.ts';
import { STATUS_TEXT } from './editor/session.ts';
import { askName, eraseForever, failed, folderTree, chooseFolder, pageMenu, putFolder } from './manage.ts';
import { say } from './motion.ts';
import { changed, library, migration, onChange, toast } from './store.ts';
import { msg } from '../../i18n/words/editor.ts';
import { intl } from '../../i18n/core.ts';

const root = document.querySelector<HTMLElement>('[data-pages]')!;
const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
const list = $('[data-list]');
const page = $('[data-page]');
const empty = $('[data-empty]');
const warning = $('[data-unreadable]');
const searching = $<HTMLInputElement>('[data-search]');
const shelf = $<HTMLButtonElement>('[data-view]');
const sorter = $<HTMLButtonElement>('[data-sort]');
const folderButton = $<HTMLButtonElement>('[data-folder]');
const state = h('span', { role: 'status', class: 'nb-state' });
const holder = h('div', { class: 'nb-holder' });
const base = location.pathname + location.search;

let current: Editor | null = null;
let pages: Page[] = [];
let folders: Folder[] = [];
let texts = new Map<string, string>();
const VIEWS = { all: [msg('pages.todas'), 'notes'], recent: [msg('pages.abertasHaPouco'), 'review'], favorite: [msg('pages.favoritas'), 'star'], archived: [msg('pages.arquivadas'), 'archive'], trash: [msg('pages.lixeira'), 'trash'] } as const;
const KIND = { document: [msg('pages.documento'), 'notes'], notebook: [msg('pages.caderno'), 'pen'], board: [msg('pages.quadroLivre'), 'board'] } as const;
const SORTS: Record<SortBy, string> = { recent: msg('pages.mudadasHaPouco'), created: msg('pages.maisNovas'), title: msg('pages.porNome') };
const kept = (() => { try { return JSON.parse(localStorage.getItem('paulex.notes.shelf') ?? '{}') as { view?: View; sort?: SortBy }; } catch { return {}; } })();
let view: View = kept.view && typeof kept.view.kind === 'string' && (kept.view.kind in VIEWS || kept.view.kind === 'folder' || kept.view.kind === 'tag') ? kept.view : { kind: 'all' };
let sort: SortBy = kept.sort && kept.sort in SORTS ? kept.sort : 'recent';
const go = (next: View) => { view = next; keepShelf(); drawList(); };
const keepShelf = () => { try { localStorage.setItem('paulex.notes.shelf', JSON.stringify({ view, sort })); } catch { /* lasts for this page */ } };
const tagsOf = () => [...new Set(pages.filter((p) => p.trashedAt === null).flatMap((p) => p.tags))].sort((a, b) => intl.compare(a, b));
const context = () => ({ pages, folders, tags: tagsOf(), open: (id: string) => { location.hash = id; }, left: () => { if (current && !pages.some((p) => p.id === current!.page.id && p.trashedAt === null)) leave(); } });

/* ---- New pages. What they are to be waits here until something is written in them. */
const drafts = new Map<string, Parameters<typeof load>[1]>();
function create(kind: PageKind, over: Parameters<typeof load>[1] = {}): void {
  const id = newId();
  drafts.set(id, { kind, folder: view.kind === 'folder' ? view.id : null, ...over });
  location.hash = id;
}
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-new]')) { b.hidden = false; b.addEventListener('click', () => create('document')); }
const kindsButton = $<HTMLButtonElement>('[data-new-kind]');
async function bring(files: File[]): Promise<void> {
  let last: Page | null = null;
  for (const f of files) {
    if (/\.json$/i.test(f.name)) { toast(msg('pages.umaCopiaDoNotesE'), { label: msg('pages.abrir'), run: () => { location.href = url('/notes/dados/'); } }); continue; }
    last = await importText(f, view.kind === 'folder' ? view.id : null).catch(() => { toast(msg('export.naoPodeSerLido', { name: f.name })); return null; }) ?? last;
  }
  if (last) { await refresh(); location.hash = last.id; }
}
kindsButton.addEventListener('click', () => menu([...(Object.keys(KIND) as PageKind[]).map((k): Item => ({ label: KIND[k][0], icon: KIND[k][1], run: () => create(k) })),
  { label: msg('pages.trazerUmTexto'), hint: '.md, .txt, .html', icon: 'export', line: true, run: () => void pick('.md,.markdown,.txt,.html,.htm,.json,text/plain,text/markdown,text/html').then(bring) }], { from: kindsButton, label: msg('session.novaPagina') }));

/* ---- The shelves. */
async function refresh(): Promise<void> {
  const lib = await library;
  try { [pages, folders] = [await lib.pages(), await lib.folders()]; } catch { pages = []; }
  if (view.kind === 'folder' && !folders.some((f) => f.id === (view as { id: string }).id)) view = { kind: 'all' };
  if (searching.value.trim()) await readTexts();
  drawList();
  drawAbout();
}
async function readTexts(): Promise<void> { texts = new Map((await (await library).texts()).map((t) => [t.id, t.text])); }

function row(p: Page, depth = 0, found = ''): HTMLElement {
  const about = p.link ? linkLabel(p.link, TOPIC_LABEL) : null;
  const more = button(msg('pages.opcoesDe', { title: pageTitle(p) }), 'dots', () => pageMenu(more, p, context()), { class: 'nb-more', 'aria-haspopup': 'menu' });
  const meta = found || [about, p.trashedAt !== null ? msg('pages.naLixeiraDesde', { when: dateTime(p.trashedAt) }) : dateTime(p.updatedAt)].filter(Boolean).join(', ');
  return h('li', { 'data-hue': hueOf(p), style: depth ? `--depth:${Math.min(depth, 4)}` : null },
    h('a', { href: `#${p.id}`, 'aria-current': p.id === current?.page.id ? 'page' : null }, icon(KIND[p.kind][1]), h('strong', {}, pageTitle(p)), p.favorite ? h('span', { class: 'nb-star', role: 'img', 'aria-label': msg('pages.favorita') }, icon('star')) : null, h('span', {}, meta)), more);
}
function folderRow(f: Folder): HTMLElement {
  const more = button(msg('pages.opcoesDaPasta', { name: f.name }), 'dots', () => menu([
    { label: msg('pages.renomear'), icon: 'text', run: () => askName(more, msg('manage.nomeDaPasta'), f.name, (name) => void putFolder({ ...f, name })) },
    { label: msg('manage.moverPara2'), icon: 'folder', run: () => chooseFolder(more, folders, f.parent, f.id, (parent) => void putFolder({ ...f, parent })) },
    { label: msg('pages.desfazerAPasta'), icon: 'close', run: () => { void library.then((lib) => lib.removeFolder(f.id)).then(() => { changed(); toast(msg('pages.aPastaFoiDesfeitaAs')); }, failed); } },
  ], { from: more, label: f.name }), { class: 'nb-more', 'aria-haspopup': 'menu' });
  const n = pagesIn(pages, folders, { kind: 'folder', id: f.id }, 'recent').length;
  return h('li', { class: 'nb-folder' }, h('button', { type: 'button', onclick: () => go({ kind: 'folder', id: f.id }) }, icon('folder'), h('strong', {}, f.name), h('span', {}, msg('pages.count', { count: n }))), more);
}
/** The words around where they were found. */
function around(id: string, words: string[]): string {
  const p = pages.find((x) => x.id === id)!;
  const at = fold(p.excerpt).indexOf(words[0]!);
  return at < 0 ? p.excerpt.slice(0, 80) : `${at > 20 ? '…' : ''}${p.excerpt.slice(Math.max(0, at - 20), at + 70)}`;
}
function drawList(): void {
  const words = fold(searching.value).split(/\s+/).filter(Boolean);
  const name = view.kind === 'folder' ? folders.find((f) => f.id === (view as { id: string }).id)?.name ?? '' : view.kind === 'tag' ? view.id : VIEWS[view.kind][0];
  shelf.replaceChildren(icon(view.kind === 'folder' ? 'folder' : view.kind === 'tag' ? 'tag' : VIEWS[view.kind][1]), h('span', {}, words.length ? msg('pages.resultados') : name), icon('down'));
  shelf.disabled = words.length > 0;
  shelf.hidden = sorter.hidden = folderButton.hidden = kindsButton.hidden = searching.hidden = false;
  const lost = migration.unreadable + migration.failed;
  warning.hidden = !lost;
  warning.textContent = msg('pages.unreadable', { count: lost });
  if (words.length) {
    const found = pages.filter((p) => p.trashedAt === null && words.every((w) => (texts.get(p.id) ?? fold(pageTitle(p))).includes(w)));
    found.sort((a, b) => Number(!fold(a.title).includes(words[0]!)) - Number(!fold(b.title).includes(words[0]!)) || b.updatedAt - a.updatedAt);
    list.replaceChildren(...found.length ? found.map((p) => row(p, 0, around(p.id, words))) : [h('li', { class: 'nt-muted' }, msg('pages.nenhumaPaginaTemEssasPalavras'))]);
    return;
  }
  const shown = pagesIn(pages, folders, view, sort).filter((p) => view.kind !== 'folder' || p.folder === (view as { id: string }).id);
  const inside = view.kind === 'all' ? folders.filter((f) => f.parent === null) : view.kind === 'folder' ? folders.filter((f) => f.parent === (view as { id: string }).id) : [];
  const up = view.kind === 'folder' ? folders.find((f) => f.id === (view as { id: string }).id)! : null;
  const rows = [
    ...(up ? [h('li', { class: 'nb-folder' }, h('button', { type: 'button', onclick: () => go(up.parent ? { kind: 'folder', id: up.parent } : { kind: 'all' }) }, icon('back'), h('strong', {}, up.parent ? folders.find((f) => f.id === up.parent)?.name ?? msg('pages.voltar') : msg('pages.todasAsPaginas'))))] : []),
    ...inside.map(folderRow),
    ...(view.kind === 'all' || view.kind === 'folder' ? tree(shown).map((t) => row(t.page, t.depth)) : shown.map((p) => row(p))),
  ];
  if (view.kind === 'trash' && shown.length) { const all = h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => eraseForever(all, shown) }, msg('pages.esvaziarALixeira')); rows.unshift(h('li', {}, all)); }
  if (!shown.length) rows.push(h('li', { class: 'nt-muted' }, { all: msg('pages.suasPaginasAparecemAqui'), recent: msg('pages.nenhumaPaginaAbertaAinda'), favorite: msg('pages.favoriteUmaPaginaPelasOpcoes'), archived: msg('pages.nadaArquivado'), trash: msg('pages.aLixeiraEstaVazia'), folder: msg('pages.nenhumaPaginaNestaPasta'), tag: msg('pages.nenhumaPaginaComEstaEtiqueta') }[view.kind]));
  list.replaceChildren(...rows);
}
shelf.addEventListener('click', () => menu([
  ...(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((kind): Item => ({ label: VIEWS[kind][0], icon: VIEWS[kind][1], pressed: view.kind === kind, run: () => go({ kind }) })),
  ...folderTree(folders).map(({ folder, depth }, i): Item => ({ label: `${' '.repeat(depth * 2)}${folder.name}`, icon: 'folder', line: i === 0, pressed: view.kind === 'folder' && view.id === folder.id, run: () => go({ kind: 'folder', id: folder.id }) })),
  ...tagsOf().map((tag, i): Item => ({ label: tag, icon: 'tag', line: i === 0, pressed: view.kind === 'tag' && view.id === tag, run: () => go({ kind: 'tag', id: tag }) })),
], { from: shelf, label: msg('pages.oQueMostrar') }));
sorter.addEventListener('click', () => menu((Object.keys(SORTS) as SortBy[]).map((s) => ({ label: SORTS[s], pressed: sort === s, run: () => { sort = s; keepShelf(); drawList(); } })), { from: sorter, label: msg('pages.ordem') }));
folderButton.addEventListener('click', () => askName(folderButton, msg('manage.nomeDaPasta'), '', (name) => void putFolder({ name, parent: view.kind === 'folder' ? view.id : null })));
searching.addEventListener('input', () => { void readTexts().then(drawList); });

/* ---- The open page. */
const undoButton = button(msg('document.desfazer'), 'undo', () => current?.timeline.undo());
const redoButton = button(msg('pages.refazer'), 'redo', () => current?.timeline.redo());
const insertButton = h('button', { type: 'button', class: 'nt-btn nt-quiet', 'aria-haspopup': 'dialog', onclick: () => current?.document?.openInsert(insertButton) }, icon('plus'), h('span', {}, msg('document.inserir')));
const fullButton = button(msg('pages.telaCheia'), 'full', () => full(!document.documentElement.hasAttribute('data-calm')), { 'aria-pressed': 'false' });
const aboutButton = button(msg('pages.sobreAPagina'), 'info', () => { aboutOpen = !aboutOpen; drawAbout(); }, { 'aria-pressed': 'false' });
const moreButton = button(msg('pages.opcoesDaPagina'), 'dots', () => {
  const p = known();
  if (!p) { toast(msg('pages.escrevaAlgoParaQueA')); return; }
  pageMenu(moreButton, p, { ...context(), left: leave, extra: [
    { label: msg('pages.novaSubpagina'), icon: 'plus', run: () => create('document', { parent: p.id, folder: p.folder }) },
    { label: msg('pages.exportar'), icon: 'export', run: () => { if (current) exportMenu(moreButton, current); } },
    { label: msg('pages.atalhosDoTeclado'), icon: 'info', run: () => shortcuts(moreButton) },
  ] });
}, { 'aria-haspopup': 'menu' });
const known = (): Page | undefined => pages.find((p) => p.id === current?.page.id);
function full(on: boolean): void {
  document.documentElement.toggleAttribute('data-calm', on);
  fullButton.setAttribute('aria-pressed', String(on));
  fullButton.setAttribute('aria-label', on ? msg('pages.sairDaTelaCheia') : msg('pages.telaCheia'));
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && document.documentElement.hasAttribute('data-calm') && !document.querySelector('dialog[open], .ed-pop')) full(false); });
const mac = /Mac|iPad|iPhone/.test(navigator.platform);
const KEYS: [string, string][] = [[msg('pages.inserirUmBloco'), '/'], [msg('document.opcoesDoBloco'), 'Ctrl .'], [msg('pages.negritoItalicoSublinhado'), 'Ctrl B, I, U'], [msg('document.riscado'), 'Ctrl Shift X'], [msg('document.marcaTexto'), 'Ctrl Shift H'], [msg('document.link'), 'Ctrl K'], [msg('pages.tituloSubtituloTexto'), 'Ctrl Alt 1, 2, 0'], [msg('pages.listas'), 'Ctrl Shift 7, 8, 9'], [msg('pages.marcarTarefa'), 'Ctrl Enter'], [msg('pages.moverBloco'), 'Alt ↑ ↓'], [msg('pages.duplicarBloco'), 'Alt Shift ↓'], [msg('document.apagarBloco'), 'Ctrl Shift Backspace'], [msg('pages.selecionarBloco'), 'Esc'], [msg('pages.desfazerERefazer'), 'Ctrl Z, Ctrl Shift Z']];
const shortcuts = (from: HTMLElement) => { pop([h('h2', {}, msg('pages.atalhosDoTeclado')), h('dl', { class: 'ed-keys' }, KEYS.flatMap(([what, keys]) => [h('dt', {}, what), h('dd', {}, h('kbd', {}, mac ? keys.replace(/Ctrl/g, '⌘').replace(/Alt/g, '⌥').replace(/Shift/g, '⇧') : keys))]))], { from, label: msg('pages.atalhosDoTeclado'), class: 'ed-ask' }).el.focus(); };

/* ---- What the page is about: its parts, where it is, what it is tied to. */
const about = h('aside', { class: 'nb-about', 'aria-label': msg('pages.sobreAPagina'), hidden: true });
let aboutOpen = false;
const tied = h('p', { class: 'nb-tied', hidden: true });
/** The page of a video leads back to it (src/lib/video/address.ts). */
const videoLink = (page: string | undefined): HTMLElement | null => { const video = page ? videoOfPage(page) : null; return video ? h('a', { href: url(`/cursos/assistir/${hashOf({ video })}`) }, msg('pages.video')) : null; };
const TIES = { lesson: msg('pages.aula'), course: '', subject: msg('pages.materia'), challenge: '' } as const;
function drawAbout(): void {
  const link = known()?.link;
  const name = link ? linkLabel(link, TOPIC_LABEL) : null;
  const video = link ? null : videoLink(current?.page.id);
  tied.hidden = !name && !video;
  if (link) tied.dataset['hue'] = hueOfLink(link) ?? '';
  if (link && name) tied.replaceChildren(h('a', { href: url(linkPath(link)) }, TIES[link.kind] ? `${TIES[link.kind]}: ${name}` : name));
  else if (video) { delete tied.dataset['hue']; tied.replaceChildren(video); }
  about.hidden = !aboutOpen || !current;
  aboutButton.setAttribute('aria-pressed', String(!about.hidden));
  if (about.hidden || !current) return;
  const p = known();
  const heads: HTMLElement[] = [];
  const doc = current.document;
  doc?.view.state.doc.forEach((n, pos) => { if (n.type.name === 'heading' && n.textContent) heads.push(h('li', { style: `--depth:${Number(n.attrs['level']) - 1}` }, h('button', { type: 'button', onclick: () => (doc.view.nodeDOM(pos) as HTMLElement).scrollIntoView({ block: 'start' }) }, n.textContent))); });
  const children = p ? pages.filter((x) => x.parent === p.id && x.trashedAt === null) : [];
  const parent = p?.parent ? pages.find((x) => x.id === p.parent) : null;
  const label = p?.link ? linkLabel(p.link, TOPIC_LABEL) : null;
  const line = (name: string, value: (Node | string | null)[]) => [h('dt', {}, name), h('dd', {}, ...value)];
  about.replaceChildren(
    h('h2', {}, msg('pages.nestaPagina')), heads.length ? h('ul', {}, heads) : h('p', { class: 'nt-muted nt-small' }, msg('pages.osTitulosQueVoceEscrever')),
    ...(p ? [h('h2', {}, msg('pages.sobreEla')), h('dl', {},
      ...line(msg('pages.pasta'), [folders.find((f) => f.id === p.folder)?.name ?? msg('manage.foraDasPastas')]),
      ...(label ? line(msg('pages.ligadaA'), [h('a', { href: url(linkPath(p.link!)) }, label)]) : []),
      ...(parent ? line(msg('pages.dentroDe'), [h('a', { href: `#${parent.id}` }, pageTitle(parent))]) : []),
      ...(children.length ? line(msg('pages.subpaginas'), [h('ul', {}, children.map((c) => h('li', {}, h('a', { href: `#${c.id}` }, pageTitle(c)))))]) : []),
      ...(p.tags.length ? line(msg('manage.etiquetas'), [h('ul', { class: 'nb-tags', role: 'list' }, p.tags.map((t) => h('li', { 'data-hue': hueOfTag(t) }, t)))]) : []),
      ...line(msg('pages.criadaEm'), [dateTime(p.createdAt)]), ...line(msg('pages.mudadaEm'), [dateTime(p.updatedAt)]))] : []));
}

function leave(): void {
  history.replaceState(null, '', base);
  void show();
}
let opening = 0;
let parting: Promise<boolean> | null = null;
/** Leaves the page that is open. False when its last words are only on the screen: then it stays open. */
const part = (): Promise<boolean> => (parting ??= (async () => {
  if (!await (current?.close() ?? true)) return false;
  current = null;
  return true;
})().finally(() => { parting = null; }));
async function show(): Promise<void> {
  const id = location.hash.slice(1);
  if (!parting && current?.page.id === id) return;
  const turn = ++opening;
  const left = await part();
  if (turn !== opening) return;
  if (!left) { history.replaceState(null, '', `#${current!.page.id}`); toast(msg('pages.fica')); return; }
  const known = /^[a-z0-9-]{1,64}$/.test(id);
  root.toggleAttribute('data-open', known);
  if (!known) { full(false); page.replaceChildren(empty); await refresh(); return; }
  let loaded: Awaited<ReturnType<typeof load>>;
  try { loaded = await load(id, drafts.get(id)); } catch { loaded = 'damaged'; }
  if (turn !== opening) return;
  if (typeof loaded === 'string') {
    page.replaceChildren(h('div', { class: 'nb-tools' }, h('a', { class: 'nt-btn nt-quiet nb-back', href: base }, icon('back'), msg('pages.paginas'))), h('p', { class: 'st-notice' }, msg(loaded === 'newer' ? 'pages.estaPaginaFoiEscritaPor' : loaded === 'waiting' ? 'pages.espera' : 'pages.oConteudoDestaPaginaNao')));
    return;
  }
  const doc = loaded.content.kind === 'document';
  page.replaceChildren(h('div', { class: 'nb-tools' },
    h('a', { class: 'nt-btn nt-quiet nb-back', href: base }, icon('back'), h('span', {}, msg('pages.paginas'))), state,
    h('span', { class: 'nt-row' }, undoButton, redoButton, doc ? insertButton : null, aboutButton, fullButton, moreButton)), about, tied, holder);
  tied.hidden = true;
  page.dataset['kind'] = loaded.content.kind;
  const editor = openEditor(holder, loaded, {
    status: (s) => {
      state.dataset['is'] = s;
      // On a phone the eye gets the first word; a screen reader still gets where it is saved.
      const [first = '', ...rest] = STATUS_TEXT[s].split(' ');
      if (s === 'saved') state.replaceChildren(first, h('span', { class: 'nb-where' }, ` ${rest.join(' ')}`));
      else say(state, STATUS_TEXT[s]);
    },
    navigate: (to) => { location.hash = to; },
    history: (t) => { undoButton.disabled = !t.canUndo; redoButton.disabled = !t.canRedo; },
  });
  undoButton.disabled = redoButton.disabled = true;
  current = editor;
  if (loaded.page.rev > 0) void library.then((lib) => lib.patch([id], () => ({ openedAt: Date.now() }))).catch(() => {});
  // A new page opens on its title, at once; one that exists is left for reading.
  if (!loaded.page.rev) editor.focus();
  await refresh();
}

// A saved copy has a new name: the address follows it.
/** The address of the page on screen: between two pages, the browser's is already of the next one. */
let shown = '';
onChange(() => {
  if (current && current.page.rev && shown === location.hash && shown.slice(1) !== current.page.id) { history.replaceState(null, '', `#${current.page.id}`); shown = location.hash; }
  void refresh();
});
const turnTo = () => { void show().then(() => { shown = location.hash; }); };
window.addEventListener('hashchange', turnTo);
page.addEventListener('click', (e) => {
  const back = (e.target as Element).closest('.nb-back');
  if (back && !(e as MouseEvent).metaKey && !(e as MouseEvent).ctrlKey) { e.preventDefault(); void current?.flush(); history.pushState(null, '', base); turnTo(); }
});
window.addEventListener('popstate', turnTo);
turnTo();
