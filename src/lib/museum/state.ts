// What /museu/ shows, as an address: the hall, one exhibition, or one object of it. Pure: no DOM, and nothing of the collection.
//   /museu/  ?exposicao=sistema-solar  ?exposicao=dinossauros&objeto=triceratops
export const EXHIBITIONS = ['sistema-solar', 'historia-computacao', 'linguagens', 'aviacao-brasileira', 'dinossauros', 'atomo'] as const;
export type ExhibitionId = (typeof EXHIBITIONS)[number];
export interface State { exhibition: ExhibitionId | null; object: string | null }
const isExhibition = (v: string | null): v is ExhibitionId => EXHIBITIONS.some((x) => x === v);
/** The fragment says the same: it is what a link has for whoever has no script. What does not exist is the hall. */
export function readState(query: string, hash = ''): State {
  const p = new URLSearchParams(query);
  const named = p.get('exposicao') ?? hash.replace(/^#/, '');
  const object = p.get('objeto');
  if (!isExhibition(named)) return { exhibition: null, object: null };
  return { exhibition: named, object: object && /^[a-z0-9][a-z0-9-]{0,63}$/.test(object) ? object : null };
}
export const queryOf = (s: Partial<State>): string => (s.exhibition ? `?exposicao=${s.exhibition}${s.object ? `&objeto=${s.object}` : ''}` : '');

/* ---- The volumes: what is read page by page, in the same address.  /museu/?volume=mentes&pagina=3 */
/** How many pages each one has. What is on them is in volumes.ts, which does not go to the browser. */
export const VOLUMES = { mentes: 5 } as const;
export type VolumeId = keyof typeof VOLUMES;
export interface Place { volume: VolumeId; page: number }
/** The page asked for, or the cover when there is no such page. A volume that does not exist is no place at all. */
export function readPlace(query: string, hash = ''): Place | null {
  const p = new URLSearchParams(query);
  const [, named, at] = /^#([a-z]+)-(\d{1,3})$/.exec(hash) ?? [];
  const volume = p.get('volume') ?? named ?? '';
  if (!Object.hasOwn(VOLUMES, volume)) return null;
  const asked = p.get('pagina') ?? (p.has('volume') ? '1' : at) ?? '1';
  const page = /^\d{1,3}$/.test(asked) ? Number(asked) : 1;
  return { volume: volume as VolumeId, page: page >= 1 && page <= VOLUMES[volume as VolumeId] ? page : 1 };
}
export const placeOf = ({ volume, page }: Place): string => `?volume=${volume}${page > 1 ? `&pagina=${page}` : ''}`;
