// The way out and back of everything: one JSON file. Pure: it is written from the library and read back through the
// same checks as storage. What it brings never replaces what is here: a page that differs comes in beside the other.
import { fold } from './find.ts';
import { isBody, isFolder, isId, isPage, LIMITS, pageTitle, references, renamed, walk, type Body, type Content, type FileRecord, type Folder, type Page } from './model.ts';
import { isMark, isStroke, type Mark, type Stroke } from './ink/types.ts';
import type { Library, Tx } from './db.ts';
import { isItem, keyOfItem, together, type Item } from '../video/items.ts';
import { isCard, keyOfCard, mergedCard, type Card } from './cards.ts';
import { msg } from '../../i18n/words/editor.ts';

export const FORMAT = 'paulex-notes-backup';
/** Above this a browser may not read the file back as one text: it is not made, rather than made useless. */
export const MAX_BYTES = 350 * 1024 * 1024;
export interface Everything { pages: Page[]; bodies: Body[]; folders: Folder[]; strokes: Stroke[]; marks: Mark[]; files: FileRecord[]; videos: Item[]; cards: Card[] }

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 32766) out += btoa(String.fromCharCode(...bytes.subarray(i, i + 32766)));
  return out;
}
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
/** Only what these pages use. */
export function only(all: Everything, ids: readonly string[]): Everything {
  const keep = new Set(ids);
  const bodies = all.bodies.filter((b) => keep.has(b.id));
  const used = bodies.map((b) => references(b.content));
  const surfaces = new Set(used.flatMap((u) => u.surfaces));
  const files = new Set(used.flatMap((u) => u.files));
  const shown = (r: { surface: string }) => surfaces.has(r.surface) || surfaces.has(r.surface.replace(/-p\d+$/, ''));
  return { pages: all.pages.filter((p) => keep.has(p.id)), bodies, folders: [], strokes: all.strokes.filter(shown), marks: all.marks.filter(shown), files: all.files.filter((f) => files.has(f.id)), videos: [], cards: [] };
}
/** In parts, for a Blob: the whole is never one string while it is made. `study` is the record of the exercises. */
export function* backup(all: Everything, study: unknown = null, at = new Date()): Generator<string> {
  yield `{"format":"${FORMAT}","version":1,"madeAt":${JSON.stringify(at.toISOString())},"study":${JSON.stringify(study ?? null)}`;
  for (const name of ['folders', 'pages', 'bodies', 'marks', 'videos', 'cards'] as const) yield `,\n"${name}":${JSON.stringify(all[name])}`;
  yield ',\n"strokes":[';
  // A record that is damaged is left out; the copy of everything else is worth more than none.
  for (const [i, s] of all.strokes.filter((r) => ArrayBuffer.isView(r.points)).entries()) yield `${i ? ',\n' : ''}${JSON.stringify({ ...s, points: toBase64(new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength)) })}`;
  yield '],\n"files":[';
  for (const [i, f] of all.files.filter((r) => r.data instanceof ArrayBuffer).entries()) yield `${i ? ',\n' : ''}${JSON.stringify({ ...f, data: toBase64(new Uint8Array(f.data)) })}`;
  yield ']}\n';
}

export interface Read { all: Everything; study: unknown; madeAt: string; /** Records that could not be read, left out. */ damaged: number }
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFile = (v: unknown): v is FileRecord => isRec(v) && isId(v['id']) && isId(v['page']) && typeof v['name'] === 'string' && v['name'].length <= 200 && typeof v['type'] === 'string' && /^[\w.+-]*\/?[\w.+-]*$/.test(v['type']) && v['type'].length <= 100
  && typeof v['createdAt'] === 'number' && v['data'] instanceof ArrayBuffer && v['size'] === v['data'].byteLength && v['data'].byteLength <= LIMITS.file;
/** Reads a file of anyone's. A whole that is not a backup is refused; a record that is not sound is left out and counted. */
export function readBackup(text: string): Read | 'not-a-backup' | 'newer' {
  let v: unknown;
  try { v = JSON.parse(text); } catch { return 'not-a-backup'; }
  if (!isRec(v) || v['format'] !== FORMAT || typeof v['version'] !== 'number') return 'not-a-backup';
  if (v['version'] > 1) return 'newer';
  let damaged = 0;
  function list<T extends { id: string }>(name: string, make: (r: Rec) => unknown, good: (x: unknown) => x is T): T[] {
    const from = (v as Rec)[name];
    if (!Array.isArray(from)) { damaged++; return []; }
    const seen = new Map<string, T>();
    for (const r of from) { let made: unknown; try { made = isRec(r) ? make(r) : null; } catch { made = null; } if (good(made) && !seen.has(made.id)) seen.set(made.id, made); else damaged++; }
    return [...seen.values()];
  }
  const same = (r: Rec) => r;
  // Copies made before there were videos, or cards, have no such list, and are whole.
  const videos = Array.isArray(v['videos']) ? v['videos'].filter(isItem) : [];
  if (v['videos'] !== undefined) damaged += Array.isArray(v['videos']) ? v['videos'].length - videos.length : 1;
  const cards = Array.isArray(v['cards']) ? v['cards'].filter(isCard) : [];
  if (v['cards'] !== undefined) damaged += Array.isArray(v['cards']) ? v['cards'].length - cards.length : 1;
  const all: Everything = {
    folders: list('folders', same, isFolder), pages: list('pages', same, isPage), bodies: list('bodies', same, isBody), marks: list('marks', same, isMark),
    strokes: list('strokes', (r) => ({ ...r, points: new Float32Array(fromBase64(String(r['points'])).buffer) }), isStroke),
    files: list('files', (r) => ({ ...r, data: fromBase64(String(r['data'])).buffer }), isFile),
    videos, cards,
  };
  const bodies = new Set(all.bodies.map((b) => b.id));
  const whole = all.pages.filter((p) => bodies.has(p.id));
  damaged += all.pages.length - whole.length;
  all.pages = whole;
  return { all, study: v['study'] ?? null, madeAt: typeof v['madeAt'] === 'string' ? v['madeAt'].slice(0, 30) : '', damaged };
}

/** A short name for a content, the same for the same content: FNV-1a, twice. */
export function digest(text: string): string {
  let [a, b] = [0x811c9dc5, 0x01000193];
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
export interface Restored { added: number; same: number; beside: number; unreadable: number; /** Videos and playlists that were not here, or say more now. */ videos: number; /** The same, of the flashcards. */ cards: number }
/** Puts it in, all in one transaction. The same backup twice changes nothing the second time. */
export async function restore(lib: Library, { all }: Read, now = Date.now()): Promise<Restored> {
  const out: Restored = { added: 0, same: 0, beside: 0, unreadable: 0, videos: 0, cards: 0 };
  const { checked, toText } = await import('./convert.ts');
  const bodies = new Map(all.bodies.map((b) => [b.id, b.content]));
  const by = <T extends { surface: string }>(list: readonly T[]) => { const m = new Map<string, T[]>(); for (const r of list) { const base = r.surface.replace(/-p\d+$/, ''); const at = m.get(base); if (at) at.push(r); else m.set(base, [r]); } return m; };
  const strokes = by<Stroke>(all.strokes);
  const marks = by<Mark>(all.marks);
  const plain = (s: Stroke | Mark) => JSON.stringify('points' in s ? { ...s, points: [...s.points] } : s, (_k, v: unknown) => (isRec(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
  /** What makes two versions of a page the same: its title, its words, and everything laid over it. */
  const mark = (title: string, content: Content, over: readonly (Stroke | Mark)[]) => digest(`${title}\n${JSON.stringify(content)}\n${over.map(plain).sort().join('\n')}`);
  const ready = all.pages.map((page) => {
    const content = bodies.get(page.id)!;
    const doc = content.kind === 'document' ? checked(content.doc) : null;
    const good = content.kind === 'document' ? doc !== null : page.kind === content.kind;
    const surfaces = references(content).surfaces;
    const over = surfaces.flatMap((s) => [...(strokes.get(s) ?? []), ...(marks.get(s) ?? [])]);
    return { page, content, good: good && JSON.stringify(content).length <= LIMITS.doc, text: doc ? toText(doc) : '', surfaces, over, name: mark(page.title, content, over) };
  });
  await lib.writeAll(async (tx: Tx) => {
    for (const f of all.folders) if (!(await tx.get('folders', f.id))) tx.put('folders', f);
    // A loop would hide its pages: a folder whose way up does not end is put at the top.
    const folders = new Map((await tx.all<Folder>('folders')).map((f) => [f.id, f]));
    for (const f of all.folders) { let up: Folder | undefined = folders.get(f.id); let steps = 0; while (up?.parent && steps++ < 100) up = folders.get(up.parent); if (steps > 99 || !up) { const top = { ...folders.get(f.id)!, parent: null }; folders.set(f.id, top); tx.put('folders', top); } }
    const names = new Map<string, string>();
    for (const f of all.files) {
      const there = await tx.get<FileRecord>('files', f.id);
      if (!there) tx.put('files', f);
      else if (digest(toBase64(new Uint8Array(there.data))) !== digest(toBase64(new Uint8Array(f.data)))) { const id = `f-${digest(`${f.id}${f.size}`)}`; names.set(f.id, id); tx.put('files', { ...f, id }); }
    }
    for (const r of ready) {
      if (!r.good) { out.unreadable++; continue; }
      const there = await tx.get<Page>('pages', r.page.id);
      let id = r.page.id;
      let { content } = r;
      let over = r.over;
      if (there) {
        const body = await tx.get<Body>('bodies', id);
        const now: (Stroke | Mark)[] = [];
        if (body?.version === 1) for (const s of references(body.content).surfaces) now.push(...await tx.of<Stroke>('strokes', s, true), ...await tx.of<Mark>('marks', s, true));
        if (body?.version === 1 && mark(there.title, body.content, now) === r.name) { out.same++; continue; }
        id = `r-${r.name}`;
        if (await tx.get('pages', id)) { out.same++; continue; }
      }
      // Handwriting already here under the same name belongs to another page: this one gets its own.
      let taken = Boolean(there);
      for (const s of r.surfaces) if (!taken && ((await tx.of('strokes', s, true)).length || (await tx.of('marks', s, true)).length)) taken = true;
      if (taken) {
        const to = (s: string) => `r-${digest(`${id}/${s}`)}`;
        content = renamed(content, to);
        over = over.map((o) => { const base = o.surface.replace(/-p\d+$/, ''); return { ...o, id: `r-${digest(`${id}/${o.id}`)}`, surface: to(base) + o.surface.slice(base.length) }; });
      }
      if (names.size && content.kind === 'document') { content = structuredClone(content); walk(content.doc, (n) => { const f = n.attrs?.['file']; if (typeof f === 'string' && names.has(f)) n.attrs!['file'] = names.get(f)!; }); }
      const page: Page = { ...r.page, id, rev: 1, folder: r.page.folder && folders.has(r.page.folder) ? r.page.folder : null, ...(there ? { title: msg('backup.daCopia', { title: pageTitle(r.page) }).slice(0, LIMITS.title), link: null, updatedAt: now } : {}) };
      tx.put('pages', page);
      tx.put('bodies', { id, version: 1, content } satisfies Body);
      tx.put('texts', { id, text: fold(`${page.title}\n${r.text}`) });
      for (const o of over) tx.put('points' in o ? 'strokes' : 'marks', o);
      if (there) out.beside++; else out.added++;
    }
    for (const v of all.videos) {
      const key = keyOfItem(v);
      const there = (await tx.get<{ value: unknown }>('prefs', key))?.value;
      const next = isItem(there) ? together(there, v) : v;
      if (JSON.stringify(there) !== JSON.stringify(next)) { tx.put('prefs', { key, value: next }); out.videos++; }
    }
    for (const c of all.cards) {
      const key = keyOfCard(c.id);
      const there = (await tx.get<{ value: unknown }>('prefs', key))?.value;
      const next = isCard(there) ? mergedCard(there, c) : c;
      if (JSON.stringify(there) !== JSON.stringify(next)) { tx.put('prefs', { key, value: next }); out.cards++; }
    }
    // A page inside one that did not come, or inside itself, stands on its own.
    const pages = new Map((await tx.all<Page>('pages')).map((p) => [p.id, p]));
    for (const p of pages.values()) { let up: Page | undefined = p; let steps = 0; while (up?.parent && steps++ < 100) up = pages.get(up.parent); if (steps > 99 || !up) { const top = { ...pages.get(p.id)!, parent: null }; pages.set(p.id, top); tx.put('pages', top); } }
  });
  return out;
}
