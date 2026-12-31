// Anotações: the shelves and the open page. The address keeps which one is open (#id), so back works.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { hueOf, hueOfLink, hueOfTag } from '../../lib/notes/hue.ts';
import { linkLabel, linkPath } from '../../lib/notes/links.ts';
import { fold } from '../../lib/notes/find.ts';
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
const VIEWS = { all: ['Todas', 'notes'], recent: ['Abertas há pouco', 'review'], favorite: ['Favoritas', 'star'], archived: ['Arquivadas', 'archive'], trash: ['Lixeira', 'trash'] } as const;
const KIND = { document: ['Documento', 'notes'], notebook: ['Caderno', 'pen'], board: ['Quadro livre', 'board'] } as const;
const SORTS: Record<SortBy, string> = { recent: 'Mudadas há pouco', created: 'Mais novas', title: 'Por nome' };
const kept = (() => { try { return JSON.parse(localStorage.getItem('paulex.notes.shelf') ?? '{}') as { view?: View; sort?: SortBy }; } catch { return {}; } })();
let view: View = kept.view && typeof kept.view.kind === 'string' && (kept.view.kind in VIEWS || kept.view.kind === 'folder' || kept.view.kind === 'tag') ? kept.view : { kind: 'all' };
let sort: SortBy = kept.sort && kept.sort in SORTS ? kept.sort : 'recent';
const go = (next: View) => { view = next; keepShelf(); drawList(); };
const keepShelf = () => { try { localStorage.setItem('paulex.notes.shelf', JSON.stringify({ view, sort })); } catch { /* lasts for this page */ } };
const tagsOf = () => [...new Set(pages.filter((p) => p.trashedAt === null).flatMap((p) => p.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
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
    if (/\.json$/i.test(f.name)) { toast('Uma cópia do Notes+ é trazida de volta em Seus dados.', { label: 'Abrir', run: () => { location.href = url('/notes/dados/'); } }); continue; }
    last = await importText(f, view.kind === 'folder' ? view.id : null).catch(() => { toast(`“${f.name}” não pôde ser lido.`); return null; }) ?? last;
  }
  if (last) { await refresh(); location.hash = last.id; }
}
kindsButton.addEventListener('click', () => menu([...(Object.keys(KIND) as PageKind[]).map((k): Item => ({ label: KIND[k][0], icon: KIND[k][1], run: () => create(k) })),
  { label: 'Trazer um texto…', hint: '.md, .txt, .html', icon: 'export', line: true, run: () => void pick('.md,.markdown,.txt,.html,.htm,.json,text/plain,text/markdown,text/html').then(bring) }], { from: kindsButton, label: 'Nova página' }));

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
  const more = button(`Opções de ${pageTitle(p)}`, 'dots', () => pageMenu(more, p, context()), { class: 'nb-more', 'aria-haspopup': 'menu' });
  const meta = found || [about, p.trashedAt !== null ? `na lixeira desde ${dateTime(p.trashedAt)}` : dateTime(p.updatedAt)].filter(Boolean).join(', ');
  return h('li', { 'data-hue': hueOf(p), style: depth ? `--depth:${Math.min(depth, 4)}` : null },
    h('a', { href: `#${p.id}`, 'aria-current': p.id === current?.page.id ? 'page' : null }, icon(KIND[p.kind][1]), h('strong', {}, pageTitle(p)), p.favorite ? h('span', { class: 'nb-star', role: 'img', 'aria-label': 'Favorita' }, icon('star')) : null, h('span', {}, meta)), more);
}
function folderRow(f: Folder): HTMLElement {
  const more = button(`Opções da pasta ${f.name}`, 'dots', () => menu([
    { label: 'Renomear', icon: 'text', run: () => askName(more, 'Nome da pasta', f.name, (name) => void putFolder({ ...f, name })) },
    { label: 'Mover para…', icon: 'folder', run: () => chooseFolder(more, folders, f.parent, f.id, (parent) => void putFolder({ ...f, parent })) },
    { label: 'Desfazer a pasta', icon: 'close', run: () => { void library.then((lib) => lib.removeFolder(f.id)).then(() => { changed(); toast('A pasta foi desfeita. As páginas dela continuam aqui.'); }, failed); } },
  ], { from: more, label: f.name }), { class: 'nb-more', 'aria-haspopup': 'menu' });
  const n = pagesIn(pages, folders, { kind: 'folder', id: f.id }, 'recent').length;
  return h('li', { class: 'nb-folder' }, h('button', { type: 'button', onclick: () => go({ kind: 'folder', id: f.id }) }, icon('folder'), h('strong', {}, f.name), h('span', {}, n === 1 ? '1 página' : `${n} páginas`)), more);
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
  shelf.replaceChildren(icon(view.kind === 'folder' ? 'folder' : view.kind === 'tag' ? 'tag' : VIEWS[view.kind][1]), h('span', {}, words.length ? 'Resultados' : name), icon('down'));
  shelf.disabled = words.length > 0;
  shelf.hidden = sorter.hidden = folderButton.hidden = kindsButton.hidden = searching.hidden = false;
  const lost = migration.unreadable + migration.failed;
  warning.hidden = !lost;
  warning.textContent = `${lost === 1 ? '1 página antiga não pôde ser lida e foi mantida' : `${lost} páginas antigas não puderam ser lidas e foram mantidas`} como está.`;
  if (words.length) {
    const found = pages.filter((p) => p.trashedAt === null && words.every((w) => (texts.get(p.id) ?? fold(pageTitle(p))).includes(w)));
    found.sort((a, b) => Number(!fold(a.title).includes(words[0]!)) - Number(!fold(b.title).includes(words[0]!)) || b.updatedAt - a.updatedAt);
    list.replaceChildren(...found.length ? found.map((p) => row(p, 0, around(p.id, words))) : [h('li', { class: 'nt-muted' }, 'Nenhuma página tem essas palavras.')]);
    return;
  }
  const shown = pagesIn(pages, folders, view, sort).filter((p) => view.kind !== 'folder' || p.folder === (view as { id: string }).id);
  const inside = view.kind === 'all' ? folders.filter((f) => f.parent === null) : view.kind === 'folder' ? folders.filter((f) => f.parent === (view as { id: string }).id) : [];
  const up = view.kind === 'folder' ? folders.find((f) => f.id === (view as { id: string }).id)! : null;
  const rows = [
    ...(up ? [h('li', { class: 'nb-folder' }, h('button', { type: 'button', onclick: () => go(up.parent ? { kind: 'folder', id: up.parent } : { kind: 'all' }) }, icon('back'), h('strong', {}, up.parent ? folders.find((f) => f.id === up.parent)?.name ?? 'Voltar' : 'Todas as páginas')))] : []),
    ...inside.map(folderRow),
    ...(view.kind === 'all' || view.kind === 'folder' ? tree(shown).map((t) => row(t.page, t.depth)) : shown.map((p) => row(p))),
  ];
  if (view.kind === 'trash' && shown.length) { const all = h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => eraseForever(all, shown) }, 'Esvaziar a lixeira'); rows.unshift(h('li', {}, all)); }
  if (!shown.length) rows.push(h('li', { class: 'nt-muted' }, { all: 'Suas páginas aparecem aqui.', recent: 'Nenhuma página aberta ainda.', favorite: 'Favorite uma página pelas opções dela.', archived: 'Nada arquivado.', trash: 'A lixeira está vazia.', folder: 'Nenhuma página nesta pasta.', tag: 'Nenhuma página com esta etiqueta.' }[view.kind]));
  list.replaceChildren(...rows);
}
shelf.addEventListener('click', () => menu([
  ...(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((kind): Item => ({ label: VIEWS[kind][0], icon: VIEWS[kind][1], pressed: view.kind === kind, run: () => go({ kind }) })),
  ...folderTree(folders).map(({ folder, depth }, i): Item => ({ label: `${' '.repeat(depth * 2)}${folder.name}`, icon: 'folder', line: i === 0, pressed: view.kind === 'folder' && view.id === folder.id, run: () => go({ kind: 'folder', id: folder.id }) })),
  ...tagsOf().map((tag, i): Item => ({ label: tag, icon: 'tag', line: i === 0, pressed: view.kind === 'tag' && view.id === tag, run: () => go({ kind: 'tag', id: tag }) })),
], { from: shelf, label: 'O que mostrar' }));
sorter.addEventListener('click', () => menu((Object.keys(SORTS) as SortBy[]).map((s) => ({ label: SORTS[s], pressed: sort === s, run: () => { sort = s; keepShelf(); drawList(); } })), { from: sorter, label: 'Ordem' }));
folderButton.addEventListener('click', () => askName(folderButton, 'Nome da pasta', '', (name) => void putFolder({ name, parent: view.kind === 'folder' ? view.id : null })));
searching.addEventListener('input', () => { void readTexts().then(drawList); });

/* ---- The open page. */
const undoButton = button('Desfazer', 'undo', () => current?.timeline.undo());
const redoButton = button('Refazer', 'redo', () => current?.timeline.redo());
const insertButton = h('button', { type: 'button', class: 'nt-btn nt-quiet', 'aria-haspopup': 'dialog', onclick: () => current?.document?.openInsert(insertButton) }, icon('plus'), h('span', {}, 'Inserir'));
const fullButton = button('Tela cheia', 'full', () => full(!document.documentElement.hasAttribute('data-calm')), { 'aria-pressed': 'false' });
const aboutButton = button('Sobre a página', 'info', () => { aboutOpen = !aboutOpen; drawAbout(); }, { 'aria-pressed': 'false' });
const moreButton = button('Opções da página', 'dots', () => {
  const p = known();
  if (!p) { toast('Escreva algo para que a página passe a existir.'); return; }
  pageMenu(moreButton, p, { ...context(), left: leave, extra: [
    { label: 'Nova subpágina', icon: 'plus', run: () => create('document', { parent: p.id, folder: p.folder }) },
    { label: 'Exportar…', icon: 'export', run: () => { if (current) exportMenu(moreButton, current); } },
    { label: 'Atalhos do teclado', icon: 'info', run: () => shortcuts(moreButton) },
  ] });
}, { 'aria-haspopup': 'menu' });
const known = (): Page | undefined => pages.find((p) => p.id === current?.page.id);
function full(on: boolean): void {
  document.documentElement.toggleAttribute('data-calm', on);
  fullButton.setAttribute('aria-pressed', String(on));
  fullButton.setAttribute('aria-label', on ? 'Sair da tela cheia' : 'Tela cheia');
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && document.documentElement.hasAttribute('data-calm') && !document.querySelector('dialog[open], .ed-pop')) full(false); });
const mac = /Mac|iPad|iPhone/.test(navigator.platform);
const KEYS: [string, string][] = [['Inserir um bloco', '/'], ['Opções do bloco', 'Ctrl .'], ['Negrito, itálico, sublinhado', 'Ctrl B, I, U'], ['Riscado', 'Ctrl Shift X'], ['Marca-texto', 'Ctrl Shift H'], ['Link', 'Ctrl K'], ['Título, subtítulo, texto', 'Ctrl Alt 1, 2, 0'], ['Listas', 'Ctrl Shift 7, 8, 9'], ['Marcar tarefa', 'Ctrl Enter'], ['Mover bloco', 'Alt ↑ ou ↓'], ['Duplicar bloco', 'Alt Shift ↓'], ['Apagar bloco', 'Ctrl Shift Backspace'], ['Selecionar bloco', 'Esc'], ['Desfazer e refazer', 'Ctrl Z, Ctrl Shift Z']];
const shortcuts = (from: HTMLElement) => { pop([h('h2', {}, 'Atalhos do teclado'), h('dl', { class: 'ed-keys' }, KEYS.flatMap(([what, keys]) => [h('dt', {}, what), h('dd', {}, h('kbd', {}, mac ? keys.replace(/Ctrl/g, '⌘').replace(/Alt/g, '⌥').replace(/Shift/g, '⇧') : keys))]))], { from, label: 'Atalhos do teclado', class: 'ed-ask' }).el.focus(); };

/* ---- What the page is about: its parts, where it is, what it is tied to. */
const about = h('aside', { class: 'nb-about', 'aria-label': 'Sobre a página', hidden: true });
let aboutOpen = false;
const tied = h('p', { class: 'nb-tied', hidden: true });
const TIES = { lesson: 'Aula', course: '', subject: 'Matéria', challenge: '' } as const;
function drawAbout(): void {
  const link = known()?.link;
  const name = link ? linkLabel(link, TOPIC_LABEL) : null;
  tied.hidden = !name;
  if (link) tied.dataset['hue'] = hueOfLink(link) ?? '';
  if (link && name) tied.replaceChildren(h('a', { href: url(linkPath(link)) }, TIES[link.kind] ? `${TIES[link.kind]}: ${name}` : name));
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
    h('h2', {}, 'Nesta página'), heads.length ? h('ul', {}, heads) : h('p', { class: 'nt-muted nt-small' }, 'Os títulos que você escrever aparecem aqui.'),
    ...(p ? [h('h2', {}, 'Sobre ela'), h('dl', {},
      ...line('Pasta', [folders.find((f) => f.id === p.folder)?.name ?? 'Fora das pastas']),
      ...(label ? line('Ligada a', [h('a', { href: url(linkPath(p.link!)) }, label)]) : []),
      ...(parent ? line('Dentro de', [h('a', { href: `#${parent.id}` }, pageTitle(parent))]) : []),
      ...(children.length ? line('Subpáginas', [h('ul', {}, children.map((c) => h('li', {}, h('a', { href: `#${c.id}` }, pageTitle(c)))))]) : []),
      ...(p.tags.length ? line('Etiquetas', [h('ul', { class: 'nb-tags', role: 'list' }, p.tags.map((t) => h('li', { 'data-hue': hueOfTag(t) }, t)))]) : []),
      ...line('Criada em', [dateTime(p.createdAt)]), ...line('Mudada em', [dateTime(p.updatedAt)]))] : []));
}

function leave(): void {
  const gone = current;
  current = null;
  void gone?.close();
  history.replaceState(null, '', base);
  void show();
}
let opening = 0;
async function show(): Promise<void> {
  const id = location.hash.slice(1);
  if (current?.page.id === id) return;
  const turn = ++opening;
  const before = current;
  current = null;
  await before?.close();
  if (turn !== opening) return;
  const known = /^[a-z0-9-]{1,64}$/.test(id);
  root.toggleAttribute('data-open', known);
  if (!known) { full(false); page.replaceChildren(empty); await refresh(); return; }
  let loaded: Awaited<ReturnType<typeof load>>;
  try { loaded = await load(id, drafts.get(id)); } catch { loaded = 'damaged'; }
  if (turn !== opening) return;
  if (loaded === 'newer' || loaded === 'damaged') {
    page.replaceChildren(h('div', { class: 'nb-tools' }, h('a', { class: 'nt-btn nt-quiet nb-back', href: base }, icon('back'), 'Páginas')), h('p', { class: 'st-notice' }, loaded === 'newer' ? 'Esta página foi escrita por uma versão mais nova do Notes+. Recarregue para abri-la. Ela não foi alterada.' : 'O conteúdo desta página não pôde ser lido. Ele foi mantido como está e vai junto na cópia de segurança, em Seus dados.'));
    return;
  }
  const doc = loaded.content.kind === 'document';
  page.replaceChildren(h('div', { class: 'nb-tools' },
    h('a', { class: 'nt-btn nt-quiet nb-back', href: base }, icon('back'), h('span', {}, 'Páginas')), state,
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
