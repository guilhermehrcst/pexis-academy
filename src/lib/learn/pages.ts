// The page of the notebook that belongs to a course, a playlist, a video, a trail, a work of the library or an exhibition of the museum: always the same one, so asking twice opens it.
import type { DocNode } from '../notes/model.ts';
import { pageIdOf } from '../video/address.ts';

/** Ids of pages are short and have only small letters and digits: the ones of playlists are neither, so theirs is a sum of it. */
function sum(text: string): string {
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (const c of text) { a = Math.imul(a ^ c.charCodeAt(0), 0x01000193); b = Math.imul(b ^ c.charCodeAt(0), 0x5bd1e995) ^ (b >>> 13); }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}
export function pageFor(key: string): string {
  const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'video') return pageIdOf(id);
  if (kind === 'playlist') return `playlist-${sum(id)}`;
  // Two long ids may start alike.
  if (kind === 'work') return `obra-${id.length > 50 ? `${id.slice(0, 40)}-${sum(id)}` : id}`;
  if (kind === 'exhibition') return `museu-${id}`;
  return `${kind === 'trail' ? 'trilha' : 'curso'}-${id.slice(0, 50)}`;
}
/** What it starts with: where the thing is, and a line to write in. */
export const firstLines = (title: string, href: string): DocNode => ({ type: 'doc', content: [
  { type: 'paragraph', content: [{ type: 'text', text: title, marks: [{ type: 'link', attrs: { href } }] }] },
  { type: 'paragraph' },
] });
