// The menu of a card: the same on every shelf and on every copy of the card.
import type { Item } from '../../lib/video/items.ts';
import { menu } from '../notes/editor/pop.ts';
import { toast } from '../notes/store.ts';
import { change, forget, share, toNotes } from './kept.ts';
import { msg } from '../../i18n/words/learn.ts';

export interface Card { key: string; title: string; /** Where it lives. */ source: string; /** Where this site shows it. */ place: string }
export const keyOfCard = (li: HTMLElement): string => li.dataset['item'] ?? li.dataset['copyOf'] ?? '';
export function cardOf(li: HTMLElement): Card {
  const key = keyOfCard(li);
  const link = li.querySelector<HTMLAnchorElement>('.title a')!;
  const title = (link.querySelector('[translate]') ?? link).textContent!.trim();
  return { key, title, source: li.dataset['source'] ?? link.href, place: link.href };
}

export function openMenu(button: HTMLButtonElement, item: Item | undefined): void {
  const li = button.closest<HTMLElement>('li')!;
  const { key, title, source, place } = cardOf(li);
  const kind = key.slice(0, key.indexOf(':'));
  const mark = (field: 'saved' | 'favorite' | 'later', on: 'said.saved' | 'said.favorite' | 'said.later', off: 'said.unsaved' | 'said.unfavorite' | 'said.unlater') => () => {
    const now = !item?.[field];
    void change(key, (i) => ({ ...i, [field]: now })).then((ok) => { if (ok) toast(msg(now ? on : off)); });
  };
  const done = item?.doneAt != null;
  // A video and a work are shared as a place of this site; a course, where it is.
  const address = kind === 'video' || kind === 'playlist' || 'work' in li.dataset ? place : source;
  menu([
    kind !== 'trail' && { label: msg(item?.saved ? 'card.saved' : 'card.save'), icon: 'bookmark', pressed: item?.saved ?? false, run: mark('saved', 'said.saved', 'said.unsaved') },
    kind !== 'trail' && { label: msg(item?.favorite ? 'card.isFavorite' : 'card.favorite'), icon: 'star', pressed: item?.favorite ?? false, run: mark('favorite', 'said.favorite', 'said.unfavorite') },
    kind !== 'trail' && { label: msg(item?.later ? 'card.isLater' : 'card.later'), icon: 'clock', pressed: item?.later ?? false, run: mark('later', 'said.later', 'said.unlater') },
    kind !== 'trail' && { label: msg(done ? 'card.isDone' : 'card.done'), icon: 'check', pressed: done, run: () => void change(key, (i) => ({ ...i, doneAt: done ? null : Date.now() })).then((ok) => { if (ok) toast(msg(done ? 'said.undone' : 'said.done')); }) },
    { label: msg('card.toNotes'), icon: 'notes', line: kind !== 'trail', run: () => void toNotes(key, title, source) },
    { label: msg('card.share'), icon: 'link', run: () => void share(title, address) },
    kind !== 'trail' && { label: msg('card.source'), icon: 'outside', run: () => { window.open(source, '_blank', 'noopener,noreferrer'); } },
    item !== undefined && item.from !== 'team' && { label: msg('card.remove'), icon: 'trash', line: true, run: () => void forget(key) },
  ], { from: button, label: msg('card.menu', { title }) });
}
