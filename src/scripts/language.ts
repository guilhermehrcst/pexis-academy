// Choosing the language of the interface (src/components/LangPicker.astro): a button and a list with a search, in the pattern of a
// combobox. The choice is kept in this browser and the page loads again in it; nothing of what the student wrote changes.
import { language } from '../i18n/core.ts';

const box = document.querySelector<HTMLElement>('[data-lang]')!;
const button = box.querySelector<HTMLButtonElement>('[data-lang-open]')!;
const pop = box.querySelector<HTMLElement>('[data-lang-pop]')!;
const search = pop.querySelector('input')!;
const list = pop.querySelector('ul')!;
const none = pop.querySelector<HTMLElement>('[data-lang-none]')!;
const options = [...list.querySelectorAll<HTMLLIElement>('li')];
const shown = () => options.filter((o) => !o.hidden);
let at: HTMLLIElement | null = null;

const go = (option: HTMLLIElement | null | undefined): void => {
  at?.removeAttribute('data-at');
  at = option ?? null;
  at?.setAttribute('data-at', '');
  at?.scrollIntoView({ block: 'nearest' });
  for (const el of [search, list]) if (at) el.setAttribute('aria-activedescendant', at.id); else el.removeAttribute('aria-activedescendant');
};
const plain = (text: string) => text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
const filter = (): void => {
  const asked = plain(search.value.trim());
  for (const o of options) o.toggleAttribute('hidden', !plain(o.dataset['find']!).includes(asked));
  const left = shown();
  none.textContent = left.length ? '' : none.dataset['text']!;
  go(asked ? left[0] : left.find((o) => o.dataset['code'] === language));
};
const open = (yes: boolean): void => {
  pop.hidden = !yes;
  button.setAttribute('aria-expanded', String(yes));
  if (!yes) return;
  search.value = '';
  // Shown first: an option is brought into view only once it has a place. A touch keyboard waits to be asked for.
  (matchMedia('(pointer: coarse)').matches ? list : search).focus({ preventScroll: true });
  filter();
};
const choose = (option: HTMLLIElement | null): void => {
  if (!option) return;
  open(false);
  button.focus();
  if (option.dataset['code'] === language) return;
  try { localStorage.setItem('paulex.lang', option.dataset['code']!); } catch { return; }
  location.reload();
};

for (const o of options) o.setAttribute('aria-selected', String(o.dataset['code'] === language));
box.querySelector('[data-lang-name]')!.textContent = options.find((o) => o.dataset['code'] === language)!.querySelector('span')!.textContent;
box.hidden = false;

button.addEventListener('click', () => open(Boolean(pop.hidden)));
search.addEventListener('input', filter);
list.addEventListener('click', (e) => choose((e.target as Element).closest('li')));
pop.addEventListener('keydown', (e) => {
  const all = shown();
  const i = at ? all.indexOf(at) : -1;
  const to = { ArrowDown: all[(i + 1) % all.length], ArrowUp: all[(i - 1 + all.length) % all.length], Home: all[0], End: all.at(-1) }[e.key];
  if (to) go(to); else if (e.key === 'Enter') choose(at); else if (e.key === 'Escape') { open(false); button.focus(); } else return;
  e.preventDefault();
  e.stopPropagation();
});
document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !box.contains(e.target as Node)) open(false); });
box.addEventListener('focusout', (e) => { if (!pop.hidden && e.relatedTarget && !box.contains(e.relatedTarget as Node)) open(false); });
