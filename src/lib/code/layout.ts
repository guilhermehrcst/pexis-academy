// Where the open files of a project are: one group of tabs, or two, side by side or one over the other. Only places: the text of a file and
// what was undone in it belong to the file (src/scripts/code/editor.ts), and are the same in both groups.
//
// What is always true, whatever is asked: there is one group or two; a file is in a group once; a group shows one of its files; and a second
// group is never empty: the last file that leaves it takes it away.
export interface Group { files: string[]; active: string | null }
export type Way = 'row' | 'column';
export interface Layout { groups: Group[]; /** The one that hears what is asked. */ at: number; way: Way; /** How much of the room the first one has. */ share: number }
export const SHARE = { least: 0.2, most: 0.8, even: 0.5 } as const;
export const shareOf = (v: number): number => (Number.isFinite(v) ? Math.max(SHARE.least, Math.min(SHARE.most, v)) : SHARE.even);

const group = (files: readonly string[], active: string | null): Group => { const own = [...new Set(files)]; return { files: own, active: active !== null && own.includes(active) ? active : own[0] ?? null }; };
export const single = (files: readonly string[], active: string | null): Layout => ({ groups: [group(files, active)], at: 0, way: 'row', share: SHARE.even });
export const here = (l: Layout): Group => l.groups[l.at]!;
export const union = (l: Layout): string[] => [...new Set(l.groups.flatMap((g) => g.files))];

/** The file is in front in a group; a new one goes after the one that was there, or where it is asked to. */
export function show(l: Layout, path: string, at = l.at, index?: number): void {
  const g = l.groups[at];
  if (!g) return;
  if (!g.files.includes(path)) g.files.splice(index ?? (g.active === null ? g.files.length : g.files.indexOf(g.active) + 1), 0, path);
  g.active = path;
  l.at = at;
}
function settle(l: Layout): void {
  const left = l.groups.filter((g) => g.files.length);
  if (left.length === l.groups.length) return;
  const now = here(l);
  l.groups = left.length ? left : [{ files: [], active: null }];
  l.at = Math.max(0, l.groups.indexOf(now));
}
const drop = (g: Group, path: string): void => { const i = g.files.indexOf(path); if (i < 0) return; g.files.splice(i, 1); if (g.active === path) g.active = g.files[Math.min(i, g.files.length - 1)] ?? null; };
export function shut(l: Layout, path: string, at = l.at): void { const g = l.groups[at]; if (g) { drop(g, path); settle(l); } }
/** A second group, with the file that is in front (or another one) in both: nothing leaves the first. */
export function split(l: Layout, way: Way, path = here(l).active): boolean {
  if (l.groups.length > 1) { l.way = way; return true; }
  if (path === null) return false;
  l.way = way; l.share = SHARE.even;
  l.groups.push({ files: [path], active: path }); l.at = 1;
  return true;
}
/** To another place in its group, to the other group, or to a new one (`to` is how many there are). `index` counts the tabs as they are seen
 *  before the move. */
export function carry(l: Layout, path: string, from: number, to: number, index?: number): boolean {
  const a = l.groups[from];
  if (!a?.files.includes(path) || to < 0 || to > 1) return false;
  if (from === to) {
    const was = a.files.indexOf(path);
    const place = index === undefined ? was : index > was ? index - 1 : index;
    a.files.splice(was, 1); a.files.splice(Math.max(0, Math.min(a.files.length, place)), 0, path);
    a.active = path; l.at = from;
    return true;
  }
  // The only file of the only group has nowhere else to go.
  if (!l.groups[to]) { if (a.files.length < 2) return false; l.groups.push({ files: [], active: null }); l.share = SHARE.even; }
  const b = l.groups[to]!;
  drop(a, path);
  show(l, path, to, index ?? b.files.length);
  settle(l);
  return true;
}
/** One group again: the tabs of the second come after the ones of the first, and what was being written stays in front. */
export function join(l: Layout): void {
  const { active } = here(l);
  l.groups = [group(union(l), active)]; l.at = 0;
}
export function renamed(l: Layout, to: (path: string) => string): void { for (const g of l.groups) { const { active } = g; g.files = [...new Set(g.files.map(to))]; g.active = active && to(active); } }
export function prune(l: Layout, has: (path: string) => boolean): void { for (const g of l.groups) for (const p of [...g.files]) if (!has(p)) drop(g, p); settle(l); }
/** The tab before or after the one in front, and round. */
export function beside(l: Layout, by: number): string | null { const g = here(l); return g.active === null ? null : g.files[(g.files.indexOf(g.active) + by + g.files.length * 2) % g.files.length] ?? null; }

/** What was kept, when it still says something true of the project; otherwise one group with the files the project says are open. */
export function readLayout(raw: unknown, has: (path: string) => boolean, files: readonly string[], active: string | null): Layout {
  const plain = single(files.filter(has), active);
  const r = raw as Partial<Layout> | null | undefined;
  if (typeof r !== 'object' || r === null || !Array.isArray(r.groups) || r.groups.length !== 2) return plain;
  const groups = r.groups.map((g: Partial<Group> | null) => group((Array.isArray(g?.files) ? g.files : []).filter((p): p is string => typeof p === 'string' && has(p)), typeof g?.active === 'string' ? g.active : null));
  if (groups.some((g) => !g.files.length)) return plain;
  return { groups, at: r.at === 1 ? 1 : 0, way: r.way === 'column' ? 'column' : 'row', share: shareOf(Number(r.share)) };
}
