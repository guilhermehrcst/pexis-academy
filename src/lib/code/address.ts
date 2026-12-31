// What an address of PCode asks for. Everything is after the #: no server is told which project, lesson or exercise it is. Older
// addresses had the same words after a ?, and are still read.
import { TRAIL, type Part } from '../../content/code/trail.ts';
import { LANGUAGES, type LanguageId } from './languages.ts';
import type { Link } from './project.ts';

export type Ask =
  | { kind: 'none' }
  | { kind: 'project'; id: string; path: string | null }
  | { kind: 'task'; id: string; link: Link | null }
  | { kind: 'example'; id: string; link: Link | null }
  | { kind: 'trail'; part: Part['id'] }
  | { kind: 'new'; language: LanguageId | null; link: Link | null };

const ID = /^[\w-]{8,64}$/;
/** Only a page of this site is a place to go back to. */
const linkOf = (path: string | null, title: string | null): Link | null =>
  (path && /^\/(notes|cursos)\/[\w./?=&%#-]*$/.test(path) && !path.includes('//') ? { path, title: (title ?? '').slice(0, 120) } : null);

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
  const part = TRAIL.find((p) => p.id === q.get('trilha'));
  if (part) return { kind: 'trail', part: part.id };
  const language = LANGUAGES.find((l) => l.id === q.get('linguagem'))?.id ?? null;
  return language || link ? { kind: 'new', language, link } : { kind: 'none' };
}
export const fileAddress = (project: string, path: string): string => `/code/#${new URLSearchParams({ projeto: project, arquivo: path })}`;
