// The pages of the first notebook, one record of storage each. Nothing writes them any more: they are read, whole or not at all, to be brought
// into the notebook of now (convert.ts, db.ts).
import { TOPIC_IDS, type TopicId } from '../study/types.ts';
import type { StorageLike } from '../study/store.ts';

export const NOTE_PREFIX = 'paulex.notes.v1.';

export const BLOCK_TYPES = ['p', 'h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'math', 'code'] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export interface NoteBlock { id: string; t: BlockType; text: string; done?: boolean }
export interface Note { version: 1; id: string; title: string; lesson: TopicId | null; createdAt: number; updatedAt: number; blocks: NoteBlock[] }

export const NOTE_LIMITS = { blocks: 2000, text: 20_000, title: 200 } as const;

export interface NoteStorage extends StorageLike { readonly length: number; key(index: number): string | null }

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 8.64e15;
const isId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);

/** A stored record is accepted whole or not at all: a page is never repaired by guessing. */
export function readNote(text: string): Note | null {
  let v: Record<string, unknown>;
  try { v = JSON.parse(text) as Record<string, unknown>; } catch { return null; }
  if (typeof v !== 'object' || v === null || v['version'] !== 1 || !isId(v['id']) || typeof v['title'] !== 'string' || v['title'].length > NOTE_LIMITS.title) return null;
  if (!isTime(v['createdAt']) || !isTime(v['updatedAt'])) return null;
  if (v['lesson'] !== null && !(TOPIC_IDS as readonly unknown[]).includes(v['lesson'])) return null;
  const blocks = v['blocks'];
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > NOTE_LIMITS.blocks) return null;
  const ids = new Set<string>();
  for (const b of blocks as Record<string, unknown>[]) {
    if (typeof b !== 'object' || b === null || !isId(b['id']) || ids.has(b['id']) || !(BLOCK_TYPES as readonly unknown[]).includes(b['t'])) return null;
    if (typeof b['text'] !== 'string' || b['text'].length > NOTE_LIMITS.text || (b['done'] !== undefined && typeof b['done'] !== 'boolean')) return null;
    ids.add(b['id']);
  }
  return v as unknown as Note;
}
