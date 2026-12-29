// Anotações: the list and the open page. The address keeps which one is open (#id), so back works.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { emptyNote, noteTitle } from '../../lib/notes/notes.ts';
import { dateTime, h, url } from '../study/app.ts';
import { download, editor, type Editor } from './editor.ts';
import { icon } from './dom.ts';
import { say } from './motion.ts';
import { notes, toast } from './store.ts';

const root = document.querySelector<HTMLElement>('[data-pages]')!;
const list = root.querySelector<HTMLElement>('[data-list]')!;
const page = root.querySelector<HTMLElement>('[data-page]')!;
const empty = page.querySelector<HTMLElement>('[data-empty]')!;
const warning = root.querySelector<HTMLElement>('[data-unreadable]')!;
const state = h('span', { role: 'status' });
const holder = h('div');
const base = location.pathname + location.search;
let current: Editor | null = null;

const create = () => { location.hash = emptyNote(Date.now()).id; };
for (const b of root.querySelectorAll<HTMLButtonElement>('[data-new]')) { b.hidden = false; b.addEventListener('click', create); }

function drawList(): void {
  const { notes: all, unreadable } = notes.list();
  const id = current?.note.id;
  list.replaceChildren(...all.map((n) => h('li', {}, h('a', { href: `#${n.id}`, 'aria-current': n.id === id ? 'page' : null }, h('strong', {}, noteTitle(n)), h('span', {}, n.lesson ? `${TOPIC_LABEL[n.lesson]}, ${dateTime(n.updatedAt)}` : dateTime(n.updatedAt))))));
  if (!all.length) list.replaceChildren(h('li', { class: 'nt-muted' }, 'Suas páginas aparecem aqui.'));
  warning.hidden = !unreadable;
  warning.textContent = `${unreadable === 1 ? '1 página guardada não pôde ser lida e foi mantida' : `${unreadable} páginas guardadas não puderam ser lidas e foram mantidas`} como está.`;
}

function show(): void {
  const id = location.hash.slice(1);
  if (current?.note.id === id) return;
  current?.close();
  current = null;
  const known = /^[a-z0-9-]{1,64}$/.test(id);
  root.toggleAttribute('data-open', known);
  if (!known) { page.replaceChildren(empty); drawList(); return; }
  const note = notes.get(id) ?? emptyNote(Date.now(), { id });
  page.replaceChildren(h('div', { class: 'nb-tools' },
    h('a', { class: 'nt-btn nt-quiet nb-back', href: base }, icon('back'), 'Páginas'), state,
    h('span', { class: 'nt-row' },
      note.lesson ? h('a', { class: 'nt-btn nt-quiet', href: url(`/notes/aulas/${note.lesson}/`) }, 'Abrir a aula') : null,
      h('button', { class: 'nt-btn nt-quiet nt-square', type: 'button', 'aria-label': 'Exportar em Markdown', title: 'Exportar em Markdown', onclick: () => { if (current) download(current.note); } }, icon('export')),
      h('button', { class: 'nt-btn nt-quiet nt-square', type: 'button', 'aria-label': 'Apagar página', title: 'Apagar página', onclick: remove }, icon('trash')))), holder);
  current = editor(holder, note, (text) => say(state, text));
  drawList();
  // A new page opens on its title; one that exists is left for reading.
  if (!note.updatedAt) holder.querySelector('textarea')!.focus();
}

function remove(): void {
  if (!current) return;
  current.flush();
  const gone = current.note;
  current.close();
  current = null;
  if (gone.updatedAt && !notes.remove(gone.id)) { toast('Não foi possível apagar esta página.'); return; }
  history.replaceState(null, '', base);
  show();
  document.dispatchEvent(new CustomEvent('notes:changed'));
  if (gone.updatedAt) toast(`“${noteTitle(gone)}” foi apagada.`, { label: 'Desfazer', run: () => {
    if (notes.save(gone, 0, Date.now()) !== 'saved') { toast('Não foi possível recuperar a página.'); return; }
    document.dispatchEvent(new CustomEvent('notes:changed'));
    location.hash = gone.id;
  } });
}

// A saved copy has a new name: the address follows it.
document.addEventListener('notes:changed', () => {
  if (current && location.hash.slice(1) !== current.note.id) history.replaceState(null, '', `#${current.note.id}`);
  drawList();
});
window.addEventListener('hashchange', show);
window.addEventListener('storage', drawList);
root.querySelector('.nb-list')!.addEventListener('click', (e) => { if ((e.target as Element).closest('a[href^="#"]')) current?.flush(); });
page.addEventListener('click', (e) => {
  const back = (e.target as Element).closest('.nb-back');
  if (back && !(e as MouseEvent).metaKey && !(e as MouseEvent).ctrlKey) { e.preventDefault(); current?.flush(); history.pushState(null, '', base); show(); }
});
window.addEventListener('popstate', show);
show();
