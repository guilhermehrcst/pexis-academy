// A project: a small folder that exists only in this browser. Its paths are names, never addresses of the device.
import { languageOf, WEB_START, type LanguageId } from './languages.ts';

export interface CodeFile { path: string; text: string; /** An image: bytes, and no text. */ bytes?: Uint8Array<ArrayBuffer> }
export interface Settings { /** Seconds a run may take. */ seconds: number; /** SQL: the tables stay from one run to the next. */ keepDb: boolean }
export interface Project {
  id: string;
  name: string;
  language: LanguageId;
  main: string;
  files: CodeFile[];
  /** Folders with nothing inside; the others are read from the paths. */
  folders: string[];
  input: string;
  settings: Settings;
  /** The exercise it answers, or the lesson or video it belongs to. */
  task: string | null;
  link: Link | null;
  db: ArrayBuffer | null;
  open: string[];
  active: string | null;
  createdAt: number;
  updatedAt: number;
  /** Counts the times it was kept: a page that has an older one does not write over a newer one. */
  rev: number;
}
/** Where a project comes from: a page of this site, by its path. Only such a page is a place to go back to. */
export interface Link { path: string; title: string }
export const isOwnPage = (path: string): boolean => /^\/(notes|cursos|biblioteca|museu)\/[\w./?=&%#-]*$/.test(path) && !path.includes('//');

export const LIMITS = { file: 512 * 1024, project: 5 * 1024 * 1024, files: 200, depth: 8, name: 80, path: 240, title: 80, input: 100_000 } as const;
export type Bad = 'empty' | 'long' | 'characters' | 'dots' | 'reserved' | 'deep' | 'taken' | 'big' | 'full' | 'many' | 'kind';

/** What is wrong with the name of a file or folder, or null. */
export function badName(name: string): Bad | null {
  if (!name.trim()) return 'empty';
  if (name.length > LIMITS.name) return 'long';
  if (name === '.' || name === '..' || name.startsWith(' ') || /[ .]$/.test(name)) return 'dots';
  // Separators, what Windows refuses, and marks that hide or reverse letters.
  if (/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/.test(name)) return 'characters';
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(name) || name === '__proto__') return 'reserved';
  return null;
}
/** A path as it is kept: relative, with /, no . or .. left. Null: it leaves the project or is not a path. */
export function cleanPath(path: string): string | null {
  const text = path.normalize('NFC').replaceAll('\\', '/');
  if (text.startsWith('/') || /^[a-z]:/i.test(text)) return null;
  const parts: string[] = [];
  for (const p of text.split('/')) {
    if (p === '' || p === '.') continue;
    if (p === '..') { if (!parts.pop()) return null; continue; }
    parts.push(p);
  }
  return parts.length ? parts.join('/') : null;
}
export function badPath(path: string): Bad | null {
  const parts = path.split('/');
  if (path.length > LIMITS.path) return 'long';
  if (parts.length > LIMITS.depth) return 'deep';
  for (const p of parts) { const bad = badName(p); if (bad) return bad; }
  return null;
}
export const parentOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')));
export const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
export const join = (folder: string, name: string): string => (folder ? `${folder}/${name}` : name);
export const within = (path: string, folder: string): boolean => folder === '' || path.startsWith(`${folder}/`);
/** Two names that differ only in capitals are one file on many devices: the project takes the first. */
const key = (path: string): string => path.toLocaleLowerCase('en');

export const sizeOf = (f: CodeFile): number => f.bytes?.byteLength ?? new TextEncoder().encode(f.text).length;
export const weight = (p: Pick<Project, 'files'>): number => p.files.reduce((n, f) => n + sizeOf(f), 0);
export const fileAt = (p: Pick<Project, 'files'>, path: string): CodeFile | undefined => p.files.find((f) => f.path === path);
export function foldersOf(p: Pick<Project, 'files' | 'folders'>): string[] {
  const all = new Set<string>();
  for (const path of [...p.files.map((f) => parentOf(f.path)), ...p.folders]) for (let at = path; at; at = parentOf(at)) all.add(at);
  return [...all].sort((a, b) => a.localeCompare(b));
}
export const taken = (p: Pick<Project, 'files' | 'folders'>, path: string, except: string | null = null): boolean => [...p.files.map((f) => f.path), ...foldersOf(p)].some((q) => key(q) === key(path) && (except === null || (q !== except && !within(q, except))));
/** The same name with a number, when it is taken: nota.py, nota 2.py. */
export function freePath(p: Pick<Project, 'files' | 'folders'>, path: string): string {
  if (!taken(p, path)) return path;
  const [, stem, ext] = /^(.*?)(\.[^./]*)?$/.exec(nameOf(path))!;
  for (let n = 2; ; n++) { const next = join(parentOf(path), `${stem} ${n}${ext ?? ''}`); if (!taken(p, next)) return next; }
}

const IMAGES = /^(png|jpe?g|gif|webp|avif|ico)$/i;
export const isImage = (path: string): boolean => IMAGES.test(/\.([^./]+)$/.exec(path)?.[1] ?? '');
export function addFile(p: Project, file: CodeFile): Bad | null {
  const bad = badPath(file.path);
  if (bad) return bad;
  if (taken(p, file.path)) return 'taken';
  if (file.bytes && !isImage(file.path)) return 'kind';
  if (p.files.length >= LIMITS.files) return 'many';
  const size = sizeOf(file);
  if (size > LIMITS.file) return 'big';
  if (weight(p) + size > LIMITS.project) return 'full';
  p.files.push(file);
  p.folders = p.folders.filter((f) => f !== parentOf(file.path));
  return null;
}
export function addFolder(p: Project, path: string): Bad | null {
  const bad = badPath(path);
  if (bad) return bad;
  if (taken(p, path)) return 'taken';
  if (p.folders.length >= LIMITS.files) return 'many';
  p.folders.push(path);
  return null;
}
/** A file or a folder with all it holds, to another path: renaming and moving are the same. */
export function move(p: Project, from: string, to: string): Bad | null {
  if (from === to) return null;
  if (within(to, from)) return 'dots';
  if (taken(p, to, from)) return 'taken';
  const at = (path: string): string => (path === from ? to : within(path, from) ? to + path.slice(from.length) : path);
  for (const path of [...p.files.map((f) => f.path), ...p.folders]) { const bad = badPath(at(path)); if (bad) return bad; }
  const left = parentOf(from);
  p.files = p.files.map((f) => ({ ...f, path: at(f.path) }));
  p.folders = p.folders.map(at);
  p.main = at(p.main);
  p.open = p.open.map(at);
  p.active = p.active && at(p.active);
  // A folder does not vanish with the last file that leaves it.
  if (left && !foldersOf(p).includes(left)) p.folders.push(left);
  return null;
}
export function remove(p: Project, path: string): void {
  const gone = (q: string) => q === path || within(q, path);
  const left = parentOf(path);
  p.files = p.files.filter((f) => !gone(f.path));
  p.folders = p.folders.filter((f) => !gone(f));
  if (left && !foldersOf(p).includes(left)) p.folders.push(left);
  p.open = p.open.filter((q) => !gone(q));
  if (p.active && gone(p.active)) p.active = p.open.at(-1) ?? null;
  if (gone(p.main)) p.main = p.files.find((f) => f.path.endsWith(`.${languageOf(p.language).extension}`))?.path ?? '';
}

export const newId = (): string => crypto.randomUUID();
export function newProject(language: LanguageId, name: string, files: readonly (readonly [string, string])[] | null = null, now = Date.now()): Project {
  const l = languageOf(language);
  const all = files ?? [[l.main, l.start], ...(language === 'web' ? WEB_START : [])] as const;
  const main = all.some(([p]) => p === l.main) ? l.main : all[0]![0];
  return { id: newId(), name: name.slice(0, LIMITS.title), language, main, files: all.map(([path, text]) => ({ path, text })), folders: [], input: '', settings: { seconds: 10, keepDb: false }, task: null, link: null, db: null, open: [main], active: main, createdAt: now, updatedAt: now, rev: 0 };
}

/** Whether a project is still just as it began, so that asking for it again opens it instead of making another one. The smallest sign of
 *  the student (a name, a letter, a file, an input, a setting, a lesson it belongs to) makes it theirs, and then it is never taken. */
export function isUntouched(p: Project, fresh: Project): boolean {
  return p.language === fresh.language && p.name === fresh.name && p.main === fresh.main && p.input === fresh.input && !p.task && !p.link && !p.db && !p.folders.length
    && p.settings.seconds === fresh.settings.seconds && p.settings.keepDb === fresh.settings.keepDb
    && p.files.length === fresh.files.length && fresh.files.every((f) => { const g = fileAt(p, f.path); return g !== undefined && !g.bytes && g.text === f.text; });
}

export interface Hit { path: string; line: number; column: number; text: string }
export function search(p: Pick<Project, 'files'>, words: string, most = 200): Hit[] {
  const asked = words.toLocaleLowerCase();
  const hits: Hit[] = [];
  if (!asked) return hits;
  for (const f of [...p.files].sort((a, b) => a.path.localeCompare(b.path))) {
    if (f.bytes) continue;
    for (const [i, text] of f.text.split('\n').entries()) {
      const at = text.toLocaleLowerCase().indexOf(asked);
      if (at >= 0) { hits.push({ path: f.path, line: i + 1, column: at + 1, text: text.slice(Math.max(0, at - 30), at + 120).trim() }); if (hits.length >= most) return hits; }
    }
  }
  return hits;
}
/** What was read from the storage, made whole again: a record another version or a hand changed does not stop the page. */
export function mend(raw: unknown): Project | null {
  const r = raw as Partial<Project> | null;
  if (typeof r !== 'object' || r === null || typeof r.id !== 'string' || !Array.isArray(r.files)) return null;
  const language = languageOf(String(r.language));
  const time = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const p: Project = { ...newProject(language.id, typeof r.name === 'string' && r.name ? r.name : language.name), id: r.id, files: [], folders: [], open: [], active: null, createdAt: time(r.createdAt), updatedAt: time(r.updatedAt), rev: time(r.rev) };
  for (const f of r.files) if (typeof f?.path === 'string' && typeof f.text === 'string') addFile(p, f.bytes instanceof Uint8Array ? { path: f.path, text: '', bytes: f.bytes } : { path: f.path, text: f.text });
  for (const f of Array.isArray(r.folders) ? r.folders : []) if (typeof f === 'string' && !foldersOf(p).includes(f)) addFolder(p, f);
  const has = (path: unknown): path is string => typeof path === 'string' && Boolean(fileAt(p, path));
  p.main = has(r.main) ? r.main : p.files[0]?.path ?? '';
  p.open = Array.isArray(r.open) ? r.open.filter(has) : [];
  p.active = has(r.active) ? r.active : p.open[0] ?? null;
  p.input = typeof r.input === 'string' ? r.input.slice(0, LIMITS.input) : '';
  p.settings = { seconds: [5, 10, 30, 60].includes(r.settings?.seconds ?? 0) ? r.settings!.seconds : 10, keepDb: r.settings?.keepDb === true };
  p.task = typeof r.task === 'string' ? r.task : null;
  p.link = typeof r.link?.path === 'string' && isOwnPage(r.link.path) && typeof r.link.title === 'string' ? { path: r.link.path, title: r.link.title } : null;
  p.db = r.db instanceof ArrayBuffer ? r.db : null;
  return p;
}
