// What a page of the student's notebook is. Pure: nothing here knows the browser.
import { TOPIC_IDS } from '../study/types.ts';
import { msg } from '../../i18n/words/editor.ts';
import { intl } from '../../i18n/core.ts';

export const KINDS = ['document', 'notebook', 'board'] as const;
export type PageKind = (typeof KINDS)[number];
export const PAPERS = ['plain', 'ruled', 'grid', 'dots'] as const;
export type Paper = (typeof PAPERS)[number];
/** A sheet follows the theme, or stays light or dark whatever the theme is. */
export const PAPER_TONES = ['auto', 'light', 'dark'] as const;
export type PaperTone = (typeof PAPER_TONES)[number];
/** The colours of text and ink. Names, so each theme draws them its own way. PALETTE is the brand's (src/styles/tokens.css) and is
 *  offered first; the other seven came before it. A name is saved with every stroke and letter: none is ever taken out, and
 *  none changes its colour (tests/palette.test.ts), or what a student already drew would change with it. */
export const PALETTE = ['royal', 'celeste', 'emerald', 'solar', 'tropical', 'carmine', 'violet'] as const;
export const COLORS = [...PALETTE, 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'grey'] as const;
export const COLOR_NAMES: Readonly<Record<string, string>> = { royal: msg('model.royal'), celeste: msg('model.celeste'), emerald: msg('model.esmeralda'), solar: msg('model.solar'), tropical: msg('model.tropical'), carmine: msg('model.carmim'), violet: msg('model.violeta'), red: msg('model.vermelho'), orange: msg('model.laranja'), yellow: msg('model.amarelo'), green: msg('model.verde'), blue: msg('model.azul'), purple: msg('model.roxo'), grey: msg('model.cinza') };

/** What a page is about: a lesson, a course, a subject or a challenge of the platform. */
export const LINK_KINDS = ['lesson', 'course', 'subject', 'challenge'] as const;
export interface PageLink { kind: (typeof LINK_KINDS)[number]; id: string }

/** Everything about a page but its content. Kept apart, so lists never load what is written. */
export interface Page {
  id: string;
  title: string;
  kind: PageKind;
  folder: string | null;
  parent: string | null;
  tags: string[];
  favorite: boolean;
  link: PageLink | null;
  archivedAt: number | null;
  trashedAt: number | null;
  createdAt: number;
  updatedAt: number;
  openedAt: number;
  excerpt: string;
  /** Grows by one with every save of the content: how a tab knows that another one wrote. */
  rev: number;
}

export interface DocNode { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; marks?: { type: string; attrs?: Record<string, unknown> }[]; text?: string }
export interface Sheet { surface: string; paper: Paper; spacing: number; tone: PaperTone; width: number; height: number }
export type Content =
  | { kind: 'document'; doc: DocNode }
  | { kind: 'notebook'; sheets: Sheet[] }
  | { kind: 'board'; surface: string; paper: Paper; spacing: number; tone: PaperTone };
/** version is the shape of the content: a newer one is never opened, nor overwritten, by this code. */
export interface Body { id: string; version: 1; content: Content }

export interface Folder { id: string; name: string; parent: string | null; createdAt: number }
export interface FileRecord { id: string; page: string; name: string; type: string; size: number; data: ArrayBuffer; createdAt: number }

export const LIMITS = { title: 200, folder: 80, tag: 40, tags: 20, sheets: 300, file: 100 * 1024 * 1024, doc: 8 * 1024 * 1024 } as const;
/** A4 at 96 units an inch. */
export const A4 = { width: 794, height: 1123 } as const;
export const SPACING = { min: 12, max: 64, normal: 32 } as const;

let serial = 0;
/** Unique within this browser: the clock, a counter and chance. */
export const newId = (now = Date.now(), chance = Math.random()): string => `${now.toString(36)}-${(serial++ % 1296).toString(36)}${Math.floor(chance * 46656).toString(36)}`;
export const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);
export const lessonPageId = (topic: string): string => `aula-${topic}`;

export const newSheet = (over: Partial<Sheet> = {}): Sheet => ({ surface: newId(), paper: 'ruled', spacing: SPACING.normal, tone: 'auto', width: A4.width, height: A4.height, ...over });
export function emptyContent(kind: PageKind): Content {
  if (kind === 'notebook') return { kind, sheets: [newSheet()] };
  if (kind === 'board') return { kind, surface: newId(), paper: 'dots', spacing: SPACING.normal, tone: 'auto' };
  return { kind: 'document', doc: { type: 'doc', content: [{ type: 'paragraph', attrs: { id: newId() } }] } };
}
export function newPage(over: Partial<Page> = {}, now = Date.now()): Page {
  return { id: newId(now), title: '', kind: 'document', folder: null, parent: null, tags: [], favorite: false, link: null, archivedAt: null, trashedAt: null, createdAt: now, updatedAt: now, openedAt: now, excerpt: '', rev: 0, ...over };
}
export const pageTitle = (page: Pick<Page, 'title' | 'excerpt'>): string => page.title.trim() || page.excerpt.trim().slice(0, 60) || msg('open.semTitulo');

/* ---- Reading what comes from outside: storage of an older version, a backup file. Accepted whole or not at all. */
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 8.64e15;
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const one = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);
const near = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max;

export function isPageLink(v: unknown): v is PageLink {
  return isRec(v) && one(LINK_KINDS, v['kind']) && isText(v['id'], 80) && /^[a-z0-9-]+$/.test(v['id']) && (v['kind'] !== 'lesson' || (TOPIC_IDS as readonly string[]).includes(v['id']));
}
export function isPage(v: unknown): v is Page {
  if (!isRec(v)) return false;
  const tags = v['tags'];
  return isId(v['id']) && isText(v['title'], LIMITS.title) && one(KINDS, v['kind']) && (v['folder'] === null || isId(v['folder'])) && (v['parent'] === null || isId(v['parent']))
    && Array.isArray(tags) && tags.length <= LIMITS.tags && tags.every((t) => isText(t, LIMITS.tag)) && typeof v['favorite'] === 'boolean' && (v['link'] === null || isPageLink(v['link']))
    && ['archivedAt', 'trashedAt'].every((k) => v[k] === null || isTime(v[k])) && ['createdAt', 'updatedAt', 'openedAt'].every((k) => isTime(v[k]))
    && isText(v['excerpt'], 1000) && typeof v['rev'] === 'number' && Number.isSafeInteger(v['rev']) && v['rev'] >= 0;
}
export const isFolder = (v: unknown): v is Folder => isRec(v) && isId(v['id']) && isText(v['name'], LIMITS.folder) && (v['parent'] === null || isId(v['parent'])) && isTime(v['createdAt']);
const isPaper = (v: Rec): boolean => one(PAPERS, v['paper']) && near(v['spacing'], SPACING.min, SPACING.max) && one(PAPER_TONES, v['tone']);
/** The document is only checked for its outer shape here: the editor's schema reads the rest (schema.ts). */
export function isBody(v: unknown): v is Body {
  if (!isRec(v) || !isId(v['id']) || v['version'] !== 1 || !isRec(v['content'])) return false;
  const c = v['content'];
  if (c['kind'] === 'document') return isRec(c['doc']) && c['doc']['type'] === 'doc';
  if (c['kind'] === 'board') return isId(c['surface']) && isPaper(c);
  if (c['kind'] !== 'notebook' || !Array.isArray(c['sheets']) || !c['sheets'].length || c['sheets'].length > LIMITS.sheets) return false;
  const seen = new Set<unknown>();
  return c['sheets'].every((s) => isRec(s) && isId(s['surface']) && !seen.has(s['surface']) && seen.add(s['surface']) && isPaper(s) && near(s['width'], 100, 4000) && near(s['height'], 100, 6000));
}

/** Every surface of handwriting a content shows, and every file it needs. */
export function references(content: Content): { surfaces: string[]; files: string[] } {
  const surfaces: string[] = [];
  const files: string[] = [];
  if (content.kind === 'notebook') surfaces.push(...content.sheets.map((s) => s.surface));
  else if (content.kind === 'board') surfaces.push(content.surface);
  else walk(content.doc, (n) => {
    if (typeof n.attrs?.['surface'] === 'string') surfaces.push(n.attrs['surface']);
    if (typeof n.attrs?.['file'] === 'string') files.push(n.attrs['file']);
  });
  return { surfaces, files };
}
export function walk(node: DocNode, visit: (node: DocNode) => void): void {
  visit(node);
  for (const child of node.content ?? []) walk(child, visit);
}
/** The same content with other surfaces: what a copy needs so that writing on it does not write on the original. */
export function renamed(content: Content, name: (surface: string) => string): Content {
  const copy = structuredClone(content);
  if (copy.kind === 'notebook') for (const s of copy.sheets) s.surface = name(s.surface);
  else if (copy.kind === 'board') copy.surface = name(copy.surface);
  else walk(copy.doc, (n) => { if (typeof n.attrs?.['surface'] === 'string') n.attrs['surface'] = name(n.attrs['surface']); });
  return copy;
}

/** Folders below one, itself included. A loop in damaged data ends. */
export function below(folders: readonly Folder[], id: string): Set<string> {
  const out = new Set([id]);
  for (let grew = true; grew;) { grew = false; for (const f of folders) if (f.parent && out.has(f.parent) && !out.has(f.id)) { out.add(f.id); grew = true; } }
  return out;
}

export type SortBy = 'recent' | 'created' | 'title';
export type View = { kind: 'all' | 'recent' | 'favorite' | 'archived' | 'trash' } | { kind: 'folder' | 'tag'; id: string };
export function pagesIn(pages: readonly Page[], folders: readonly Folder[], view: View, sort: SortBy): Page[] {
  const inside = view.kind === 'folder' ? below(folders, view.id) : null;
  const list = pages.filter((p) => {
    if (view.kind === 'trash') return p.trashedAt !== null;
    if (p.trashedAt !== null) return false;
    if (view.kind === 'archived') return p.archivedAt !== null;
    if (p.archivedAt !== null) return false;
    if (inside) return p.folder !== null && inside.has(p.folder);
    return view.kind === 'favorite' ? p.favorite : view.kind === 'tag' ? p.tags.includes(view.id) : true;
  });
  if (view.kind === 'recent') return list.sort((a, b) => b.openedAt - a.openedAt).slice(0, 20);
  if (view.kind === 'trash') return list.sort((a, b) => b.trashedAt! - a.trashedAt!);
  return list.sort(sort === 'title' ? (a, b) => intl.compare(pageTitle(a), pageTitle(b)) || a.id.localeCompare(b.id) : sort === 'created' ? (a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id) : (a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
}
/** Pages under their parents, depth first; one whose parent is not in the list stands at the first level. */
export function tree(pages: readonly Page[]): { page: Page; depth: number }[] {
  const ids = new Set(pages.map((p) => p.id));
  const out: { page: Page; depth: number }[] = [];
  const seen = new Set<string>();
  const add = (p: Page, depth: number) => {
    if (seen.has(p.id)) return;
    seen.add(p.id);
    out.push({ page: p, depth });
    for (const child of pages) if (child.parent === p.id) add(child, depth + 1);
  };
  for (const p of pages) if (!p.parent || !ids.has(p.parent)) add(p, 0);
  for (const p of pages) add(p, 0); // a loop of parents still shows
  return out;
}
