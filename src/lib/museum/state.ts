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
