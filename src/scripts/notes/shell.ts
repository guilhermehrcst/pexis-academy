// What every Notes+ page has: the frame (frame.ts), the recent pages and the search.
import { pageTitle } from '../../lib/notes/model.ts';
import { h, url } from '../study/app.ts';
import { library, onChange } from './store.ts';
import { frame } from './frame.ts';
import { openFinder } from './finder.ts';
import { msg } from '../../i18n/words/notes.ts';

const { closeDrawer } = frame({
  within: '/notes/',
  names: { fold: msg('shell.recolherBarraLateral'), unfold: msg('shell.abrirBarraLateral'), side: msg('shell.barraLateral'), menu: msg('shell.menu') },
});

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

/* ---- Without a connection. After everything else, and not for who asked the browser to spare data. */
const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
if (import.meta.env.PROD && 'serviceWorker' in navigator && !saving) {
  const ask = () => setTimeout(() => { navigator.serviceWorker.register(url('/notes/sw.js'), { scope: url('/notes/'), updateViaCache: 'none' }).catch(() => { /* the site works as it did, with a connection */ }); }, 1500);
  if (document.readyState === 'complete') ask(); else addEventListener('load', ask, { once: true });
}
