// ZIP, read and written here: a project goes out whole and comes back. What is read is not trusted: every size is checked before and
// while it is opened, and no name leaves the project.
import { LANGUAGES, type LanguageId } from './languages.ts';
import { badName, badPath, cleanPath, isImage, LIMITS, type CodeFile } from './project.ts';

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(bytes: Uint8Array): number { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** Stored, not compressed: these are a few pages of text, and any device opens it. */
export function writeZip(files: readonly CodeFile[], folders: readonly string[] = [], at = new Date()): Blob {
  const text = new TextEncoder();
  const time = (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1);
  const day = (Math.max(0, at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();
  const parts: BlobPart[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const f of [...folders.map((path) => ({ path: `${path}/`, text: '' }) as CodeFile), ...files]) {
    const name = text.encode(f.path);
    const body = f.bytes ?? text.encode(f.text);
    const crc = crc32(body);
    const head = (size: number, sign: number, from: number) => { const b = new Uint8Array(size + name.length); const v = new DataView(b.buffer); v.setUint32(0, sign, true); v.setUint16(from, 20, true); v.setUint16(from + 2, 0x0800, true); v.setUint16(from + 6, time, true); v.setUint16(from + 8, day, true); v.setUint32(from + 10, crc, true); v.setUint32(from + 14, body.length, true); v.setUint32(from + 18, body.length, true); v.setUint16(from + 22, name.length, true); b.set(name, size); return { b, v }; };
    const local = head(30, 0x04034b50, 4);
    const entry = head(46, 0x02014b50, 6);
    entry.v.setUint16(4, 20, true);
    entry.v.setUint32(42, offset, true);
    parts.push(local.b, body);
    central.push(entry.b);
    offset += local.b.length + body.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, central.length, true);
  end.setUint16(10, central.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

const SYSTEM = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/;
export type BadZip = 'not-a-zip' | 'encrypted' | 'too-many' | 'too-big' | 'broken';
export class ZipError extends Error { readonly why: BadZip; constructor(why: BadZip) { super(why); this.why = why; } }
export const ZIP_BYTES = 8 * 1024 * 1024;

/** Never more than `most` bytes come out, whatever the file says of itself. */
async function inflate(bytes: Uint8Array<ArrayBuffer>, most: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const pieces: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw new ZipError('broken'); });
    if (done) break;
    size += value.length;
    if (size > most) { await reader.cancel().catch(() => {}); throw new ZipError('too-big'); }
    pieces.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of pieces) { out.set(p, at); at += p.length; }
  return out;
}
export interface Unzipped { files: CodeFile[]; /** Names that were refused: outside the project, not text or image, too big. */ left: string[] }
/** The whole of the projects, as PCode takes it away: each in a folder, and one file that says what each of them is. */
export const BACKUP = 'pcode-projetos.json';
export const BACKUP_BYTES = 64 * 1024 * 1024;
export interface Kept { name: string; language: LanguageId; main: string; input: string; files: CodeFile[]; folders: string[] }
interface Said { folder: string; name: string; language: string; main: string; input: string; folders: string[] }
/** Two of the same name are told apart by their folders. */
export function writeBackup(projects: readonly Kept[]): Blob {
  const taken = new Set<string>();
  const said: Said[] = [];
  const files = projects.flatMap((p, n) => {
    const plain = p.name.replace(/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, '');
    const first = plain && !badName(plain) ? plain : `projeto ${n + 1}`;
    let folder = first;
    for (let i = 2; taken.has(folder.toLowerCase()); i++) folder = `${first} ${i}`;
    taken.add(folder.toLowerCase());
    said.push({ folder, name: p.name, language: p.language, main: p.main, input: p.input, folders: p.folders });
    return p.files.map((f) => ({ ...f, path: `${folder}/${f.path}` }));
  });
  return writeZip([{ path: BACKUP, text: JSON.stringify({ pcode: 1, projects: said }, null, 1) }, ...files]);
}
/** The projects of a ZIP made by `writeBackup`; null for any other ZIP. What is in it is read as any ZIP is: nothing is believed because of the file that describes it. */
export async function readBackup(data: ArrayBuffer): Promise<{ projects: Kept[]; left: string[] } | null> {
  if (data.byteLength > BACKUP_BYTES) throw new ZipError('too-big');
  const { files, left } = await unzip(data, { files: 20_000, bytes: BACKUP_BYTES, depth: 1 }, (names) => names.includes(BACKUP));
  const list = files.find((f) => f.path === BACKUP);
  if (!list) return null;
  let said: unknown;
  try { said = JSON.parse(list.text); } catch { throw new ZipError('broken'); }
  const projects = (said as { projects?: unknown } | null)?.projects;
  if (!Array.isArray(projects) || projects.length > 1000) throw new ZipError('broken');
  const is = (v: unknown, most: number): v is string => typeof v === 'string' && v.length <= most;
  const out: Kept[] = [];
  for (const p of projects as (Partial<Record<keyof Said, unknown>> | null)[]) {
    if (!p || !is(p.folder, 120) || !is(p.name, 500) || !is(p.main, 500) || !LANGUAGES.some((l) => l.id === p.language)) { left.push(String(p?.folder ?? '?').slice(0, 80)); continue; }
    const from = `${p.folder}/`;
    const mine = files.filter((f) => f.path.startsWith(from)).map((f) => ({ ...f, path: f.path.slice(from.length) }));
    const size = mine.reduce((n, f) => n + (f.bytes?.length ?? f.text.length), 0);
    if (!mine.length || mine.length > LIMITS.files || size > LIMITS.project) { left.push(p.name); continue; }
    const folders = Array.isArray(p.folders) ? p.folders.filter((f): f is string => is(f, LIMITS.path) && !badPath(f)).slice(0, LIMITS.files) : [];
    out.push({ name: p.name.slice(0, LIMITS.title), language: p.language as LanguageId, main: mine.some((f) => f.path === p.main) ? p.main : mine[0]!.path, input: is(p.input, LIMITS.input) ? p.input : '', files: mine, folders });
  }
  return { projects: out, left };
}
export async function readZip(data: ArrayBuffer): Promise<Unzipped> {
  if (data.byteLength > ZIP_BYTES) throw new ZipError('too-big');
  const { files, left } = await unzip(data, { files: LIMITS.files, bytes: LIMITS.project, depth: 0 });
  // One folder that holds everything is the name of the ZIP, not part of the project.
  const top = files[0]?.path.split('/')[0];
  if (top && files.every((f) => f.path.startsWith(`${top}/`))) for (const f of files) f.path = f.path.slice(top.length + 1);
  return { files, left };
}
/** `depth`: folders that are not of the project. `wanted`: looks at the names first, and opens nothing when it says no. */
async function unzip(data: ArrayBuffer, most: { files: number; bytes: number; depth: number }, wanted?: (names: readonly string[]) => boolean): Promise<Unzipped> {
  const v = new DataView(data);
  const b = new Uint8Array(data);
  let end = -1;
  for (let i = data.byteLength - 22; i >= Math.max(0, data.byteLength - 65_557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new ZipError('not-a-zip');
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  if (count === 0xffff || at === 0xffffffff) throw new ZipError('too-big');
  // System files of the computers that make ZIPs are not counted against the project, but the list has an end.
  if (count > most.files * 5) throw new ZipError('too-many');
  const files: CodeFile[] = [];
  const left: string[] = [];
  const seen = new Set<string>();
  let total = 0;
  const first = at;
  // The one folder that holds everything does not count in how deep the project goes.
  const names: string[] = [];
  try {
    for (let n = 0; n < count; n++) {
      if (v.getUint32(at, true) !== 0x02014b50) throw new ZipError('broken');
      const long = v.getUint16(at + 28, true);
      names.push(new TextDecoder(v.getUint16(at + 8, true) & 0x0800 ? 'utf-8' : 'windows-1252').decode(b.subarray(at + 46, at + 46 + long)));
      at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    if (wanted && !wanted(names)) return { files, left };
    at = first;
    const real = names.filter((name) => !name.endsWith('/') && !SYSTEM.test(name));
    const top = real[0]?.split('/')[0];
    const deep = most.depth || (top && top !== '..' && real.every((name) => name.startsWith(`${top}/`)) ? 1 : 0);
    const within = (path: string): string => (deep && path.includes('/') ? path.slice(path.indexOf('/') + 1) : path);
    for (let n = 0; n < count; n++) {
      if (v.getUint32(at, true) !== 0x02014b50) throw new ZipError('broken');
      const flags = v.getUint16(at + 8, true);
      const method = v.getUint16(at + 10, true);
      const crc = v.getUint32(at + 16, true);
      const packed = v.getUint32(at + 20, true);
      const size = v.getUint32(at + 24, true);
      const long = v.getUint16(at + 28, true);
      const mode = v.getUint32(at + 38, true) >>> 16;
      const local = v.getUint32(at + 42, true);
      const raw = new TextDecoder(flags & 0x0800 ? 'utf-8' : 'windows-1252').decode(b.subarray(at + 46, at + 46 + long));
      at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
      if (raw.endsWith('/') || SYSTEM.test(raw)) continue;
      if (flags & 1) throw new ZipError('encrypted');
      const path = cleanPath(raw);
      const link = (mode & 0o170000) === 0o120000;
      // A path that climbs, is absolute or has .. in it is refused, not mended: no honest project has one.
      if (!path || link || /(^|[\\/])\.\.([\\/]|$)/.test(raw) || badPath(within(path)) || badPath(path.split('/')[0]!) || seen.has(path.toLocaleLowerCase('en'))) { left.push(raw); continue; }
      if (size > LIMITS.file || packed > LIMITS.file * 2) { left.push(raw); continue; }
      if (files.length >= most.files) throw new ZipError('too-many');
      if (v.getUint32(local, true) !== 0x04034b50) throw new ZipError('broken');
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const body = b.slice(start, start + packed);
      if (body.length !== packed) throw new ZipError('broken');
      if (method !== 0 && method !== 8) { left.push(raw); continue; }
      const bytes = method === 0 ? body : await inflate(body, Math.min(size, LIMITS.file));
      if (bytes.length !== size || crc32(bytes) !== crc) throw new ZipError('broken');
      total += bytes.length;
      if (total > most.bytes) throw new ZipError('too-big');
      const file = asFile(path, bytes);
      if (!file) { left.push(raw); continue; }
      seen.add(path.toLocaleLowerCase('en'));
      files.push(file);
    }
  } catch (e) { throw e instanceof ZipError ? e : new ZipError('broken'); }
  return { files, left };
}
/** Text, or an image; null for anything else. */
export function asFile(path: string, bytes: Uint8Array<ArrayBuffer>): CodeFile | null {
  if (isImage(path)) return { path, text: '', bytes };
  if (bytes.subarray(0, 8000).includes(0)) return null;
  try { return { path, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n') }; } catch { return { path, text: new TextDecoder('windows-1252').decode(bytes).replace(/\r\n?/g, '\n') }; }
}
