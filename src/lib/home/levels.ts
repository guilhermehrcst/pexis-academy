// Where an area is inside the page of a level, for the Home's "O que você quer aprender?". The pages of a level name their sections
// by area, but two: the university's by its disciplines, and technology's, which is one area by itself. A level that is not
// divided by area leads to its page. scripts/verify-dist.mjs follows each of these to the place it names.
import { routes } from '../routes.ts';
import type { AreaId, PathId } from '../taxonomy.ts';

const PLACE: Partial<Record<PathId, Partial<Record<AreaId, string>>>> = {
  'ensino-medio': { matematica: 'matematica', linguagens: 'linguagens', natureza: 'natureza', humanas: 'humanas', idiomas: 'idiomas', tecnologia: 'tecnologia' },
  vestibulares: { matematica: 'matematica', linguagens: 'linguagens', natureza: 'natureza', humanas: 'humanas', idiomas: 'idiomas' },
  'ensino-superior': { matematica: 'matematica', tecnologia: 'computacao' },
};
export const areaHref = (path: PathId, area: AreaId): string => { const place = PLACE[path]?.[area]; return `${routes.objective(path)}${place ? `#${place}` : ''}`; };
