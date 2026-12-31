// The student's library in Notes+: what was kept in the library, in the courses and beside the videos, each leading back to where it is.
import { nameOf, type Item } from '../../lib/video/items.ts';
import { hashOf } from '../../lib/video/address.ts';
import { h, url } from '../study/app.ts';
import { library, onChange } from './store.ts';
import { msg } from '../../i18n/words/notes.ts';

const root = document.querySelector<HTMLElement>('[data-kept]')!;
const ways = root.firstElementChild!;
const known = new Map([...document.querySelectorAll<HTMLTemplateElement>('template[data-kept-of]')].map((t) => [t.dataset['keptOf']!, t.dataset]));

function row(item: Item): HTMLElement | null {
  const of = known.get(`${item.kind}:${item.id}`);
  // A course or a work that left the catalogue has no name here: it is still in Seus dados and in the copy.
  if (!of && (item.kind === 'work' || item.kind === 'course')) return null;
  const why = [item.favorite ? msg('kept.favorite') : '', item.saved ? msg('kept.saved') : '', item.later ? msg('kept.later') : ''].filter(Boolean).join(', ');
  const outside = item.kind === 'course';
  const href = item.kind === 'work' ? url(`/biblioteca/?obra=${item.id}`) : item.kind === 'course' ? of!['href']! : url(`/cursos/assistir/${hashOf(item.kind === 'video' ? { video: item.id, list: item.list } : { list: item.id })}`);
  const by = of?.['by'] ?? item.said?.author ?? '';
  return h('li', {}, h('a', { href, target: outside ? '_blank' : null, rel: outside ? 'noopener noreferrer' : null },
    h('strong', { translate: 'no' }, of?.['title'] ?? (nameOf(item) || msg('kept.unnamed'))), h('span', {}, by ? h('bdi', { translate: 'no' }, by) : null, by ? `, ${why}` : why, outside ? h('span', { class: 'sr-only' }, ` (${msg('kept.newTab')})`) : null)));
}
async function draw(): Promise<void> {
  const items = (await (await library).items()).filter((i) => i.saved || i.favorite || i.later).sort((a, b) => b.addedAt - a.addedAt || (a.id < b.id ? -1 : 1));
  const groups = ([['kept.works', ['work']], ['kept.courses', ['course']], ['kept.videos', ['video', 'playlist']]] as const)
    .map(([title, kinds]) => ({ title: msg(title), rows: items.filter((i) => (kinds as readonly string[]).includes(i.kind)).map(row).filter((el) => el !== null) })).filter((g) => g.rows.length);
  root.replaceChildren(...(groups.length ? groups.map((g) => h('section', { class: 'lb-kept' }, h('h3', {}, g.title), h('ul', { class: 'lb-grid', role: 'list' }, g.rows))) : [h('p', { class: 'nt-muted' }, msg('kept.none')), ways]));
}
const refresh = () => { draw().catch(() => {}); };
refresh();
onChange(refresh);
