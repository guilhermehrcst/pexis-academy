// The library alive (src/pages/biblioteca/index.astro). As in the courses (src/scripts/learn/discover.ts), the address is the state: every
// click is a link kept by the history. The cards are the ones of the page: an answer borrows them from their shelves and gives them back.
import { isStart, KEPT, matches, queryOf, readState, type Facets, type State } from '../../lib/library/state.ts';
import { latest, shows, type Item, type View } from '../../lib/video/items.ts';
import { h, url } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { reduced } from '../notes/motion.ts';
import { library, onChange, toast } from '../notes/store.ts';
import { change, readItems, share, toNotes } from '../learn/kept.ts';
import { openMenu } from '../learn/menu.ts';
import { frame, onSearch, setWords } from '../learn/shell.ts';
import { practiceAddress } from '../../lib/code/practice.ts';
import type { LanguageId } from '../../lib/code/languages.ts';
import { msg } from '../../i18n/words/library.ts';
import { intl } from '../../i18n/core.ts';
import { LICENCE_URL } from '../../lib/library/licences.ts';

const BASE = '/biblioteca/';
const root = document.querySelector<HTMLElement>('[data-works]')!;
const $ = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
const list = (el: HTMLElement, name: string): string[] => (el.dataset[name] ?? '').split(' ').filter(Boolean);
interface Entry { el: HTMLElement; id: string; key: string; url: string; home: HTMLElement; facets: Facets }
const entries: Entry[] = [...root.querySelectorAll<HTMLElement>('li[data-work]')].map((el) => ({
  el, id: el.dataset['work']!, key: el.dataset['item']!, url: el.dataset['source']!, home: el.parentElement!,
  facets: { format: el.dataset['format']!, categories: list(el, 'categories'), language: el.dataset['language']!, source: el.dataset['from']!, paths: list(el, 'paths'), words: el.dataset['words']! },
}));
const byId = new Map(entries.map((e) => [e.id, e]));
const byKey = new Map(entries.map((e) => [e.key, e]));
const found = $('[data-found]');
const shelves = $('[data-shelves]');
const one = $('[data-one]');
const fine = $<HTMLFormElement>('[data-fine]');
const FINE = ['category', 'language', 'source', 'path'] as const;
const pick = (name: (typeof FINE)[number]): HTMLSelectElement => fine.querySelector<HTMLSelectElement>(`[name="${name}"]`)!;
const VIEW: Readonly<Record<(typeof KEPT)[number], View>> = { salvos: 'saved', favoritos: 'favorite', historico: 'history' };
const NAME = { salvos: 'nav.saved', favoritos: 'nav.favorites', historico: 'nav.history' } as const;
const NONE = { salvos: 'mine.savedNone', favoritos: 'mine.favoritesNone', historico: 'mine.historyNone' } as const;

let state: State = readState(location.search);
let items = new Map<string, Item>();
let kept: 'yes' | 'soon' | 'no' = 'soon';
const siteTitle = document.title;

// The page opens a work here first; without the script the title leads to the source.
for (const e of entries) {
  const a = e.el.querySelector<HTMLAnchorElement>('.title a')!;
  a.href = url(`${BASE}${queryOf({ work: e.id })}`);
  a.removeAttribute('target');
  a.removeAttribute('rel');
  a.querySelector('.sr-only')?.remove();
  e.el.querySelector<HTMLButtonElement>('[data-card-menu]')!.hidden = false;
}
/** Another copy of a card, for a shelf that repeats what another has. */
function copyOf(e: Entry): HTMLElement {
  const el = e.el.cloneNode(true) as HTMLElement;
  el.removeAttribute('data-item');
  el.dataset['copyOf'] = e.key;
  el.hidden = false;
  return el;
}
function drawStates(): void {
  for (const el of root.querySelectorAll<HTMLElement>('li[data-work]')) {
    const item = items.get(byId.get(el.dataset['work']!)!.key);
    el.querySelector('.lc-state')?.remove();
    if (item && (item.saved || item.favorite)) el.querySelector('.text')!.append(h('p', { class: 'lc-state' }, icon(item.favorite ? 'star' : 'bookmark'), h('span', {}, msg(item.favorite ? 'work.isFavorite' : 'work.saved'))));
  }
}

/* ---- What is shown. */
const optionOf = (name: (typeof FINE)[number], s: State): string | null => (s[name] ? [...pick(name).options].find((o) => o.value === s[name])?.textContent!.trim() ?? null : null);
function titleOf(s: State): string {
  const parts = [...(s.kept ? [msg(NAME[s.kept])] : []), ...(s.format ? [msg(`format.${s.format}`)] : []), ...FINE.flatMap((n) => optionOf(n, s) ?? [])];
  if (s.words) parts.unshift(msg('found.for', { words: s.words }));
  return parts.join(' · ');
}
const chips = [...root.querySelectorAll<HTMLAnchorElement>('[data-format-chip]')];
const places = [...document.querySelectorAll<HTMLAnchorElement>('[data-sidebar] a.nt-item')].filter((a) => new URL(a.href).pathname === url(BASE)).map((a) => [a, queryOf(readState(new URL(a.href).search))] as const);

function draw(): void {
  const open = state.work ? byId.get(state.work) ?? null : null;
  const rest = { ...state, work: null };
  const mode = state.work ? 'one' : isStart(state) ? 'explore' : 'found';
  root.dataset['live'] = '';
  root.dataset['mode'] = mode;
  shelves.hidden = mode !== 'explore';
  one.hidden = !open;
  $('[data-opening]').hidden = mode !== 'explore';
  $('[data-bar]').hidden = mode === 'one';
  $('[data-answer]').hidden = mode !== 'found';
  let count = 0;
  if (mode === 'found') {
    const right = entries.filter((e) => matches(e.facets, state));
    const order = state.kept ? latest([...items.values()].filter((i) => shows(i, VIEW[state.kept!], new Set()))).flatMap((i) => right.find((e) => e.key === `${i.kind}:${i.id}`) ?? []) : right;
    found.replaceChildren(...order.map((e) => e.el));
    count = order.length;
    $('[data-answer-title]').textContent = titleOf(state);
    $('[data-answer-count]').textContent = count ? msg('found.count', { count }) : '';
    $('[data-clear]').hidden = isStart({ ...state, kept: null });
    $<HTMLAnchorElement>('[data-clear]').href = url(`${BASE}${queryOf({ kept: state.kept })}`);
    const why = $('[data-answer-why]');
    why.hidden = !state.kept;
    why.textContent = state.kept ? msg(kept === 'no' ? 'mine.error' : 'mine.local') : '';
  }
  found.hidden = mode !== 'found';
  // Given back in the order of the page.
  for (const e of entries) if (mode !== 'found' || e.el.parentElement !== found) e.home.append(e.el);
  // In an answer the titles come right after the title of the page; on a shelf, after the one of the shelf.
  for (const e of entries) e.el.querySelector('.title')!.setAttribute('aria-level', e.el.parentElement === found ? '2' : '3');
  const none = $('[data-none]');
  const gone = mode === 'one' && !open;
  none.hidden = !(gone || (mode === 'found' && !count && !(state.kept && kept === 'soon')));
  const plain = state.kept && isStart({ ...state, kept: null });
  $('[data-none-title]').textContent = gone ? msg('work.gone') : plain ? msg(NONE[state.kept!]) : msg('found.none');
  $('[data-none-why]').hidden = gone || !!plain;
  if (mode === 'explore') {
    const read = latest([...items.values()].filter((i) => i.openedAt)).flatMap((i) => byKey.get(`${i.kind}:${i.id}`) ?? []).slice(0, 8);
    const shelf = $('[data-shelf="reading"]');
    shelf.hidden = !read.length;
    shelf.querySelector('ul')!.replaceChildren(...read.map(copyOf));
  }
  if (open) drawOne(open, rest);
  for (const n of FINE) pick(n).value = state[n] ?? '';
  for (const a of chips) {
    const f = a.dataset['formatChip'] || null;
    if (state.format === f) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    a.href = url(`${BASE}${queryOf({ ...rest, format: f as State['format'] })}`);
  }
  for (const [a, query] of places) if (query === queryOf(state)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  const title = open ? open.el.querySelector('.title')!.textContent!.trim() : titleOf(state);
  document.title = title ? `${title} | Paulex Edu` : siteTitle;
  setWords(state.words);
  drawStates();
  document.documentElement.removeAttribute('data-wait');
}

/* ---- One work. */
const day = (iso: string): string => intl.date(new Date(`${iso}T00:00:00Z`), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const sourceName = (e: Entry): string => pick('source').querySelector<HTMLOptionElement>(`option[value="${e.facets.source}"]`)!.textContent!;
const textOf = (e: Entry, part: string): string => e.el.querySelector(part)!.textContent!.trim();
function drawOne(e: Entry, rest: State): void {
  const d = e.el.dataset;
  $('[data-one-cover]').replaceChildren(e.el.querySelector('.wk-cover')!.cloneNode(true));
  const title = $('[data-one-title]');
  title.textContent = textOf(e, '.title');
  title.toggleAttribute('data-long', title.textContent.length > 60);
  $('[data-one-by]').textContent = textOf(e, '.by');
  $('[data-one-note]').textContent = textOf(e, '.note');
  $<HTMLAnchorElement>('[data-back]').href = url(`${BASE}${queryOf(rest)}`);
  const item = items.get(e.key);
  $('[data-do="read"]').hidden = !d['file'];
  $('[data-do="own"]').hidden = !!d['file'];
  const source = $<HTMLAnchorElement>('[data-do="source"]');
  source.href = e.url;
  source.classList.toggle('nt-solid', !d['file']);
  $('[data-source-label]').textContent = msg('work.sourceAt', { name: sourceName(e) });
  $('[data-one-why]').textContent = msg(d['file'] ? 'work.hereWhy' : 'work.thereWhy');
  for (const [mark, off, on] of [['saved', 'work.save', 'work.saved'], ['favorite', 'work.favorite', 'work.isFavorite']] as const) {
    const b = $(`[data-do="${mark}"]`);
    b.setAttribute('aria-pressed', String(item?.[mark] ?? false));
    b.querySelector('span')!.textContent = msg(item?.[mark] ? on : off);
  }
  const licence = d['licence'] as keyof typeof LICENCE_URL;
  const row = (name: string, value: string | Node, own = false): HTMLElement => h('div', {}, h('dt', {}, name), h('dd', own ? { translate: 'no' } : {}, value));
  const address = LICENCE_URL[licence];
  $('[data-one-facts]').replaceChildren(
    row(msg('work.format'), msg(`one.${d['format'] as NonNullable<State['format']>}`)),
    ...(d['year'] ? [row(msg('work.year'), d['year'])] : []),
    row(msg('work.language'), msg(`language.${d['language'] as 'pt' | 'en' | 'es'}`)),
    row(msg('work.subjects'), intl.list(e.facets.categories.map((c) => msg(`category.${c as NonNullable<State['category']>}`)))),
    ...(d['venue'] ? [row(msg('work.venue'), d['venue'], true)] : []),
    ...(d['pages'] ? [row(msg('work.pages'), d['pages'])] : []),
    row(msg('work.from'), h('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer', translate: 'no' }, new URL(e.url).hostname.replace(/^www\./, ''))),
    h('div', {}, h('dt', {}, msg('work.licence')), h('dd', {}, msg(`licence.${licence}`), address ? h('div', { class: 'wk-terms' }, h('a', { href: address, target: '_blank', rel: 'noopener noreferrer' }, msg('work.licenceRead'))) : null)),
    row(msg('work.checked'), day(d['checked']!)),
  );
  const ways = $('[data-ways]');
  for (const li of ways.querySelectorAll<HTMLElement>('[data-for]')) li.hidden = !li.dataset['for']!.split(' ').includes(e.el.dataset['work']!);
  ways.hidden = !ways.querySelector('li:not([hidden])');
  // The project that is made there knows the way back to this work.
  for (const a of ways.querySelectorAll<HTMLAnchorElement>('li:not([hidden]) [data-code]')) a.href = url(practiceAddress(a.dataset['code'] as LanguageId, { path: `${BASE}${queryOf({ work: d['work']! })}`, title: title.textContent }));
  const near = entries.filter((x) => x !== e && x.facets.categories[0] === e.facets.categories[0]);
  const at = entries.indexOf(e);
  const related = [...near].sort((a, b) => ((entries.indexOf(a) - at + entries.length) % entries.length) - ((entries.indexOf(b) - at + entries.length) % entries.length)).slice(0, 6);
  const shelf = $('[data-related]');
  shelf.hidden = !related.length;
  shelf.querySelector('ul')!.replaceChildren(...related.map(copyOf));
}
const opened = (e: Entry): void => { void change(e.key, (i) => ({ ...i, openedAt: Date.now() }), true); };

/* ---- Going from one place to another. */
function go(path: string, focus = true): void {
  history.replaceState({ ...(history.state as object | null), y: frame.main.scrollTop }, '');
  history.pushState({}, '', url(path));
  state = readState(location.search);
  frame.closeDrawer();
  draw();
  frame.main.scrollTo({ top: 0, behavior: 'instant' });
  root.querySelector('[data-format-chip][aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  if (focus) (state.work ? $('[data-one-title]') : root.dataset['mode'] === 'found' ? $('[data-answer-title]') : null)?.focus({ preventScroll: true });
  if (!reduced()) (state.work ? one : root.dataset['mode'] === 'found' ? found : shelves).animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
const inside = (href: string): string | null => { const u = new URL(href, location.href); return u.origin === location.origin && u.pathname === url(BASE) ? `${BASE}${u.search}` : null; };
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
  const to = a && !a.target ? inside(a.href) : null;
  if (!a || !to) return;
  e.preventDefault();
  // Opened from an answer, a work goes back to it.
  const next = readState(new URL(a.href).search);
  go(next.work && a.closest('[data-found]') ? `${BASE}${queryOf({ ...state, work: next.work })}` : to, !a.closest('[data-bar]'));
});
onSearch((path) => { const to = inside(url(path)); if (to) go(to); else location.assign(url(path)); });
addEventListener('popstate', () => { state = readState(location.search); draw(); frame.back(); });

/* ---- Filters and the two ways of seeing. */
const more = $<HTMLButtonElement>('[data-more]');
const showFine = (on: boolean): void => { fine.hidden = !on; more.setAttribute('aria-expanded', String(on)); };
$('[data-tools]').hidden = false;
more.addEventListener('click', () => { showFine(!!fine.hidden); if (!fine.hidden) pick('category').focus({ preventScroll: true }); });
fine.addEventListener('submit', (e) => e.preventDefault());
fine.addEventListener('change', (e) => { const el = e.target as HTMLSelectElement; go(`${BASE}${queryOf({ ...state, [el.name]: el.value || null })}`, false); });
const AS = 'library.view';
function see(as: 'grid' | 'list'): void {
  root.dataset['as'] = as;
  for (const b of root.querySelectorAll<HTMLElement>('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset['view'] === as));
}
root.querySelector('.wk-view')!.addEventListener('click', (e) => {
  const as = (e.target as Element).closest<HTMLElement>('[data-view]')?.dataset['view'];
  if (as !== 'grid' && as !== 'list') return;
  see(as);
  void library.then((lib) => lib.setPref(AS, as)).catch(() => {});
});

/* ---- What can be done with a work. */
root.addEventListener('click', (e) => {
  const target = e.target as Element;
  const menu = target.closest<HTMLButtonElement>('[data-card-menu]');
  if (menu) { openMenu(menu, items.get(byId.get(menu.closest<HTMLElement>('li')!.dataset['work']!)!.key)); return; }
  const button = target.closest<HTMLElement>('[data-do]');
  const work = state.work ? byId.get(state.work) : undefined;
  if (!button || !work) return;
  const what = button.dataset['do']!;
  const title = textOf(work, '.title');
  if (what === 'saved' || what === 'favorite') void change(work.key, (i) => ({ ...i, [what]: !i[what] }));
  else if (what === 'note') void toNotes(`work:${work.id}`, title, work.url);
  else if (what === 'share') void share(title, new URL(url(`${BASE}${queryOf({ work: work.id })}`), location.href).href);
  else if (what === 'source') opened(work);
  else if (what === 'read' || what === 'own') void read(button as HTMLButtonElement, work, title);
});
async function read(button: HTMLButtonElement, work: Entry, title: string): Promise<void> {
  const label = button.querySelector('span')!;
  const says = label.textContent;
  const reader = await import('./reader.ts');
  const file = work.el.dataset['file'];
  const own = file ? null : await reader.choose();
  if (!file && !own) return;
  button.setAttribute('aria-busy', 'true');
  label.textContent = msg('work.reading');
  const to = await reader.prepare({ id: work.id, title, by: textOf(work, '.by'), source: work.url, licence: msg(`licence.${work.el.dataset['licence'] as keyof typeof LICENCE_URL}`) }, own ?? { path: url(file!) });
  button.removeAttribute('aria-busy');
  label.textContent = says;
  if ('failed' in to) { toast(msg(to.failed)); return; }
  await change(work.key, (i) => ({ ...i, openedAt: Date.now() }), true);
  location.assign(url(to.go));
}

/* ---- Start. */
if (queryOf(state) !== location.search) history.replaceState(history.state, '', url(`${BASE}${queryOf(state)}`));
showFine(FINE.some((n) => state[n] !== null));
root.dataset['as'] = 'grid';
draw();
async function bring(): Promise<void> {
  try { items = await readItems(); const as = await (await library).pref<string>(AS); see(as === 'list' ? 'list' : 'grid'); kept = 'yes'; } catch { kept = 'no'; }
  draw();
}
void bring().then(() => { if (document.readyState !== 'loading') frame.back(); });
onChange(() => void bring());
