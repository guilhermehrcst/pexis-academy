// The student's pages. One storage record per page, so a damaged one never takes the others with it and two
// tabs writing different pages never collide. Text is text: nothing here is or becomes markup.
import { TOPIC_IDS, type TopicId } from '../study/types.ts';
import type { StorageLike } from '../study/store.ts';
import { msg } from '../../i18n/words/editor.ts';

export const NOTE_PREFIX = 'paulex.notes.v1.';

export const BLOCK_TYPES = ['p', 'h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'math', 'code'] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export interface NoteBlock { id: string; t: BlockType; text: string; done?: boolean }
export interface Note { version: 1; id: string; title: string; lesson: TopicId | null; createdAt: number; updatedAt: number; blocks: NoteBlock[] }

export const NOTE_LIMITS = { blocks: 2000, text: 20_000, title: 200 } as const;

export interface NoteStorage extends StorageLike { readonly length: number; key(index: number): string | null }

let serial = 0;
/** Unique within this browser: the clock, a counter and chance. */
export const newId = (now: number, chance = Math.random()): string => `${now.toString(36)}-${(serial++ % 1296).toString(36)}${Math.floor(chance * 46656).toString(36)}`;
export const newBlock = (t: BlockType = 'p', text = ''): NoteBlock => ({ id: newId(Date.now()), t, text, ...(t === 'todo' ? { done: false } : {}) });
export const lessonNoteId = (topic: TopicId): string => `aula-${topic}`;
export const emptyNote = (now: number, over: Partial<Note> = {}): Note => ({ version: 1, id: newId(now), title: '', lesson: null, createdAt: now, updatedAt: 0, blocks: [newBlock()], ...over });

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

export type SaveResult = 'saved' | 'conflict' | 'failed';

export interface NoteStore {
  /** Newest first. `unreadable` counts the records left untouched because they could not be read. */
  list(): { notes: Note[]; unreadable: number };
  get(id: string): Note | null;
  /** Saves over the version last seen. When another tab saved in between, nothing is overwritten: 'conflict'. */
  save(note: Note, seenAt: number, now: number): SaveResult;
  remove(id: string): boolean;
  eraseAll(): boolean;
}

export function createNoteStore(storage: NoteStorage | null): NoteStore {
  // Without storage the pages live as long as this page does; the interface says so.
  const memory = new Map<string, string>();
  const backing: NoteStorage = storage ?? {
    get length() { return memory.size; },
    key: (i) => [...memory.keys()][i] ?? null,
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => { memory.set(k, v); },
    removeItem: (k) => { memory.delete(k); },
  };
  const keys = (): string[] => Array.from({ length: backing.length }, (_, i) => backing.key(i)).filter((k): k is string => k?.startsWith(NOTE_PREFIX) ?? false);
  const raw = (id: string): string | null => { try { return backing.getItem(NOTE_PREFIX + id); } catch { return null; } };
  return {
    list() {
      const notes: Note[] = [];
      let unreadable = 0;
      try {
        for (const key of keys()) {
          const note = readNote(backing.getItem(key) ?? '');
          if (note && NOTE_PREFIX + note.id === key) notes.push(note);
          else unreadable++;
        }
      } catch { /* storage went away: what was read stands */ }
      return { notes: notes.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)), unreadable };
    },
    get(id) { const text = raw(id); return text === null ? null : readNote(text); },
    save(note, seenAt, now) {
      const text = raw(note.id);
      if (text !== null) {
        const current = readNote(text);
        // An unreadable or newer-version record is never overwritten either.
        if (!current || current.updatedAt !== seenAt) return 'conflict';
      } else if (seenAt !== 0) return 'conflict';
      // Strictly after the version seen, even when two saves share a millisecond.
      note.updatedAt = Math.max(now, seenAt + 1);
      const next = JSON.stringify(note);
      if (!readNote(next)) return 'failed';
      try { backing.setItem(NOTE_PREFIX + note.id, next); return storage ? 'saved' : 'failed'; } catch { return 'failed'; }
    },
    remove(id) { try { backing.removeItem(NOTE_PREFIX + id); return true; } catch { return false; } },
    eraseAll() { try { for (const key of keys()) backing.removeItem(key); return true; } catch { return false; } },
  };
}

export const noteTitle = (note: Note): string => note.title.trim() || note.blocks.find((b) => b.text.trim())?.text.trim().slice(0, 60) || msg('open.semTitulo');
export const isBlank = (note: Note): boolean => !note.title.trim() && note.blocks.every((b) => !b.text.trim());
export const excerpt = (note: Note, max = 120): string => {
  const text = note.blocks.map((b) => b.text.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ');
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
};

/** What typing at the start of a paragraph turns it into. */
const MARKS: readonly [RegExp, BlockType][] = [
  [/^# /, 'h2'], [/^## /, 'h3'], [/^[-*] /, 'ul'], [/^1[.)] /, 'ol'], [/^\[ ?\] /, 'todo'], [/^> /, 'quote'], [/^\$\$ /, 'math'], [/^``` /, 'code'],
];
export function mark(text: string): { t: BlockType; text: string } | null {
  for (const [pattern, t] of MARKS) if (pattern.test(text)) return { t, text: text.replace(pattern, '') };
  return null;
}

/** What Enter creates after a block: lists go on, the rest returns to a paragraph. */
export const following = (t: BlockType): BlockType => (t === 'ul' || t === 'ol' || t === 'todo' ? t : 'p');

/** Pasted text, line by line, reading the same marks. */
export function fromText(text: string): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  let code: string[] | null = null;
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^```/.test(line)) {
      if (code) { blocks.push(newBlock('code', code.join('\n'))); code = null; } else code = [];
      continue;
    }
    if (code) { code.push(line); continue; }
    if (!line.trim()) continue;
    const done = /^[-*] \[([ xX])\] (.*)$/.exec(line);
    if (done) { blocks.push({ ...newBlock('todo', done[2]), done: done[1] !== ' ' }); continue; }
    const formula = /^\$\$ ?(.+?) ?\$\$$/.exec(line);
    if (formula) { blocks.push(newBlock('math', formula[1])); continue; }
    // In a pasted document the first level is the page's own title: # and ## are titles here, deeper is a subtitle.
    const heading = /^(#{1,6}) (.*)$/.exec(line);
    if (heading) { blocks.push(newBlock(heading[1]!.length < 3 ? 'h2' : 'h3', heading[2])); continue; }
    const m = mark(line) ?? (/^\d+[.)] /.test(line) ? { t: 'ol' as const, text: line.replace(/^\d+[.)] /, '') } : null);
    blocks.push(newBlock(m?.t ?? 'p', m?.text ?? line));
  }
  if (code) blocks.push(newBlock('code', code.join('\n')));
  return blocks.slice(0, NOTE_LIMITS.blocks);
}

/** The page as Markdown: the way out, readable anywhere. */
export function toMarkdown(note: Note): string {
  let n = 0;
  const body = note.blocks.map((b) => {
    n = b.t === 'ol' ? n + 1 : 0;
    switch (b.t) {
      case 'h2': return `## ${b.text}`;
      case 'h3': return `### ${b.text}`;
      case 'ul': return `- ${b.text}`;
      case 'ol': return `${n}. ${b.text}`;
      case 'todo': return `- [${b.done ? 'x' : ' '}] ${b.text}`;
      case 'quote': return b.text.split('\n').map((l) => `> ${l}`).join('\n');
      case 'math': return `$$ ${b.text} $$`;
      case 'code': return `\`\`\`\n${b.text}\n\`\`\``;
      default: return b.text;
    }
  });
  return `# ${noteTitle(note)}\n\n${body.join('\n\n')}\n`;
}
