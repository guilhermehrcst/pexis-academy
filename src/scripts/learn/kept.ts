// What this browser remembers of the courses, playlists and videos (src/lib/video/items.ts), read and changed from the pages of the
// courses.
import { fresh, isEmpty, newItem, type Item, type Kind } from '../../lib/video/items.ts';
import { firstLines, pageFor } from '../../lib/learn/pages.ts';
import { newPage } from '../../lib/notes/model.ts';
import { url } from '../study/app.ts';
import { changed, keepStored, library, toast } from '../notes/store.ts';
import { msg } from '../../i18n/words/learn.ts';

export async function readItems(): Promise<Map<string, Item>> {
  const now = Date.now();
  return new Map((await (await library).items()).map((i) => [`${i.kind}:${i.id}`, fresh(i, now)]));
}
/** Changes one, or starts it. What is left with nothing worth keeping is not kept. false: it could not be stored. */
export async function change(key: string, how: (item: Item) => Item, quiet = false): Promise<boolean> {
  const at = key.indexOf(':');
  try {
    await (await library).changeItem(key, (there) => { const next = how(there ?? newItem(key.slice(0, at) as Kind, key.slice(at + 1), Date.now())); return isEmpty(next) ? null : next; });
    keepStored();
    if (!quiet) changed({});
    return true;
  } catch {
    if (!quiet) toast(msg('said.failed'));
    return false;
  }
}
/** Takes a record away, and gives it back when asked. */
export async function forget(key: string): Promise<void> {
  let gone: Item | null = null;
  const put = async (item: Item | null) => { await (await library).changeItem(key, (there) => { gone = there; return item; }); changed({}); };
  try {
    await put(null);
    const back = gone as Item | null;
    toast(msg('said.removed'), back ? { label: msg('said.undo'), run: () => void put(back) } : undefined);
  } catch { toast(msg('said.failed')); }
}

const openPage = (id: string) => ({ label: msg('said.open'), run: () => location.assign(`${url('/notes/anotacoes/')}#${id}`) });
/** The page of the notebook about it: made once, with where it is. */
export async function toNotes(key: string, title: string, href: string): Promise<void> {
  const id = pageFor(key);
  try {
    const lib = await library;
    const there = await lib.page(id);
    if (there) {
      if (there.trashedAt !== null) { await lib.patch([id], () => ({ trashedAt: null })); changed({ page: id }); }
      toast(msg('said.pageThere'), openPage(id));
      return;
    }
    const saved = await lib.save(newPage({ id, title: title.slice(0, 200) }), { kind: 'document', doc: firstLines(title, href) });
    if (saved.result !== 'saved') { toast(msg('said.pageFailed')); return; }
    keepStored();
    changed({ page: id });
    toast(msg('said.page'), openPage(id));
  } catch { toast(msg('said.pageFailed')); }
}
export async function share(title: string, address: string): Promise<void> {
  const data = { title, url: address };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    // Closed without choosing: nothing to say.
    try { await navigator.share(data); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(address); toast(msg('said.copied')); } catch { toast(msg('said.copy', { address })); }
}
