// What an address of PCode asks for. Everything is after the #: no server is told which project, lesson or exercise it is. Older
// addresses had the same words after a ?, and are still read.
import { TRAIL, type Part } from '../../content/code/trail.ts';
import { LANGUAGES, type LanguageId } from './languages.ts';
import { isOwnPage, type Link } from './project.ts';

export type Ask =
  | { kind: 'none' }
  /** The address asks for something PCode does not have: the student is told what, and nothing is made in its place. */
  | { kind: 'unknown'; what: 'language' | 'part' | 'place'; value: string }
  | { kind: 'project'; id: string; path: string | null }
  | { kind: 'task'; id: string; link: Link | null }
  | { kind: 'example'; id: string; link: Link | null }
  | { kind: 'trail'; part: Part['id'] }
  | { kind: 'new'; language: LanguageId | null; link: Link | null };

const ID = /^[\w-]{8,64}$/;
const linkOf = (path: string | null, title: string | null): Link | null =>
  (path && isOwnPage(path) ? { path, title: (title ?? '').slice(0, 120) } : null);

export function readAddress(hash: string, search = ''): Ask {
  const text = hash.replace(/^#/, '');
  if (ID.test(text) && !text.includes('=')) return { kind: 'project', id: text, path: null };
  const q = new URLSearchParams(text.includes('=') ? text : search);
  const link = linkOf(q.get('de'), q.get('titulo'));
  const project = q.get('projeto');
  if (project && ID.test(project)) return { kind: 'project', id: project, path: q.get('arquivo') };
  const task = q.get('exercicio');
  if (task) return { kind: 'task', id: task, link };
  const example = q.get('exemplo');
  if (example) return { kind: 'example', id: example, link };
  const trail = q.get('trilha');
  const part = TRAIL.find((p) => p.id === trail);
  if (part) return { kind: 'trail', part: part.id };
  if (trail) return { kind: 'unknown', what: 'part', value: trail.slice(0, 40) };
  const asked = q.get('linguagem');
  const language = LANGUAGES.find((l) => l.id === asked?.trim().toLowerCase())?.id ?? null;
  if (asked && !language) return { kind: 'unknown', what: 'language', value: asked.slice(0, 40) };
  if (language || link) return { kind: 'new', language, link };
  // What comes after a ? may be of whoever shared the link. After the #, it is for PCode; #main is the way past the header.
  return text && text !== 'main' ? { kind: 'unknown', what: 'place', value: text.slice(0, 40) } : { kind: 'none' };
}
export const fileAddress = (project: string, path: string): string => `/code/#${new URLSearchParams({ projeto: project, arquivo: path })}`;
