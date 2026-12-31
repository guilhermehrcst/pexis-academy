// What /biblioteca/ shows, as an address: a format, or something the student keeps; filters that combine; words; or one work. As in
// /cursos/ (src/lib/learn/state.ts), the address is the only state. Pure: no DOM, and nothing of the collection.
//   /biblioteca/?tipo=livro  ?disciplina=fisica  ?idioma=pt  ?fonte=openstax  ?nivel=vestibular  ?q=…  ?ver=favoritos  ?obra=dom-casmurro
import { normalize } from '../search-normalize.ts';
import { LEVEL, PATHS } from '../learn/state.ts';

export const FORMATS = ['livro', 'artigo', 'apostila', 'documentacao', 'prova', 'exercicio', 'historico', 'universitario'] as const;
export const CATEGORIES = ['matematica', 'fisica', 'quimica', 'biologia', 'computacao', 'engenharia', 'historia', 'filosofia', 'literatura', 'sociais', 'idiomas', 'economia'] as const;
export const KEPT = ['salvos', 'favoritos', 'historico'] as const;
export interface State {
  format: (typeof FORMATS)[number] | null; category: (typeof CATEGORIES)[number] | null; language: 'pt' | 'en' | 'es' | null; source: string | null;
  path: (typeof PATHS)[number] | null; kept: (typeof KEPT)[number] | null; words: string;
  /** One work, open. The rest of the address is where it goes back to. */
  work: string | null;
}
export const START: State = { format: null, category: null, language: null, source: null, path: null, kept: null, words: '', work: null };
const oneOf = <T extends string>(list: readonly T[], v: string | null): T | null => list.find((x) => x === v) ?? null;
/** /materiais/ said the kinds in the plural, and the path as `caminho`. */
const OLD: Readonly<Record<string, string>> = { livros: 'livro', provas: 'prova' };
const slug = (v: string | null): string | null => (v && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v) ? v : null);
export function readState(query: string): State {
  const p = new URLSearchParams(query);
  const level = p.get('nivel') ?? p.get('caminho');
  const kind = p.get('tipo');
  return {
    format: oneOf(FORMATS, kind === null ? null : Object.hasOwn(OLD, kind) ? OLD[kind]! : kind), category: oneOf(CATEGORIES, p.get('disciplina')), language: oneOf(['pt', 'en', 'es'] as const, p.get('idioma')), source: slug(p.get('fonte')),
    path: PATHS.find((x) => LEVEL[x] === level) ?? oneOf(PATHS, level), kept: oneOf(KEPT, p.get('ver')), words: (p.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 100), work: slug(p.get('obra')),
  };
}
export function queryOf(s: Partial<State>): string {
  const p = new URLSearchParams();
  const put = (name: string, v: string | null | undefined): void => { if (v) p.set(name, v); };
  put('ver', s.kept); put('tipo', s.format); put('disciplina', s.category); put('nivel', s.path && LEVEL[s.path]); put('idioma', s.language); put('fonte', s.source); put('q', s.words); put('obra', s.work);
  const text = p.toString();
  return text ? `?${text}` : '';
}
export const isStart = (s: State): boolean => Object.values(s).every((v) => !v);

/** What a card says of itself, read from its data-*. */
export interface Facets { format: string; categories: readonly string[]; language: string; source: string; paths: readonly string[]; words: string }
export function matches(f: Facets, s: State): boolean {
  if (s.format && f.format !== s.format) return false;
  if (s.category && !f.categories.includes(s.category)) return false;
  if (s.language && f.language !== s.language) return false;
  if (s.source && f.source !== s.source) return false;
  if (s.path && !f.paths.includes(s.path)) return false;
  const text = ` ${f.words}`;
  return normalize(s.words).split(/[^\p{L}\p{N}+#]+/u).filter(Boolean).every((w) => text.includes(` ${w}`));
}
