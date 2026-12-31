// What this browser remembers of courses, playlists and videos: what was opened, kept or finished, and where a video stopped. Time
// playing is time playing: nothing here says that something was learned, and nothing reaches the exercises, the review or the plan.
import { isListId, isVideoId } from './address.ts';
import { SUBJECTS, type SubjectId } from '../taxonomy.ts';

/** What YouTube says of a video or a playlist. It is theirs and may change, so it is not kept: read again each time the video
 *  is opened, and forgotten thirty days after it was last read. */
export interface Said { title: string; author: string; at: number }
/** saved: in the library. later: to study later. favorite: one of the preferred. The three are the student's and do not touch one
 *  another. openedAt is 0 for what was kept and not opened yet: only what was opened is in the history. */
interface Common { id: string; name: string; said: Said | null; subject: SubjectId | null; saved: boolean; later: boolean; favorite: boolean; addedAt: number; openedAt: number; doneAt: number | null; from: 'address' | 'team' | 'search' }
export interface VideoItem extends Common { kind: 'video'; duration: number; position: number; /** Seconds it played here. */ played: number; list: string | null }
export interface ListItem extends Common { kind: 'playlist'; videos: string[]; /** The video it was left at. */ now: string | null }
/** A course of the catalogue, by its id there (src/lib/learning-resources.ts). It happens on the site of who offers it: how far the
 *  student is in it is not known here, only that it was opened, and that the student said it is done. */
export interface CourseItem extends Common { kind: 'course' }
/** A work of the library (src/lib/library/works.ts), read at its source or on a page of the notebook. */
export interface WorkItem extends Common { kind: 'work' }
export type Item = VideoItem | ListItem | CourseItem | WorkItem;
export type Kind = Item['kind'];

export const KEPT = 30 * 86_400_000;
export const LIMIT = { name: 200, videos: 200 } as const;
export const keyOfItem = (item: Pick<Item, 'kind' | 'id'>): string => `${item.kind}:${item.id}`;
export const isItemKey = (key: string): boolean => /^(video|playlist|course|work):/.test(key);

const isCourseId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v);
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isText = (v: unknown): v is string => typeof v === 'string' && v.length <= LIMIT.name;
const isSaid = (v: unknown): v is Said => isRec(v) && isText(v['title']) && isText(v['author']) && isNumber(v['at']);
export function isItem(v: unknown): v is Item {
  if (!isRec(v) || !isText(v['name']) || !(v['said'] === null || isSaid(v['said'])) || !(v['subject'] === null || Object.hasOwn(SUBJECTS, String(v['subject'])))) return false;
  if (!['favorite', 'saved', 'later'].every((k) => typeof v[k] === 'boolean') || !(v['doneAt'] === null || isNumber(v['doneAt'])) || !isNumber(v['addedAt']) || !isNumber(v['openedAt']) || !['address', 'team', 'search'].includes(v['from'] as string)) return false;
  if (v['kind'] === 'video') return isVideoId(v['id']) && isNumber(v['duration']) && isNumber(v['position']) && isNumber(v['played']) && (v['list'] === null || isListId(v['list']));
  if (v['kind'] === 'course' || v['kind'] === 'work') return isCourseId(v['id']);
  return v['kind'] === 'playlist' && isListId(v['id']) && Array.isArray(v['videos']) && v['videos'].length <= LIMIT.videos && v['videos'].every(isVideoId) && (v['now'] === null || isVideoId(v['now']));
}

const common = (id: string, now: number) => ({ id, name: '', said: null, subject: null, saved: false, later: false, favorite: false, addedAt: now, openedAt: 0, doneAt: null, from: 'team' as const });
export const newVideo = (id: string, now: number, over: Partial<VideoItem> = {}): VideoItem => ({ ...common(id, now), kind: 'video', duration: 0, position: 0, played: 0, list: null, ...over });
export const newList = (id: string, now: number, over: Partial<ListItem> = {}): ListItem => ({ ...common(id, now), kind: 'playlist', videos: [], now: null, ...over });
export const newCourse = (id: string, now: number, over: Partial<CourseItem> = {}): CourseItem => ({ ...common(id, now), kind: 'course', ...over });
export const newWork = (id: string, now: number, over: Partial<WorkItem> = {}): WorkItem => ({ ...common(id, now), kind: 'work', ...over });
export const newItem = (kind: Kind, id: string, now: number): Item => ({ video: newVideo, playlist: newList, course: newCourse, work: newWork })[kind](id, now);
/** Nothing in it is worth keeping: what was marked and unmarked, and never opened. */
export const isEmpty = (i: Item): boolean => !i.saved && !i.later && !i.favorite && !i.openedAt && i.doneAt === null && i.from !== 'address' && !i.name;

/** What someone else wrote, made fit to show: one line, no invisible marks that turn or hide text. It is only ever put on the
 *  page as text. */
export const clean = (v: unknown): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMIT.name) : '');
export const said = (title: unknown, author: unknown, at: number): Said | null => (clean(title) ? { title: clean(title), author: clean(author), at } : null);
export const fresh = <T extends Item>(item: T, now: number): T => (item.said && now - item.said.at > KEPT ? { ...item, said: null } : item);
/** The name the student gave, or the one YouTube says. Empty when there is neither. */
export const nameOf = (item: Item): string => item.name || item.said?.title || '';

/** Close enough to the end: what is left is a farewell. */
const nearEnd = (v: Pick<VideoItem, 'position' | 'duration'>): boolean => v.duration > 0 && v.position >= v.duration - Math.min(15, v.duration * 0.05);
/** Where to go on from: a video seen to its end starts again. */
export const resumeAt = (v: VideoItem): number => (nearEnd(v) ? 0 : v.position);
/** A stretch of playing. `seconds` is the time that passed while it played, whatever the speed. */
export function played(v: VideoItem, seconds: number, position: number, duration: number): VideoItem {
  return { ...v, played: v.played + Math.max(0, seconds), position: Math.max(0, duration ? Math.min(position, duration) : position), duration: duration || v.duration };
}
export const partOf = (v: VideoItem): number => (v.doneAt !== null ? 1 : v.duration ? Math.min(1, v.position / v.duration) : 0);

export const VIEWS = ['all', 'doing', 'done', 'saved', 'later', 'favorite', 'added', 'history'] as const;
export type View = (typeof VIEWS)[number];
/** `done`: the videos finished (finished()), to know whether a playlist is. */
export const isDone = (item: Item, done: ReadonlySet<string>): boolean => item.doneAt !== null || (item.kind === 'playlist' && item.videos.length > 0 && item.videos.every((id) => done.has(id)));
export function shows(item: Item, view: View, done: ReadonlySet<string>): boolean {
  if (view === 'favorite' || view === 'saved' || view === 'later') return item[view];
  if (view === 'added') return item.from === 'address';
  if (view === 'history') return item.openedAt > 0;
  if (view === 'all') return true;
  if (view === 'done') return isDone(item, done);
  return !isDone(item, done) && item.openedAt > 0 && (item.kind !== 'video' || item.played > 0);
}
export const latest = (items: readonly Item[]): Item[] => [...items].sort((a, b) => b.openedAt - a.openedAt || (a.id < b.id ? -1 : 1));
/** What to go on with in the courses: videos left half way and playlists not finished, the last one first; a video of a playlist that is
 *  already there is not said twice. */
export function going(items: readonly Item[], max = 3): Item[] {
  const done = finished(items);
  const doing = latest(items).filter((i) => i.kind !== 'work' && shows(i, 'doing', done));
  const lists = new Set(doing.filter((i) => i.kind === 'playlist').map((i) => i.id));
  return doing.filter((i) => i.kind !== 'video' || !(i.list && lists.has(i.list))).slice(0, max);
}
export const finished = (items: readonly Item[]): Set<string> => new Set(items.filter((i): i is VideoItem => i.kind === 'video' && i.doneAt !== null).map((i) => i.id));

/** Two records of the same thing, one from a backup: the last used says where it stopped, and nothing done in either is lost.
 *  Time is not added up: the two may have counted the same afternoon. */
export function together(a: Item, b: Item): Item {
  if (a.kind !== b.kind) return a;
  const [last, first] = b.openedAt > a.openedAt ? [b, a] : [a, b];
  const both = { name: last.name || first.name, said: last.said ?? first.said, subject: last.subject ?? first.subject, favorite: a.favorite || b.favorite, saved: a.saved || b.saved, later: a.later || b.later, doneAt: last.doneAt ?? first.doneAt, addedAt: Math.min(a.addedAt, b.addedAt) };
  if (last.kind === 'video' && first.kind === 'video') return { ...last, ...both, duration: last.duration || first.duration, played: Math.max(last.played, first.played), list: last.list ?? first.list };
  if (last.kind === 'playlist' && first.kind === 'playlist') return { ...last, ...both, videos: last.videos.length ? last.videos : first.videos, now: last.now ?? first.now };
  if (last.kind === 'work' && first.kind === 'work') return { ...last, ...both };
  return last.kind === 'course' && first.kind === 'course' ? { ...last, ...both } : a;
}
