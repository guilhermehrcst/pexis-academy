// What /cursos/ shows, as an address: a place (a kind of thing, or something the student keeps), up to three filters that combine
// (who it is for, the exam, the theme), an institution, and words. The address is the only state: it is shared, kept by the history
// and read again as it was written. Pure: no DOM, and nothing of the catalogue, so the browser does not receive it twice.
import { normalize } from '../search-normalize.ts';

export const PLACES = ['cursos', 'videoaulas', 'trilhas', 'materiais', 'continuar', 'historico', 'biblioteca', 'favoritos', 'depois'] as const;
export type PlaceId = (typeof PLACES)[number];
/** The places filled from this browser's own records. */
export const MINE = ['continuar', 'historico', 'biblioteca', 'favoritos', 'depois'] as const satisfies readonly PlaceId[];
export const isMine = (p: PlaceId | null): p is (typeof MINE)[number] => (MINE as readonly (PlaceId | null)[]).includes(p);

export const PATHS = ['ensino-fundamental', 'ensino-medio', 'vestibulares', 'ensino-superior', 'tecnologia', 'pre-militar'] as const;
export const EXAMS = ['enem'] as const;
/** The six areas of the site, and two themes inside Tecnologia that people look for by name. */
export const THEMES = ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas', 'programacao', 'ia'] as const;
export type ThemeId = (typeof THEMES)[number];

export interface State {
  place: PlaceId | null;
  path: (typeof PATHS)[number] | null;
  exam: (typeof EXAMS)[number] | null;
  theme: ThemeId | null;
  /** An institution, by slugOf its name. */
  source: string | null;
  words: string;
}
export const START: State = { place: null, path: null, exam: null, theme: null, source: null, words: '' };
const KEYS = { place: 'ver', path: 'caminho', exam: 'exame', theme: 'tema', source: 'fonte', words: 'q' } as const satisfies Record<keyof State, string>;

const oneOf = <T extends string>(list: readonly T[], v: string | null): T | null => list.find((x) => x === v) ?? null;
/** An address says anything: what is not known is not there. */
export function readState(query: string): State {
  const p = new URLSearchParams(query);
  const source = p.get(KEYS.source);
  return {
    place: oneOf(PLACES, p.get(KEYS.place)), path: oneOf(PATHS, p.get(KEYS.path)), exam: oneOf(EXAMS, p.get(KEYS.exam)), theme: oneOf(THEMES, p.get(KEYS.theme)),
    source: source && /^[a-z0-9-]{1,60}$/.test(source) ? source : null,
    words: (p.get(KEYS.words) ?? '').replace(/\s+/g, ' ').trim().slice(0, 100),
  };
}
export function queryOf(state: Partial<State>): string {
  const p = new URLSearchParams();
  for (const key of Object.keys(KEYS) as (keyof State)[]) if (state[key]) p.set(KEYS[key], state[key]!);
  const text = p.toString();
  return text ? `?${text}` : '';
}
/** Nothing chosen: the page is the one to explore. */
export const isStart = (s: State): boolean => Object.values(s).every((v) => !v);
/** A filter chosen again is let go; the others stay. */
export const toggled = <K extends 'path' | 'exam' | 'theme' | 'source'>(s: State, key: K, value: State[K]): State => ({ ...s, [key]: s[key] === value ? null : value });

export const slugOf = (name: string): string => normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Where the disciplines of interest are kept, among the preferences of this browser. */
export const INTERESTS = 'interests';

/** What a card says of itself, read from its data-*. */
export interface Facets { kind: 'cursos' | 'videoaulas' | 'trilhas' | 'materiais'; paths: readonly string[]; exams: readonly string[]; themes: readonly string[]; sources: readonly string[]; words: string }
export function matches(f: Facets, s: State): boolean {
  if (s.place && !isMine(s.place) && f.kind !== s.place) return false;
  if (s.path && !f.paths.includes(s.path)) return false;
  if (s.exam && !f.exams.includes(s.exam)) return false;
  if (s.theme && !f.themes.includes(s.theme)) return false;
  if (s.source && !f.sources.includes(s.source)) return false;
  // Every word, at the start of some word of the card: "cal" finds "Cálculo", "a" does not find everything.
  const text = ` ${f.words}`;
  return normalize(s.words).split(/[^\p{L}\p{N}+#]+/u).filter(Boolean).every((w) => text.includes(` ${w}`));
}

/** What to show beside what the student already studies: of the same subject first, of the same area next, never what was already
 *  opened. The same records give the same list. */
export interface Candidate { key: string; subject: string | null; themes: readonly string[] }
export function related(all: readonly Candidate[], signals: { subjects: readonly string[]; themes: readonly string[]; seen: ReadonlySet<string> }, max = 4): string[] {
  if (!signals.subjects.length && !signals.themes.length) return [];
  const scored = all.flatMap((c, i) => {
    if (signals.seen.has(c.key)) return [];
    const score = (c.subject && signals.subjects.includes(c.subject) ? 2 : 0) + (c.themes.some((t) => signals.themes.includes(t)) ? 1 : 0);
    return score ? [{ key: c.key, score, i }] : [];
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, max).map((x) => x.key);
}
