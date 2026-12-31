// What this browser remembers of the courses, on the Home: a course or a playlist is kept in the library of /cursos/ from its card,
// and the stops of a route say which ones the student opened or finished. Whoever never kept anything only gets the buttons: the
// library itself comes when there is something in it, or when the student asks for the first thing.
import type { Item } from '../../lib/video/items.ts';
import { still } from './chips.ts';

/** The name of the library (DB_NAME, src/lib/notes/db.ts), without bringing it. */
const LIBRARY = 'paulex-notes';
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-save]')];
const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
const library = () => import('../learn/kept.ts');

async function show(): Promise<void> {
  let items: Map<string, Item>;
  try { items = await (await library()).readItems(); } catch { return; }
  for (const b of buttons) b.setAttribute('aria-pressed', String(items.get(b.dataset['save']!)?.saved ?? false));
  for (const stop of stops) {
    const item = items.get(`course:${stop.dataset['stop']}`);
    const state = item?.doneAt != null ? 'done' : item?.openedAt ? 'opened' : '';
    stop.dataset['state'] = state;
    for (const word of stop.querySelectorAll<HTMLElement>('[data-when]')) word.hidden = word.dataset['when'] !== state;
  }
}
for (const b of buttons) {
  b.hidden = false;
  b.addEventListener('click', async () => {
    const { save } = await import('../learn/save.ts');
    if (await save(b.dataset['save']!) && !still.matches) b.querySelector('svg')!.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  });
}
// A course opens where it is, in another tab: here only that it was opened, as in /cursos/.
document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest('a[target=_blank]');
  const course = link?.closest<HTMLElement>('[data-stop]')?.dataset['stop'] ?? link?.closest<HTMLElement>('[data-resource-id]')?.dataset['resourceId'];
  if (course) void library().then(({ change }) => change(`course:${course}`, (item) => ({ ...item, openedAt: Date.now() })), () => undefined);
});
document.addEventListener('notes:changed', () => void show());

// Not every browser says which ones it has: then the library is opened to know.
const known = async (): Promise<boolean> => { try { return (await indexedDB.databases()).some((d) => d.name === LIBRARY); } catch { return true; } };
const look = () => void known().then((yes) => { if (yes) void show(); });
if (document.readyState === 'complete') look(); else addEventListener('load', look, { once: true });
