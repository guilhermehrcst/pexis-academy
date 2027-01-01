// What every Notes+ page has: the frame (frame.ts), the recent pages and the search.
import { pageTitle } from '../../lib/notes/model.ts';
import { h, url } from '../study/app.ts';
import { library, onChange } from './store.ts';
import { frame } from './frame.ts';
import { openFinder } from './finder.ts';
import { msg } from '../../i18n/words/notes.ts';
import { offline } from '../offline.ts';
import { scrollable } from '../scrollable.ts';

const { closeDrawer } = frame({
  within: '/notes/',
  names: { fold: msg('shell.recolherBarraLateral'), unfold: msg('shell.abrirBarraLateral'), side: msg('shell.barraLateral'), menu: msg('shell.menu') },
});

scrollable(document.querySelectorAll<HTMLElement>('.ls-formula'), () => msg('shell.formula'));

/* ---- Recent pages. */
const recent = document.querySelector<HTMLElement>('[data-recent]')!;
async function drawRecent(): Promise<void> {
  const list = (await (await library).pages()).filter((p) => p.trashedAt === null && p.archivedAt === null).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  recent.hidden = !list.length;
  recent.querySelector('ul')!.replaceChildren(...list.map((n) => h('li', {}, h('a', { class: 'nt-item', href: `${url('/notes/anotacoes/')}#${n.id}` }, h('span', {}, pageTitle(n))))));
}
const recents = () => { drawRecent().catch(() => {}); };
recents();
onChange(recents);

/* ---- Search. */
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-find-open]')) {
  b.hidden = false;
  if (/Mac|iPad|iPhone/.test(navigator.platform)) b.querySelector('kbd')!.textContent = '⌘ K';
  b.addEventListener('click', () => { closeDrawer(); openFinder(); });
}
document.addEventListener('keydown', (e) => {
  if (!e.defaultPrevented && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); openFinder(); }
});

offline('/notes/');
