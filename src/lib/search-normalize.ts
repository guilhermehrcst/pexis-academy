// Search text as students type it: lowercase, without accents, single spaces. Shared by the index (at
// build time) and the /buscar/ script (in the browser), so both sides read words the same way.

export const normalize = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Many courses and works are in English, and a student looks for them in Portuguese: "calculo" has to find "Single Variable Calculus".
 *  The names of what is taught, and nothing else: a title is never translated, only found. */
const TAUGHT: readonly (readonly [RegExp, string])[] = ([
  ['calculus', 'calculo'], ['linear algebra', 'algebra linear'], ['algebra', 'algebra'], ['mathematics', 'matematica'], ['probability', 'probabilidade'], ['statistics', 'estatistica'], ['geometry', 'geometria'],
  ['physics', 'fisica'], ['chemistry', 'quimica'], ['organic chemistry', 'quimica organica'], ['biology', 'biologia'], ['psychology', 'psicologia'], ['philosophy', 'filosofia'], ['economics', 'economia'],
  ['history', 'historia'], ['science', 'ciencia'], ['computer science', 'ciencia da computacao'], ['data science', 'ciencia de dados'], ['programming', 'programacao'], ['algorithms?', 'algoritmos'],
  ['databases?', 'banco de dados'], ['machine learning', 'aprendizado de maquina'], ['neural networks?', 'redes neurais'], ['artificial intelligence', 'inteligencia artificial'], ['computational thinking', 'pensamento computacional'],
] as const).map(([english, portuguese]) => [new RegExp(`\\b${english}\\b`), portuguese]);
export const inPortuguese = (text: string): string => { const plain = normalize(text); return TAUGHT.filter(([english]) => english.test(plain)).map(([, portuguese]) => portuguese).join(' '); };

/** Every word of the query appears in the terms, in any order. An empty query matches everything. */
export const matches = (terms: string, query: string): boolean =>
  normalize(query).split(' ').filter(Boolean).every((word) => terms.includes(word));

export const filterEntries = (
  entries: readonly { id: string; terms: string }[],
  query: string,
): { visible: string[]; count: number } => {
  const visible = entries.filter((entry) => matches(entry.terms, query)).map((entry) => entry.id);
  return { visible, count: visible.length };
};
