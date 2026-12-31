// What /cursos/ shows, as an address: a place (a kind of thing, or something the student keeps), filters that combine (the level, the
// exam, the subject, the institution, the language), and words. The address is the only state: it is shared, kept by the history and
// read again as it was written. Pure: no DOM, and nothing of the catalogue, so the browser does not receive it twice.
//   /cursos/?tipo=videoaula  ?nivel=superior  ?trilha=enem  ?disciplina=matematica  ?instituicao=harvard-university  ?idioma=pt  ?q=…
//   /cursos/?ver=favoritos: what this browser keeps. The words of before (caminho, exame, tema, fonte, ver=cursos) are read, not written.
import { normalize } from '../search-normalize.ts';

export const PLACES = ['cursos', 'videoaulas', 'playlists', 'trilhas', 'materiais', 'continuar', 'historico', 'biblioteca', 'favoritos', 'depois'] as const;
export type PlaceId = (typeof PLACES)[number];
/** The places filled from this browser's own records. */
export const MINE = ['continuar', 'historico', 'biblioteca', 'favoritos', 'depois'] as const satisfies readonly PlaceId[];
export const isMine = (p: PlaceId | null): p is (typeof MINE)[number] => (MINE as readonly (PlaceId | null)[]).includes(p);

export const PATHS = ['ensino-fundamental', 'ensino-medio', 'vestibulares', 'ensino-superior', 'tecnologia', 'pre-militar'] as const;
export const EXAMS = ['enem', 'uerj'] as const;
/** The six areas of the site, two themes inside Tecnologia that people look for by name, and the subjects of the areas that have many. */
export const AREA_THEMES = ['matematica', 'linguagens', 'natureza', 'humanas', 'tecnologia', 'idiomas', 'programacao', 'ia'] as const;
export const SUBJECT_THEMES = ['portugues', 'redacao', 'fisica', 'quimica', 'biologia', 'historia', 'geografia', 'filosofia', 'sociologia', 'ingles', 'espanhol'] as const;
export const THEMES = [...AREA_THEMES, ...SUBJECT_THEMES] as const;
export type ThemeId = (typeof THEMES)[number];
export const LANGUAGES = ['pt', 'en', 'es'] as const;

export interface State {
  place: PlaceId | null;
  path: (typeof PATHS)[number] | null;
  exam: (typeof EXAMS)[number] | null;
  theme: ThemeId | null;
  /** An institution, by slugOf its name. */
  source: string | null;
  language: (typeof LANGUAGES)[number] | null;
  words: string;
}
export const START: State = { place: null, path: null, exam: null, theme: null, source: null, language: null, words: '' };
/** The words of an address. A kind of thing is written as `tipo`, in the singular; what the student keeps, as `ver`. */
const KIND = { cursos: 'curso', videoaulas: 'videoaula', playlists: 'playlist', trilhas: 'trilha', materiais: 'material' } as const satisfies Partial<Record<PlaceId, string>>;
export const LEVEL = { 'ensino-fundamental': 'fundamental', 'ensino-medio': 'medio', vestibulares: 'vestibular', 'ensino-superior': 'superior', tecnologia: 'tecnologia', 'pre-militar': 'pre-militar' } as const satisfies Record<(typeof PATHS)[number], string>;
const KEYS = { path: ['nivel', 'caminho'], exam: ['trilha', 'exame'], theme: ['disciplina', 'tema'], source: ['instituicao', 'fonte'], language: ['idioma'], words: ['q'] } as const satisfies Record<Exclude<keyof State, 'place'>, readonly string[]>;

const oneOf = <T extends string>(list: readonly T[], v: string | null): T | null => list.find((x) => x === v) ?? null;
/** An address says anything: what is not known is not there. */
export function readState(query: string): State {
  const p = new URLSearchParams(query);
  const get = (key: keyof typeof KEYS): string | null => KEYS[key].map((k) => p.get(k)).find((v) => v !== null) ?? null;
  const kind = p.get('tipo');
  const source = get('source');
  return {
    place: PLACES.find((x) => !isMine(x) && kind !== null && (KIND[x as keyof typeof KIND] === kind || x === kind)) ?? oneOf(PLACES, p.get('ver')),
    path: PATHS.find((x) => LEVEL[x] === get('path')) ?? oneOf(PATHS, get('path')), exam: oneOf(EXAMS, get('exam')), theme: oneOf(THEMES, get('theme')),
    source: source && /^[a-z0-9-]{1,60}$/.test(source) ? source : null,
    language: oneOf(LANGUAGES, get('language')),
    words: (get('words') ?? '').replace(/\s+/g, ' ').trim().slice(0, 100),
  };
}
export function queryOf(state: Partial<State>): string {
  const p = new URLSearchParams();
  if (state.place) { if (isMine(state.place)) p.set('ver', state.place); else p.set('tipo', KIND[state.place as keyof typeof KIND]); }
  for (const key of Object.keys(KEYS) as (keyof typeof KEYS)[]) if (state[key]) p.set(KEYS[key][0], key === 'path' ? LEVEL[state.path!] : state[key]!);
  const text = p.toString();
  return text ? `?${text}` : '';
}
/** Nothing chosen: the page is the one to explore. */
export const isStart = (s: State): boolean => Object.values(s).every((v) => !v);
/** A filter chosen again is let go; the others stay. */
export const toggled = <K extends 'path' | 'exam' | 'theme' | 'source' | 'language'>(s: State, key: K, value: State[K]): State => ({ ...s, [key]: s[key] === value ? null : value });

export const slugOf = (name: string): string => normalize(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Where the disciplines of interest are kept, among the preferences of this browser. */
export const INTERESTS = 'interests';

/** What a card says of itself, read from its data-*. */
export interface Facets { kind: 'cursos' | 'videoaulas' | 'playlists' | 'trilhas' | 'materiais'; paths: readonly string[]; exams: readonly string[]; themes: readonly string[]; sources: readonly string[]; languages: readonly string[]; words: string }
export function matches(f: Facets, s: State): boolean {
  // Whoever asks for video lessons finds the playlists too: each is a row of them.
  if (s.place && !isMine(s.place) && f.kind !== s.place && !(s.place === 'videoaulas' && f.kind === 'playlists')) return false;
  if (s.path && !f.paths.includes(s.path)) return false;
  if (s.exam && !f.exams.includes(s.exam)) return false;
  if (s.theme && !f.themes.includes(s.theme)) return false;
  if (s.source && !f.sources.includes(s.source)) return false;
  if (s.language && !f.languages.includes(s.language)) return false;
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
