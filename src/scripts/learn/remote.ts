// The search of YouTube, through the function of docs/videos.md. Only when the student asks for it (each search spends a share of what
// YouTube allows in a day), one at a time, with what was found already kept in memory. In the site only when it was built with the
// address of that function.
import { createApi, type Answer, type Found, type FoundKind } from '../../lib/video/api.ts';
import { channelAddress } from '../../lib/video/address.ts';
import { clean, type Item } from '../../lib/video/items.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { change } from './kept.ts';
import { language } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/learn.ts';

type Draw = (of: { kind: 'video' | 'playlist'; id: string; title: string; by: string; cover: string | null }) => HTMLElement;
export const connect = (origin: string) => createApi(origin, (address, options) => fetch(address, { ...options, credentials: 'omit', referrerPolicy: 'origin' }));
export function why(answer: Extract<Answer, { ok: false }>): string {
  if (answer.why === 'dropped') return '';
  if (answer.why === 'busy') return msg('remote.busy', { count: answer.wait });
  return msg(({ offline: 'remote.offline', quota: 'remote.quota', gone: 'remote.none', broken: 'remote.broken' } as const)[answer.why]);
}

export function remote(origin: string, root: HTMLElement, draw: Draw): void {
  const api = connect(origin);
  const box = root.querySelector<HTMLElement>('[data-remote]')!;
  const form = box.querySelector<HTMLFormElement>('[data-remote-form]')!;
  const [field, kind] = [form.querySelector('input')!, form.querySelector('select')!];
  const says = h('p', { class: 'nt-small', role: 'status' });
  const list = h('ul', { class: 'cards', role: 'list', 'data-remote-list': true });
  // The columns are the ones of the page's own cards.
  for (const name of root.querySelector('.cards')!.getAttributeNames()) if (name.startsWith('data-astro')) list.setAttribute(name, '');
  const more = h('button', { class: 'nt-btn', type: 'button', hidden: true }, msg('remote.more'));
  const found = h('div', { class: 'lr-found', hidden: true }, says, list, more);
  root.querySelector('[data-tools]')!.after(found);
  let next: string | null = null;
  let last: { words: string; kind: FoundKind } | null = null;

  const card = (f: Found): HTMLElement => {
    if (f.kind === 'channel') return h('li', { class: 'lr-channel' }, icon('video'), h('a', { href: channelAddress(f.id), target: '_blank', rel: 'noopener noreferrer' }, f.title), h('span', { class: 'nt-small nt-muted' }, msg('card.channel')));
    const el = draw({ kind: f.kind, id: f.id, title: f.title, by: f.author, cover: f.kind === 'video' ? f.id : null });
    // What it is called is known now: kept with it if the student does something with it, for thirty days at most.
    el.addEventListener('click', () => void change(`${f.kind}:${f.id}`, (i: Item) => ({ ...i, said: { title: clean(f.title), author: clean(f.author), at: Date.now() }, from: i.from === 'address' ? i.from : 'search' }), true), { capture: true });
    return el;
  };
  async function ask(page: string | null): Promise<void> {
    const wanted = last!;
    says.textContent = msg('remote.searching');
    found.hidden = false;
    more.hidden = true;
    if (!page) list.replaceChildren(...Array.from({ length: 4 }, () => h('li', { class: 'lc-wait', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'))));
    const answer = await api.search({ ...wanted, language: language.slice(0, 2), page });
    // Another search took its place.
    if (wanted !== last || (!answer.ok && answer.why === 'dropped')) return;
    if (!page) list.replaceChildren();
    if (!answer.ok) { says.textContent = why(answer); more.hidden = true; return; }
    list.append(...answer.items.map(card));
    says.textContent = answer.items.length || page ? msg('remote.note') : msg('remote.none');
    next = answer.next;
    more.hidden = !next;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const words = field.value.replace(/\s+/g, ' ').trim();
    // The function answers from two characters on.
    if (words.length < 2) { field.focus(); return; }
    last = { words, kind: kind.value as FoundKind };
    void ask(null);
  });
  more.addEventListener('click', () => { if (next) void ask(next); });
  // It belongs to Videoaulas, as the form does.
  const tools = root.querySelector<HTMLElement>('[data-tools]')!;
  new MutationObserver(() => { found.hidden = tools.hidden || !last; }).observe(tools, { attributeFilter: ['hidden'] });
}
