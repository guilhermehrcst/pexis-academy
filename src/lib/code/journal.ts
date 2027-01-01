// What a page writes down of its project when it closes before the project was kept: the small storage answers at once, the database may not.
// One note for each project, so that a tab never takes another's away. Text only: what is not text is in the project, or was never kept.
import { addFile, fileAt, LIMITS, mend, newId, type Project } from './project.ts';

export const JOURNAL = 'paulex-code-journal';
export interface Note { id: string; rev: number; project: Project | null; /** Of a note from before 2027: only the texts of a project that was kept. */ texts: Record<string, string>; input: string | null }

export const journalOf = (p: Project): string => JSON.stringify({ id: p.id, rev: p.rev, project: { ...p, files: p.files.filter((f) => !f.bytes), db: null } });
export function readJournal(raw: string | null): Note | null {
  let v: Partial<Note> | null = null;
  try { v = JSON.parse(raw ?? 'null') as Partial<Note> | null; } catch { return null; }
  if (typeof v !== 'object' || v === null || typeof v.id !== 'string' || typeof v.rev !== 'number') return null;
  const project = mend(v.project);
  const texts = typeof v.texts === 'object' && v.texts !== null ? Object.fromEntries(Object.entries(v.texts).filter(([, t]) => typeof t === 'string')) : {};
  return { id: v.id, rev: v.rev, project, texts: project ? Object.fromEntries(project.files.map((f) => [f.path, f.text])) : texts, input: project ? project.input : typeof v.input === 'string' ? v.input.slice(0, LIMITS.input) : null };
}
/** The project with what the note has and it does not. When the project went on without the note, the note becomes a project beside it. */
export function mendFrom(there: Project | null, note: Note, copyName: (name: string) => string): { project: Project | null; changed: boolean } {
  if (!there) return { project: note.project && { ...note.project, rev: 0 }, changed: note.project !== null };
  const other = Object.entries(note.texts).filter(([path, text]) => fileAt(there, path)?.text !== text);
  const input = note.input !== null && note.input !== there.input;
  if (!other.length && !input) return { project: there, changed: false };
  const back: Project = structuredClone(there);
  if (there.rev !== note.rev) { back.id = newId(); back.rev = 0; back.name = copyName(there.name).slice(0, LIMITS.title); }
  for (const [path, text] of other) { const f = fileAt(back, path); if (f) { if (!f.bytes) f.text = text; } else addFile(back, { path, text }); }
  if (input) back.input = note.input!;
  return { project: back, changed: true };
}
