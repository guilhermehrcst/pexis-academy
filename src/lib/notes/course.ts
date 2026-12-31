// The course written here: its modules, in order. The rest of the catalogue belongs to its providers.
import type { TopicId } from '../study/types.ts';
import { msg } from '../../i18n/words/notes.ts';
export const MATH_MODULES: readonly { title: string; topics: readonly TopicId[] }[] = [
  { title: msg('course.numeros'), topics: ['aritmetica', 'fracoes', 'razao-proporcao', 'porcentagem'] },
  { title: msg('course.algebra'), topics: ['equacoes', 'funcoes'] },
  { title: msg('course.espacoEForma'), topics: ['geometria'] },
  { title: msg('course.dadosEChance'), topics: ['probabilidade', 'estatistica'] },
];
