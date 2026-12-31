// The library in one press, and the word that it was done.
import { toast } from '../notes/store.ts';
import { change } from './kept.ts';
import { msg } from '../../i18n/words/learn.ts';

/** Keeps it, or lets it go if it was kept. false: it could not be stored, and the student was told. */
export async function save(key: string): Promise<boolean> {
  let now = false;
  const ok = await change(key, (item) => { now = !item.saved; return { ...item, saved: now }; });
  if (ok) toast(msg(now ? 'said.saved' : 'said.unsaved'));
  return ok;
}
