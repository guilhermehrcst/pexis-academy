// The one place of the site that asks for a file by script: the runtimes of the Code Lab, from this same site, only those in
// src/lib/code/runtimes.json, and only if they are byte for byte the ones that were reviewed. Nothing a student writes gets here.
import RUNTIMES from '../../lib/code/runtimes.json' with { type: 'json' };
import type { RuntimeId } from '../../lib/code/languages.ts';
import { url } from '../study/app.ts';

export type Files = Record<string, ArrayBuffer>;
const at = (path: string): string => new URL(url(`/notes/laboratorio/runtimes/${path}`), location.origin).href;
const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('');
export class LoadError extends Error { readonly why: 'network' | 'altered' | 'insecure'; constructor(why: LoadError['why']) { super(why); this.why = why; } }

export const sizeOf = (id: RuntimeId): number => RUNTIMES[id].files.reduce((n, f) => n + f.size, 0);
/** Whether all of it is kept in this browser, and so runs without a connection. */
export async function isKept(id: RuntimeId): Promise<boolean> {
  try { return (await Promise.all(RUNTIMES[id].files.map((f) => caches.match(at(f.path))))).every(Boolean); } catch { return false; }
}
/** `loaded`: bytes that arrived, of sizeOf(id). */
export async function filesOf(id: RuntimeId, loaded: (bytes: number) => void = () => {}): Promise<Files> {
  if (!globalThis.crypto?.subtle) throw new LoadError('insecure');
  let sum = 0;
  return Object.fromEntries(await Promise.all(RUNTIMES[id].files.map(async (f) => {
    const answer = await fetch(at(f.path), { credentials: 'omit', redirect: 'error' }).catch(() => null);
    const bytes = answer?.ok ? await answer.arrayBuffer().catch(() => null) : null;
    if (!bytes) throw new LoadError('network');
    if (bytes.byteLength !== f.size || hex(await crypto.subtle.digest('SHA-256', bytes)) !== f.sha256) throw new LoadError('altered');
    loaded(sum += f.size);
    return [f.file, bytes] as const;
  })));
}
export const versionOf = (id: RuntimeId): string => RUNTIMES[id].version;
