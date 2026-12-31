// Leaves beside each text of the interface the key it has in src/locales/pt-BR, so that src/i18n/core.ts can write another
// language there. Pages and components are written in pt-BR, as they read; the match is made here, once, while building.
//   Not the interface, and so without a key: what has a `lang` of its own (lessons, exercises, names of courses), what says
//   translate="no" (names, addresses), formulas, code and drawings.
//   What is neither is an error of the build (scripts/verify-i18n.mjs): a text nobody could translate.
import { baseOf, type Texts, type Value } from './format.ts';
import type { Mark } from './core.ts';
import type { Part } from './languages.ts';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const APART = new Set(['script', 'style', 'pre', 'code', 'math', 'svg']);
/** Attributes a person reads or hears, and those that hold a text a script will show. */
const READ = ['aria-label', 'title', 'placeholder', 'alt', 'data-text', 'data-none', 'data-label'];
const LETTER = /\p{L}/u;

const decode = (s: string): string => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos|nbsp));/gi, (_m, d?: string, x?: string, n?: string) =>
  d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' }[n!.toLowerCase()]!);
const encode = (s: string): string => s.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');
/** In a comment nothing ends it early. */
const quiet = (s: string): string => s.replace(/--/g, '\\u002d\\u002d').replace(/>/g, '\\u003e');

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DATE = new RegExp(`^(\\d{1,2})º? de (${MONTHS.join('|')}) de (\\d{4})$`);

/** The part a page is about, and what is around it; then the others, always in the same order. */
const FIRST: Readonly<Record<string, readonly Part[]>> = {
  '/code/': ['code', 'notes', 'footer', 'common', 'settings', 'tasks', 'editor'], '/notes/': ['notes', 'footer', 'common', 'settings', 'editor'],
  '/biblioteca/': ['library', 'learn', 'common', 'courses', 'footer', 'notes', 'home'], '/cursos/': ['learn', 'courses', 'common', 'footer', 'notes', 'home'], '/museu/': ['museum', 'common', 'footer'], '/': ['home', 'common'],
};
const REST: readonly Part[] = ['courses', 'common', 'home', 'footer', 'notes', 'editor', 'settings', 'learn', 'library', 'code', 'tasks', 'museum'];

export interface Catalogue { find(text: string, page: string): Mark | null }
/** `names`: what is never translated (institutions, titles of courses and lessons), and so is not missed either. */
export function catalogue(parts: Readonly<Partial<Record<Part, Texts>>>, names: ReadonlySet<string>): Catalogue {
  const exact = new Map<string, string[]>();
  const shapes: { key: string; holes: string[]; shape: RegExp; weight: number }[] = [];
  for (const [part, texts] of Object.entries(parts)) for (const [key, text] of Object.entries(texts)) {
    const name = `${part}:${baseOf(key)}`;
    if (!text.includes('{')) { exact.set(text, [...(exact.get(text) ?? []), name]); continue; }
    const holes: string[] = [];
    const shape = text.split(/\{(\w+)\}/).map((piece, i) => { if (i % 2) { holes.push(piece); return '(.+?)'; } return piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    shapes.push({ key: name, holes, shape: new RegExp(`^${shape}$`, 's'), weight: text.replace(/\{\w+\}/g, '').length });
  }
  shapes.sort((a, b) => b.weight - a.weight);
  /** The same words may have two keys: the one of the part the page is about. */
  const order = (page: string): readonly string[] => { const first = Object.entries(FIRST).find(([at]) => (at === '/' ? page === at : page.startsWith(at)))?.[1] ?? []; return [...first, ...REST.filter((part) => !first.includes(part))]; };
  const find = (raw: string, page: string, deep = 0): Mark | null => {
    const text = raw.replace(/\s+/g, ' ').trim();
    const wanted = order(page);
    const rank = (name: string) => wanted.indexOf(name.slice(0, name.indexOf(':')));
    const same = exact.get(text);
    if (same) return [[...same].sort((a, b) => rank(a) - rank(b))[0]!];
    const date = DATE.exec(text);
    if (date) return ['@date', { iso: `${date[3]}-${String(MONTHS.indexOf(date[2]!) + 1).padStart(2, '0')}-${date[1]!.padStart(2, '0')}` }];
    if (names.has(text)) return text;
    if (deep > 2) return null;
    for (const { key, holes, shape } of shapes) {
      const m = shape.exec(text);
      if (!m) continue;
      // A value is a number or a text that is known. Only {title} takes anything: what the lessons call their own parts.
      const values = holes.map((hole, i): Value | Mark => {
        const value = m[i + 1]!;
        if (/^\d{1,3}(\.\d{3})*$|^\d+$/.test(value)) return Number(value.replaceAll('.', ''));
        return LETTER.test(value) && hole !== 'title' ? find(value, page, deep + 1) ?? undefined : value;
      });
      if (!values.includes(undefined)) return [key, Object.fromEntries(holes.map((hole, i) => [hole, values[i]]))];
    }
    // Facts in a row: "Curso · Gratuito", "Física, Química e Biologia".
    for (const [by, together] of [[' | ', null], [' · ', null], ['. ', null], ['; ', null], [/, | e /, ' e '], [', ', null]] as const) {
      const pieces = text.split(by);
      if (pieces.length < 2 || (together && !text.includes(together))) continue;
      const marks = pieces.map((piece) => (LETTER.test(piece) ? find(piece, page, deep + 1) : piece));
      if (marks.every((m) => m !== null)) return !together && marks.every((m) => typeof m === 'string') ? text : [together ? '@and' : `@${by as string}`, Object.fromEntries(marks.map((m, i) => [`i${i}`, m!]))];
    }
    return null;
  };
  return { find: (text, page) => find(text, page) };
}

export interface Missing { page: string; text: string; where: string }
/** The page with its keys, and what of it has none. */
export function mark(html: string, page: string, { find }: Catalogue): { html: string; missing: Missing[] } {
  const missing: Missing[] = [];
  const open: { tag: string; apart: boolean }[] = [];
  const apart = () => open.at(-1)?.apart ?? false;
  const miss = (text: string, where: string) => missing.push({ page, text: decode(text).replace(/\s+/g, ' ').trim(), where });
  const TOKEN = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+/gi;
  let out = '';
  for (let m = TOKEN.exec(html); m; m = TOKEN.exec(html)) {
    const [token, closing, name, attributes = ''] = m;
    if (name === undefined) {
      if (token.startsWith('<') || apart() || !LETTER.test(decode(token))) { out += token; continue; }
      const found = find(decode(token), page);
      if (typeof found === 'string') out += token; else if (found) out += `<!--t:${quiet(JSON.stringify(found))}-->${token}`; else { miss(token, open.map((o) => o.tag).slice(-3).join('>')); out += token; }
      continue;
    }
    const tag = name.toLowerCase();
    if (closing) { const at = open.findLastIndex((o) => o.tag === tag); if (at >= 0) open.length = at; out += token; continue; }
    const own = /\s(?:lang|translate)="([^"]*)"/.exec(attributes);
    const away = apart() || (tag !== 'html' && !!own) || APART.has(tag);
    const marks: Record<string, Mark[]> = {};
    // The names of what is apart are still said in the interface: only what is written inside it is not.
    if (!apart() && !own && tag !== 'meta' && tag !== 'link') for (const attribute of READ) {
      const value = new RegExp(`\\s${attribute}="([^"]*)"`).exec(attributes)?.[1];
      if (!value || !LETTER.test(decode(value))) continue;
      const found = find(decode(value), page);
      if (found) { if (typeof found !== 'string') marks[attribute] = [found]; } else miss(value, `${tag}[${attribute}]`);
    }
    let raw = '';
    if (tag === 'title' || tag === 'textarea') {
      const end = html.indexOf(`</${name}`, TOKEN.lastIndex);
      raw = html.slice(TOKEN.lastIndex, end);
      if (!away && LETTER.test(decode(raw))) { const found = find(decode(raw), page); if (found) { if (typeof found !== 'string') marks['#text'] = [found]; } else miss(raw, tag); }
      TOKEN.lastIndex = end;
    } else if (tag === 'script' || tag === 'style') {
      const end = html.indexOf(`</${name}`, TOKEN.lastIndex);
      raw = html.slice(TOKEN.lastIndex, end);
      TOKEN.lastIndex = end;
    }
    const slash = /\/\s*$/.test(attributes);
    out += Object.keys(marks).length ? `<${name}${slash ? attributes.replace(/\s*\/\s*$/, '') : attributes} data-t='${encode(JSON.stringify(marks))}'${slash ? ' /' : ''}>` : token;
    out += raw;
    if (!VOID.has(tag) && !slash) open.push({ tag, apart: away });
  }
  return { html: out, missing };
}
