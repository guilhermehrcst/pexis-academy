// The language of the interface, in the browser. public/theme.js chose it before the first paint (what the student picked, else a
// language of the browser, else pt-BR) and wrote it on <html>; here its texts are brought and put in place.
//   Pages are built in pt-BR. src/middleware.ts leaves beside each text of the interface the key it has in src/locales/pt-BR, and
//   `apply` writes the other language there. What scripts draw asks for its texts by key, through src/i18n/words/.
//   What the student wrote and the lessons have no key: nothing here can reach them.
// A text that cannot be brought is shown in pt-BR. Changing language loads the page again: every page saves before it leaves.
import { speaker, type KeyOf, type Texts, type Value } from './format.ts';
import type { Part } from './languages.ts';

const root = typeof document === 'undefined' ? null : document.documentElement;
/** What the page will be written in. Stays pt-BR while building and testing. */
export const language: string = root?.lang || 'pt-BR';
const foreign = language !== 'pt-BR';
export const intl = speaker(language);
/** Where the text runs to: 1 to the right, -1 to the left. For what a hand drags along the line. */
export const way = root?.dir === 'rtl' ? -1 : 1;
const source = foreign ? speaker('pt-BR') : intl;

const brought = new Map<Part, Promise<Texts>>();
let waiting = 0;
/** The page is kept unseen (data-words, public/theme.js) until its words are there. */
function hold<T>(work: Promise<T>): Promise<T> {
  waiting++;
  const done = () => requestAnimationFrame(() => { if (--waiting === 0) root?.removeAttribute('data-words'); });
  work.then(done, done);
  return work;
}
function bring(part: Part): Promise<Texts> {
  let texts = brought.get(part);
  if (!texts) { texts = import('./files.ts').then((files) => files.open(language, part)).catch(() => ({})); brought.set(part, texts); }
  return texts;
}

/** What is beside a text: its key with the values in it, or a plain piece. A key that starts with @ is a rule of Intl (@date, @and)
 *  or several pieces in a row, with what stands between them. */
export type Mark = string | [key: string, values?: Record<string, Value | Mark>];
const written = (mark: Mark, texts: ReadonlyMap<string, Texts>, otherwise: string): string => {
  if (typeof mark === 'string') return mark;
  const [name, values = {}] = mark;
  if (name === '@date') return intl.date(new Date(`${values['iso'] as string}T00:00:00Z`), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const own = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? written(v as Mark, texts, '') : v as Value]));
  if (name === '@and') return intl.list(Object.values(own) as string[]);
  if (name.startsWith('@')) return Object.values(own).join(name.slice(1));
  const colon = name.indexOf(':');
  return intl.text(texts.get(name.slice(0, colon)) ?? {}, name.slice(colon + 1), own) ?? otherwise;
};
async function apply(): Promise<void> {
  const comments: [Comment, Mark][] = [];
  const attributes: [Element, Record<string, Mark[]>][] = [];
  const parts = new Set<Part>();
  const note = (mark: Mark): void => { if (typeof mark === 'string') return; if (!mark[0].startsWith('@')) parts.add(mark[0].slice(0, mark[0].indexOf(':')) as Part); for (const v of Object.values(mark[1] ?? {})) if (Array.isArray(v)) note(v as Mark); };
  const read = (from: Document | DocumentFragment) => {
    const walk = document.createTreeWalker(from, NodeFilter.SHOW_COMMENT);
    for (let c = walk.nextNode() as Comment | null; c; c = walk.nextNode() as Comment | null) if (c.data.startsWith('t:')) { const m = JSON.parse(c.data.slice(2)) as Mark; note(m); comments.push([c, m]); }
    for (const el of from.querySelectorAll('[data-t]')) { const m = JSON.parse(el.getAttribute('data-t')!) as Record<string, Mark[]>; Object.values(m).flat().forEach(note); attributes.push([el, m]); }
    for (const t of from.querySelectorAll('template')) read(t.content);
  };
  read(document);
  const list = [...parts];
  const texts = new Map(await Promise.all(list.map(async (p) => [p, await bring(p)] as const)));
  // Nothing came: the page is in pt-BR, and says so.
  if (list.length && ![...texts.values()].some((t) => Object.keys(t).length)) { root!.lang = 'pt-BR'; root!.dir = 'ltr'; return; }
  for (const [comment, mark] of comments) { const text = comment.nextSibling; if (text instanceof Text) text.data = text.data.replace(/\S(?:[\s\S]*\S)?/, (now) => written(mark, texts, now)); }
  for (const [el, marks] of attributes) for (const [name, pieces] of Object.entries(marks)) {
    const value = pieces.map((m) => written(m, texts, '\u0000')).join('');
    if (value.includes('\u0000')) continue;
    if (name === '#text') el.textContent = value; else el.setAttribute(name, value);
  }
}
/** Done before anything draws: whoever reads or copies the page finds it already in its language. */
export const ready: Promise<void> | undefined = foreign && root ? hold(apply()) : undefined;

export type Words<T> = (key: KeyOf<T>, values?: Readonly<Record<string, Value>>) => string;
/** The texts of one part, for what scripts draw. */
export async function words<T extends Texts>(part: Part, texts: T): Promise<Words<T>> {
  const own = foreign && root ? await hold(Promise.all([bring(part), ready]).then(([brought]) => brought)) : {};
  return (key, values) => intl.text(own, key, values) ?? source.text(texts, key, values) ?? key;
}
