// The start screen of PCode, and the door between it and the workspace. The address decides which of the two is on the page, so that
// going back, a favourite and a link sent to someone do what they do elsewhere. The workspace, its editor and what runs programs are
// asked for only when a project is.
import './icons.ts';
import { readAddress } from '../../lib/code/address.ts';
import { languageOf } from '../../lib/code/languages.ts';
import type { Summary } from '../../lib/code/shelf.ts';
import { fold } from '../../lib/notes/find.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { glyphOf } from '../../lib/code/icons.ts';
import { glyph } from './icons.ts';
import { appear } from '../notes/motion.ts';
import { toast } from '../notes/store.ts';
import { offline } from '../offline.ts';
import { h } from '../study/app.ts';
import './theme.ts';
import { shelf } from './here.ts';
import { dressOrbit, orbit } from './orbit.ts';
import sheet from '../../styles/workspace.css?url';

const page = document.documentElement;
const home = document.querySelector<HTMLElement>('[data-code-home]')!;
const work = document.querySelector<HTMLElement>('[data-code-root]')!;
const part = <T extends HTMLElement = HTMLButtonElement>(name: string): T => home.querySelector<T>(`[data-start-${name}]`)!;
const [recent, filter, list, none, zip] = [part<HTMLElement>('recent'), part<HTMLInputElement>('filter'), home.querySelector<HTMLElement>('[data-start-recent] ul')!, part<HTMLElement>('none'), part<HTMLInputElement>('zip')];
const FEW = 6;

let all: Summary[] = [];
let whole = false;
function drawRecent(): void {
  const asked = fold(filter.value.trim());
  const shown = whole ? all.filter((s) => fold(`${s.name} ${languageOf(s.language).name}`).includes(asked)) : all.slice(0, FEW);
  list.replaceChildren(...shown.slice(0, 200).map((s) => h('li', { 'data-project': s.id }, h('a', { href: `#${s.id}` }, glyph(glyphOf(languageOf(s.language).main)), h('b', { dir: 'auto', translate: 'no' }, s.name), h('small', { translate: 'no' }, s.language === 'web' ? 'Web' : languageOf(s.language).name), h('time', { datetime: new Date(s.updatedAt).toISOString() }, intl.date(s.updatedAt, { day: 'numeric', month: 'short' }))), more(s))));
  recent.hidden = !all.length && !whole;
  filter.hidden = !whole || all.length <= FEW;
  none.textContent = all.length ? msg('search.none') : msg('project.none');
  none.hidden = shown.length > 0;
}
/** What can be done with a project of the list comes when it is asked for, with its clothes. */
const more = (s: Summary): HTMLElement => {
  const b = h('button', { type: 'button', class: 'nt-btn nt-quiet nt-square', 'aria-label': msg('files.more', { name: s.name }), title: msg('files.more', { name: s.name }), 'aria-haspopup': 'menu', onclick: () => {
    void Promise.all([import('./recent.ts'), dress()]).then(([r]) => r.manage(b, s, () => { void drawHome().then(() => (list.querySelector<HTMLElement>(`[data-project="${s.id}"] button`) ?? part('new')).focus()); }), () => toast(msg('home.failed')));
  } }, glyph('more'));
  return b;
};
async function drawHome(): Promise<void> {
  all = await shelf.list().catch(() => []);
  drawRecent();
}

/** Its clothes come by address, not by import: Astro would put them in the page, and the start screen would wait for them. */
const dress = (): Promise<void> => new Promise((done, failed) => {
  if (document.querySelector('link[data-code-sheet]')) { done(); return; }
  const link = h('link', { rel: 'stylesheet', href: sheet, 'data-code-sheet': '', onload: () => done(), onerror: () => { link.remove(); failed(new Error(sheet)); } });
  document.head.append(link);
});
const workspace = async () => {
  const [main] = await Promise.all([import('./main.ts'), dress()]);
  return main;
};
type Workspace = Awaited<ReturnType<typeof workspace>>;
let opened: Promise<Workspace> | null = null;
function show(which: 'home' | 'work'): void {
  if (work.hidden === (which === 'home') && !page.hasAttribute('data-wait')) return;
  home.hidden = which === 'work';
  work.hidden = which === 'home';
  page.removeAttribute('data-wait');
}
async function open(run: (w: Workspace) => Promise<boolean>): Promise<void> {
  show('work');
  const body = work.querySelector<HTMLElement>('[data-code-body]')!;
  if (!opened && !body.firstChild) body.before(h('p', { class: 'cl-opening', 'data-code-opening': '', role: 'status' }, msg('opening')));
  try {
    opened ??= workspace();
    const found = await run(await opened);
    work.querySelector('[data-code-opening]')?.remove();
    if (found) return;
    // A project of another browser, or one that was deleted.
    const ask = readAddress(location.hash, location.search);
    if (ask.kind === 'task') toast(msg('home.unknownTask', { what: ask.id.slice(0, 40) })); else if (ask.kind === 'example') toast(msg('home.unknownExample', { what: ask.id.slice(0, 40) })); else if (ask.kind !== 'none') toast(msg('home.missing'));
  } catch (e) {
    // The part that did not come is asked for again the next time.
    opened = null;
    work.querySelector('[data-code-opening]')?.remove();
    body.replaceChildren();
    toast(msg('home.failed'));
    console.error(e);
  }
  history.replaceState(null, '', location.pathname);
  await drawHome();
  show('home');
}
const UNKNOWN = { language: 'home.unknownLanguage', part: 'home.unknownPart', place: 'home.unknownPlace' } as const;
/** What the address asks for, now or after it changed. */
async function follow(): Promise<void> {
  const ask = readAddress(location.hash, location.search);
  if (ask.kind !== 'none' && ask.kind !== 'unknown') { await open((w) => w.enter(ask)); return; }
  // #main is the way past the header, not a place to go.
  if (location.hash === '#main') return;
  if (ask.kind === 'unknown') { history.replaceState(null, '', location.pathname); toast(msg(UNKNOWN[ask.what], { what: ask.value })); }
  if (opened) await opened.then((w) => w.leave(), () => {});
  await drawHome();
  show('home');
}

part('new').addEventListener('click', () => { location.hash = `linguagem=${languageOf(all[0]?.language ?? 'python').id}`; });
part('open').addEventListener('click', (e) => { whole = !whole; (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(whole)); filter.value = ''; drawRecent(); if (whole) { appear(list); recent.scrollIntoView({ block: 'nearest' }); (filter.hidden ? list.querySelector('a') : filter)?.focus(); } });
part('import').addEventListener('click', () => zip.click());
zip.addEventListener('change', () => { const file = zip.files?.[0]; zip.value = ''; if (!file) return; /* As with every other way in, going back comes here. */ history.pushState(null, '', location.pathname); void open((w) => w.bring(file)); });
filter.addEventListener('input', drawRecent);
// One address at a time, and the last one decides: leaving a project takes a moment, and its end would otherwise close the one asked for after it.
let asked = 0;
let line: Promise<void> = Promise.resolve();
const next = (): Promise<void> => { const mine = ++asked; line = line.then(() => (mine === asked ? follow() : undefined)).catch((e: unknown) => { console.error(e); }); return line; };
addEventListener('hashchange', () => { void next(); });
await next();
dressOrbit();
const robot = orbit(96);
part<HTMLElement>('orbit').replaceChildren(robot.el);
for (const name of ['new', 'open', 'import']) part(name).disabled = false;
home.dataset['ready'] = '';
if (!home.hidden) robot.tell('greet');
// It looks at the way in that is being pointed at, or that the keyboard is on.
for (const name of ['new', 'open', 'import']) for (const how of ['pointerenter', 'focus']) part(name).addEventListener(how, () => robot.look(part(name)));
offline('/code/');
