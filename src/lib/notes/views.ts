// /notes/?view=…: one address for each place of Notes+, to share or to write by hand. Each place keeps the page it always had, which is
// where the links of the sidebar go: the student who follows one of these is taken there. No address made before changes.
export const VIEWS = {
  cursos: '/notes/cursos/',
  anotacoes: '/notes/anotacoes/',
  planejamento: '/notes/planejamento/',
  biblioteca: '/notes/biblioteca/',
  laboratorio: '/notes/laboratorio/',
  desafios: '/notes/desafios/',
  flashcards: '/notes/flashcards/',
  revisao: '/notes/revisao/',
  simulado: '/notes/simulado/',
  foco: '/notes/foco/',
  progresso: '/notes/progresso/',
  dados: '/notes/dados/',
} as const;
export type View = keyof typeof VIEWS;
/** null: no place of that name, and the start stays as it is. */
export function viewOf(search: string): View | null {
  const asked = new URLSearchParams(search).get('view');
  return asked !== null && Object.hasOwn(VIEWS, asked) ? (asked as View) : null;
}
