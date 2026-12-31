// What can be done with a page from outside it: where it is kept, what it is about, its copies and its end.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { hueOfTag } from '../../lib/notes/hue.ts';
import { linkOptions } from '../../lib/notes/links.ts';
import { below, LIMITS, newId, pageTitle, type Folder, type Page } from '../../lib/notes/model.ts';
import { h } from '../study/app.ts';
import { icon } from './dom.ts';
import { menu, pop, type Item } from './editor/pop.ts';
import { changed, erasePages, library, toast } from './store.ts';
import { msg } from '../../i18n/words/editor.ts';

export const failed = (): void => toast(msg('manage.naoFoiPossivelGuardarA'));
export async function patch(page: Page, change: Partial<Page>): Promise<boolean> {
  try { await (await library).patch([page.id], () => change); changed({ page: page.id }); return true; } catch { failed(); return false; }
}
/** To the trash, with its subpages: from there it can come back. */
export async function trash(page: Page, pages: readonly Page[], then: () => void = () => {}): Promise<void> {
  const ids = new Set([page.id]);
  for (let grew = true; grew;) { grew = false; for (const p of pages) if (p.parent && ids.has(p.parent) && !ids.has(p.id) && p.trashedAt === null) { ids.add(p.id); grew = true; } }
  try { await (await library).patch([...ids], () => ({ trashedAt: Date.now() })); } catch { failed(); return; }
  changed();
  then();
  toast(ids.size > 1 ? msg('manage.trashedWith', { title: pageTitle(page), count: ids.size - 1 }) : msg('manage.trashed', { title: pageTitle(page) }), { label: msg('document.desfazer'), run: () => { void library.then((lib) => lib.patch([...ids], () => ({ trashedAt: null }))).then(() => changed(), failed); } });
}
export async function restore(page: Page): Promise<void> { if (await patch(page, { trashedAt: null, archivedAt: null })) toast(msg('manage.voltouParaAsPaginas', { title: pageTitle(page) })); }

/** Asked twice, because this one has no way back. */
export function confirm(from: HTMLElement, question: string, yes: string, run: () => void): void {
  const p = pop([h('p', {}, question), h('div', { class: 'nt-row' }, h('button', { type: 'button', class: 'nt-btn nt-danger', onclick: () => { p.close(); run(); } }, yes), h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => p.close(true) }, msg('manage.cancelar')))], { from, label: question, role: 'alertdialog', class: 'ed-ask' });
  p.el.querySelectorAll('button')[1]!.focus();
}
export const eraseForever = (from: HTMLElement, list: readonly Page[]): void => confirm(from, list.length === 1 ? msg('manage.eraseOne', { title: pageTitle(list[0]!) }) : msg('manage.eraseMany', { count: list.length }), msg('manage.excluirParaSempre'), () => { erasePages(list.map((p) => p.id)).then(() => toast(msg('manage.excluidoDesteNavegador')), failed); });

export function askName(from: HTMLElement, label: string, value: string, done: (name: string) => void): void {
  const field = h('input', { type: 'text', 'aria-label': label, placeholder: label, maxlength: String(LIMITS.folder), value });
  const keep = () => { const name = field.value.trim(); if (!name) { field.focus(); return; } p.close(true); done(name); };
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); keep(); } });
  const p = pop([h('div', { class: 'nt-row' }, field, h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: keep }, msg('manage.salvar')))], { from, label });
  field.focus();
  field.select();
}
export async function putFolder(folder: Partial<Folder> & { name: string }): Promise<string | null> {
  const f: Folder = { id: newId(), parent: null, createdAt: Date.now(), ...folder };
  try { await (await library).putFolder(f); changed(); return f.id; } catch { failed(); return null; }
}
/** Folders in the order they are read, each with how deep it is. */
export function folderTree(folders: readonly Folder[], parent: string | null = null, depth = 0): { folder: Folder; depth: number }[] {
  if (depth > 12) return [];
  return folders.filter((f) => f.parent === parent).flatMap((folder) => [{ folder, depth }, ...folderTree(folders, folder.id, depth + 1)]);
}
/** Where to: every folder but the ones it cannot go into. */
export function chooseFolder(from: HTMLElement, folders: readonly Folder[], now: string | null, not: string | null, done: (id: string | null) => void): void {
  const closed = not ? below(folders, not) : new Set<string>();
  menu([
    { label: msg('manage.foraDasPastas'), icon: 'notes', pressed: now === null, run: () => done(null) },
    ...folderTree(folders).filter((f) => !closed.has(f.folder.id)).map(({ folder, depth }): Item => ({ label: `${' '.repeat(depth * 2)}${folder.name}`, icon: 'folder', pressed: now === folder.id, run: () => done(folder.id) })),
    { label: msg('manage.novaPasta'), icon: 'plus', line: true, run: () => askName(from, msg('manage.nomeDaPasta'), '', (name) => void putFolder({ name }).then((id) => { if (id) done(id); })) },
  ], { from, label: msg('manage.moverPara') });
}
export function askTags(from: HTMLElement, page: Page, known: readonly string[]): void {
  let tags = [...page.tags];
  const box = h('div', { class: 'ed-tags' });
  const field = h('input', { type: 'text', placeholder: msg('manage.novaEtiqueta'), 'aria-label': msg('manage.novaEtiqueta'), maxlength: String(LIMITS.tag), list: 'ed-known-tags' });
  const store = () => { void patch(page, { tags }); draw(); };
  const add = (name: string) => { const t = name.trim().replace(/^#/, '').replace(/,/g, ' ').trim(); if (!t || tags.length >= LIMITS.tags || tags.some((x) => x.toLowerCase() === t.toLowerCase())) return; tags = [...tags, t]; store(); };
  const draw = () => box.replaceChildren(...tags.map((t) => h('button', { type: 'button', 'data-hue': hueOfTag(t), 'aria-label': msg('manage.remover', { t }), onclick: () => { tags = tags.filter((x) => x !== t); store(); field.focus(); } }, t, icon('close'))));
  field.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ',') && !e.isComposing) { e.preventDefault(); add(field.value); field.value = ''; } });
  pop([box, field, h('datalist', { id: 'ed-known-tags' }, known.map((k) => h('option', { value: k })))], { from, label: msg('manage.etiquetas'), class: 'ed-ask', onclose: () => { if (field.value.trim()) add(field.value); } });
  draw();
  field.focus();
}
export function askLink(from: HTMLElement, page: Page): void {
  const now = page.link ? `${page.link.kind}:${page.link.id}` : '';
  const select = h('select', { 'aria-label': msg('manage.sobreOQueEA') }, h('option', { value: '' }, msg('manage.nenhum')), linkOptions(TOPIC_LABEL).map((g) => h('optgroup', { label: g.group }, g.options.map((o) => h('option', { value: `${o.link.kind}:${o.link.id}` }, o.label)))));
  select.value = now;
  select.addEventListener('change', () => { const [kind, id] = select.value.split(':'); void patch(page, { link: kind ? { kind, id: id! } as Page['link'] : null }); });
  pop([h('label', { class: 'ed-label' }, msg('manage.aulaCursoMateriaOuDesafio'), select)], { from, label: msg('manage.vincularA'), class: 'ed-ask' });
  select.focus();
}
export interface MenuContext { pages: readonly Page[]; folders: readonly Folder[]; tags: readonly string[]; open(id: string): void; left(): void; extra?: Item[] }
export function pageMenu(from: HTMLElement, page: Page, { pages, folders, tags, open, left, extra = [] }: MenuContext): void {
  if (page.trashedAt !== null) {
    menu([{ label: msg('manage.restaurar'), icon: 'undo', run: () => void restore(page) }, { label: msg('manage.excluirParaSempre'), icon: 'trash', danger: true, run: () => eraseForever(from, [page]) }], { from, label: pageTitle(page) });
    return;
  }
  menu([
    { label: page.favorite ? msg('manage.tirarDosFavoritos') : msg('manage.favoritar'), icon: 'star', run: () => void patch(page, { favorite: !page.favorite }) },
    { label: msg('manage.moverPara2'), icon: 'folder', run: () => chooseFolder(from, folders, page.folder, null, (folder) => void patch(page, { folder, parent: null })) },
    { label: msg('manage.etiquetas2'), icon: 'tag', run: () => askTags(from, page, tags) },
    { label: msg('manage.vincularAUmaAula'), icon: 'link', run: () => askLink(from, page) },
    { label: msg('document.duplicar'), icon: 'copy', run: () => { void library.then((lib) => lib.duplicate(page.id)).then((made) => { changed(); if (made) open(made.id); }, failed); } },
    ...extra,
    { label: page.archivedAt ? msg('manage.tirarDoArquivo') : msg('manage.arquivar'), icon: 'archive', line: true, run: () => { void patch(page, { archivedAt: page.archivedAt ? null : Date.now() }).then((ok) => { if (ok) toast(page.archivedAt ? msg('manage.aPaginaVoltouParaA') : msg('manage.paginaArquivadaElaContinuaNa')); }); } },
    { label: msg('manage.moverParaALixeira'), icon: 'trash', danger: true, run: () => void trash(page, pages, left) },
  ], { from, label: pageTitle(page) });
}
