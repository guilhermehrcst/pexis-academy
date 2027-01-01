// The versions of a project that stay in this browser: when one is worth keeping, what leaves when there are too many, and what
// changed between two texts, line by line.
import type { CodeFile, Project } from './project.ts';

export type Why = 'run' | 'pause' | 'before';
/** Texts only: the images of a project are not kept twice. */
export interface Version { id: string; project: string; at: number; why: Why; files: { path: string; text: string }[] }
export const MOST = { versions: 40, bytes: 4 * 1024 * 1024, lines: 2000 } as const;

export const textsOf = (files: readonly CodeFile[]): Version['files'] => files.filter((f) => !f.bytes).map(({ path, text }) => ({ path, text }));
export const sameTexts = (a: Version['files'], b: Version['files']): boolean => a.length === b.length && a.every((f) => b.some((g) => g.path === f.path && g.text === f.text));
const heavy = (v: Version): number => v.files.reduce((n, f) => n + f.text.length * 2 + f.path.length * 2, 0);
/** Ordered by time, zeros first, so that a range of keys is one project from its first version to its last. */
export const versionId = (project: string, at: number): string => `${project}:${String(at).padStart(15, '0')}`;

/** What to write, or null when nothing changed; and which of the old ones make room for it. */
export function plan(kept: readonly Version[], project: Pick<Project, 'id' | 'files'>, why: Why, now: number): { add: Version | null; drop: string[] } {
  const files = textsOf(project.files);
  const last = kept.at(-1);
  if (!files.length || (last && sameTexts(last.files, files))) return { add: null, drop: [] };
  // Two in the same millisecond would be one row.
  const at = Math.max(now, (last?.at ?? 0) + 1);
  const add: Version = { id: versionId(project.id, at), project: project.id, at, why, files };
  let room = MOST.bytes - heavy(add);
  let places = MOST.versions - 1;
  const drop: string[] = [];
  for (const v of [...kept].reverse()) { room -= heavy(v); places--; if (room < 0 || places < 0) drop.push(v.id); }
  return { add, drop };
}

export interface Change { kind: 'same' | 'in' | 'out'; text: string; /** Its line in the text it belongs to, from 1. */ line: number }
/** From one text to another. What is the same at both ends is not compared; past the limit, the middle is told as replaced. */
export function diff(before: string, after: string): Change[] {
  const [a, b] = [before.split('\n'), after.split('\n')];
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const [x, y] = [a.slice(head, a.length - tail), b.slice(head, b.length - tail)];
  const out: Change[] = a.slice(0, head).map((text, i) => ({ kind: 'same', text, line: i + 1 }));
  const left = (i: number): Change => ({ kind: 'out', text: x[i]!, line: head + i + 1 });
  const came = (j: number): Change => ({ kind: 'in', text: y[j]!, line: head + j + 1 });
  if (x.length * y.length > MOST.lines ** 2 / 4) { for (let i = 0; i < x.length; i++) out.push(left(i)); for (let j = 0; j < y.length; j++) out.push(came(j)); }
  else {
    // The longest run of lines in common, from the end to the start, so that it is read forwards.
    const wide = y.length + 1;
    const long = new Uint16Array((x.length + 1) * wide);
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) long[i * wide + j] = x[i] === y[j] ? long[(i + 1) * wide + j + 1]! + 1 : Math.max(long[(i + 1) * wide + j]!, long[i * wide + j + 1]!);
    for (let i = 0, j = 0; i < x.length || j < y.length;) {
      if (i < x.length && j < y.length && x[i] === y[j]) { out.push({ kind: 'same', text: y[j]!, line: head + j + 1 }); i++; j++; }
      else if (i < x.length && (j >= y.length || long[(i + 1) * wide + j]! >= long[i * wide + j + 1]!)) out.push(left(i++));
      else out.push(came(j++));
    }
  }
  for (let i = tail; i > 0; i--) out.push({ kind: 'same', text: b[b.length - i]!, line: b.length - i + 1 });
  return out;
}
/** Only what changed, with some lines around it; `null` stands for what was left out. */
export function around(changes: readonly Change[], lines = 2): (Change | null)[] {
  const near = changes.map((_, i) => changes.slice(Math.max(0, i - lines), i + lines + 1).some((c) => c.kind !== 'same'));
  return changes.flatMap((c, i) => (near[i] ? [c] : near[i - 1] || i === 0 ? [null] : [])).filter((c, i, all) => c !== null || (i > 0 && i < all.length - 1));
}
/** Beside which lines of the text as it is now: what is new, what took the place of something, and where something was taken out. */
export function marksOf(changes: readonly Change[]): { line: number; kind: 'in' | 'edit' | 'out' }[] {
  const out: ReturnType<typeof marksOf> = [];
  let last = 0;
  for (let i = 0; i < changes.length;) {
    if (changes[i]!.kind === 'same') { last = changes[i++]!.line; continue; }
    let gone = 0;
    const came: number[] = [];
    for (; i < changes.length && changes[i]!.kind !== 'same'; i++) if (changes[i]!.kind === 'out') gone++; else came.push(changes[i]!.line);
    came.forEach((line, n) => out.push({ line, kind: n < gone ? 'edit' : 'in' }));
    if (!came.length) out.push({ line: last + 1, kind: 'out' });
    last = came.at(-1) ?? last;
  }
  return out;
}
