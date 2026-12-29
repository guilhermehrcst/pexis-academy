// The course written here: its modules, in order. The rest of the catalogue belongs to its providers.
import type { TopicId } from '../study/types.ts';
export const MATH_MODULES: readonly { title: string; topics: readonly TopicId[] }[] = [
  { title: 'Números', topics: ['aritmetica', 'fracoes', 'razao-proporcao', 'porcentagem'] },
  { title: 'Álgebra', topics: ['equacoes', 'funcoes'] },
  { title: 'Espaço e forma', topics: ['geometria'] },
  { title: 'Dados e chance', topics: ['probabilidade', 'estatistica'] },
];
