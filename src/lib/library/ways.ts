// Where a work leads inside Paulex Edu: the rooms of the museum it was read for (src/lib/museum/exhibitions.ts), and the language of PCode
// it teaches or documents. Written by hand, checked by tests/library.test.ts: nothing is guessed from a title.
import type { LanguageId } from '../code/languages.ts';

export const CODE_OF: Readonly<Record<string, LanguageId>> = {
  'tutorial-python': 'python', 'biblioteca-padrao-python': 'python', 'openstax-introduction-python-programming': 'python',
  'manual-lua-54': 'lua', 'manual-lua-52-pt': 'lua', 'programming-in-lua': 'lua', 'historia-de-lua': 'lua',
  'guia-javascript-mdn': 'javascript', 'aprendendo-web-mdn': 'web', 'sql-do-sqlite': 'sql',
};
