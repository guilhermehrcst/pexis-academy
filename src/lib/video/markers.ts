// Moments of a video in the notes: "08:42 — Função quadrática". A moment is an ordinary link of the notebook, to that second of
// the video on YouTube. So it is saved, copied, exported and opened anywhere as any link is; beside the video it moves the player.
import type { DocNode } from '../notes/model.ts';
import { addressOf, clock, readAddress } from './address.ts';

export interface Marker { video: string; at: number; label: string }
/** A link to a second of a video. One to the video as a whole is a link like the others. */
export function momentOf(href: string): { video: string; at: number } | null {
  if (!/[?&]t=\d/.test(href)) return null;
  const place = readAddress(href);
  return place?.video ? { video: place.video, at: place.at } : null;
}
export const markerLine = (video: string, at: number): DocNode => ({ type: 'paragraph', content: [
  // t=0 is a moment too: the opening of the video.
  { type: 'text', text: clock(at), marks: [{ type: 'link', attrs: { href: at >= 1 ? addressOf({ video, at }) : `${addressOf({ video })}&t=0s` } }] },
  { type: 'text', text: ' — ' },
] });

/** The moments of a page, in the order of the video. Each is called by the line it is in. */
export function markersOf(doc: DocNode, video: string): Marker[] {
  const found: Marker[] = [];
  const visit = (node: DocNode): void => {
    const own: Marker[] = [];
    let text = '';
    for (const child of node.content ?? []) {
      if (child.type !== 'text') { visit(child); continue; }
      const moments = (child.marks ?? []).flatMap((m) => (m.type === 'link' && typeof m.attrs?.['href'] === 'string' ? momentOf(m.attrs['href']) ?? [] : []));
      const here = moments.find((m) => m.video === video);
      if (here) own.push({ ...here, label: '' });
      text += here ? ' ' : child.text ?? '';
    }
    const label = text.replace(/\s+/g, ' ').replace(/^[\s—–:-]+|[\s—–:-]+$/g, '').slice(0, 120);
    found.push(...own.map((m) => ({ ...m, label })));
  };
  visit(doc);
  return found.sort((a, b) => a.at - b.at);
}
