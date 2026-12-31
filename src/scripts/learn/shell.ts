// What every page of the courses and of the library has: the frame (src/scripts/notes/frame.ts) and the header, with its search. The search reads the
// catalogue that is in the page: nothing typed leaves the browser.
import { normalize } from '../../lib/search-normalize.ts';
import { queryOf } from '../../lib/learn/state.ts';
import { hashOf, readAddress } from '../../lib/video/address.ts';
import { h, url } from '../study/app.ts';
import { frame as makeFrame } from '../notes/frame.ts';
import { msg } from '../../i18n/words/notes.ts';
import { msg as say } from '../../i18n/words/learn.ts';

const form = document.querySelector<HTMLFormElement>('.lh [data-search]')!;
/** The environment this page is of: /cursos/ or /biblioteca/. */
export const base = form.dataset['base'] ?? '/cursos/';
const courses = base === '/cursos/';

export const frame = makeFrame({
  within: base,
  names: { fold: msg('shell.recolherBarraLateral'), unfold: msg('shell.abrirBarraLateral'), side: msg('shell.barraLateral'), menu: msg('shell.menu') },
});

const head = document.querySelector<HTMLElement>('.lh')!;
const field = head.querySelector<HTMLInputElement>('[data-search-field]')!;
const found = head.querySelector<HTMLElement>('[data-search-found]')!;
const list = found.querySelector('ul')!;
const template = head.querySelector<HTMLTemplateElement>('[data-suggest]')!;
const [opener, closer] = [head.querySelector<HTMLButtonElement>('[data-search-open]')!, head.querySelector<HTMLButtonElement>('[data-search-close]')!];

/** Where words go: /cursos/ and /biblioteca/ answer them themselves; any other page goes there. */
let go = (path: string): void => location.assign(url(path));
export const onSearch = (run: (path: string) => void): void => { go = run; };
export const setWords = (words: string): void => { if (document.activeElement !== field) field.value = words; };

/* ---- Theme. */
const theme = head.querySelector<HTMLDetailsElement>('[data-theme-menu]')!;
document.addEventListener('pointerdown', (e) => { if (!theme.contains(e.target as Node)) theme.open = false; });
theme.addEventListener('keydown', (e) => { if (e.key === 'Escape' && theme.open) { e.preventDefault(); theme.open = false; theme.querySelector('summary')!.focus(); } });
theme.addEventListener('focusout', (e) => { if (e.relatedTarget && !theme.contains(e.relatedTarget as Node)) theme.open = false; });

/* ---- On a narrow screen the search opens over the header. */
const searching = (on: boolean): void => {
  head.toggleAttribute('data-searching', on);
  if (on) field.focus(); else { shut(); if (opener.offsetParent) opener.focus({ preventScroll: true }); }
};
opener.hidden = false;
closer.hidden = false;
head.setAttribute('data-ready', '');
opener.addEventListener('click', () => searching(true));
closer.addEventListener('click', () => searching(false));

/* ---- Suggestions: a list the arrows walk, while the text stays in the field. */
const all = [...template.content.querySelectorAll<HTMLElement>('li')];
let at = -1;
field.setAttribute('role', 'combobox');
field.setAttribute('aria-autocomplete', 'list');
field.setAttribute('aria-controls', list.id);
field.setAttribute('aria-expanded', 'false');
function shut(): void { found.hidden = true; at = -1; field.setAttribute('aria-expanded', 'false'); field.removeAttribute('aria-activedescendant'); }
function point(next: number): void {
  const options = [...list.children] as HTMLElement[];
  at = options.length ? (next + options.length) % options.length : -1;
  options.forEach((o, i) => o.setAttribute('aria-selected', String(i === at)));
  if (at >= 0) { field.setAttribute('aria-activedescendant', options[at]!.id); options[at]!.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } else field.removeAttribute('aria-activedescendant');
}
const option = (text: string, path: string): HTMLElement => h('li', { role: 'option', 'data-go': path }, h('b', {}, text));
function suggest(): void {
  const typed = field.value.trim();
  if (!typed) { shut(); return; }
  const place = courses ? readAddress(typed) : null;
  const words = normalize(typed).split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
  const rows = place ? [option(say('header.openHere'), `/cursos/assistir/${hashOf(place)}`)] : [
    ...all.filter((li) => words.length > 0 && words.every((w) => ` ${li.dataset['words']}`.includes(` ${w}`))).slice(0, 7).map((li) => li.cloneNode(true) as HTMLElement),
    option(say(courses ? 'header.findAll' : 'header.findWorks', { words: typed.slice(0, 100) }), `${base}${queryOf({ words: typed.slice(0, 100) })}`),
  ];
  rows.forEach((li, i) => { li.id = `sugestao-${i}`; li.setAttribute('aria-selected', 'false'); });
  list.replaceChildren(...rows);
  found.hidden = false;
  found.scrollTop = 0;
  at = -1;
  field.removeAttribute('aria-activedescendant');
  field.setAttribute('aria-expanded', 'true');
}
const leave = (path: string): void => { shut(); head.removeAttribute('data-searching'); field.blur(); go(path); };
let wait = 0;
field.addEventListener('input', () => { clearTimeout(wait); wait = window.setTimeout(suggest, 80); });
field.addEventListener('focus', suggest);
field.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.hidden) suggest(); point(e.key === 'ArrowDown' ? at + 1 : at < 0 ? -1 : at - 1); }
  else if (e.key === 'Escape') { e.preventDefault(); if (found.hidden && head.hasAttribute('data-searching')) searching(false); else shut(); }
});
form.addEventListener('focusout', (e) => { if (!form.contains(e.relatedTarget as Node | null)) shut(); });
// The list is pressed before the field loses the focus.
list.addEventListener('pointerdown', (e) => e.preventDefault());
list.addEventListener('click', (e) => { const li = (e.target as Element).closest<HTMLElement>('[data-go]'); if (li) leave(li.dataset['go']!); });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(wait);
  const chosen = at >= 0 ? (list.children[at] as HTMLElement | undefined)?.dataset['go'] : undefined;
  const typed = field.value.trim();
  const place = courses ? readAddress(typed) : null;
  if (chosen) leave(chosen); else if (place) leave(`/cursos/assistir/${hashOf(place)}`); else if (typed) leave(`${base}${queryOf({ words: typed.slice(0, 100) })}`);
});
// The key of the search in most places where one studies.
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || (e.target as Element).closest('input, textarea, select, [contenteditable], dialog')) return;
  e.preventDefault();
  if (opener.offsetParent) searching(true); else field.focus();
});
