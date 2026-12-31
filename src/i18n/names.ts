// What no language translates: institutions, and the titles of courses and lessons, which are what their authors called them.
import { LESSONS } from '../content/study/index.ts';
import { publishedResources } from '../lib/learning-resources.ts';
export const NAMES: ReadonlySet<string> = new Set([
  ...publishedResources.flatMap((r) => [r.title, r.provider]),
  ...LESSONS.map((l) => l.title),
  'Paulex Edu', 'Notes', 'Notes+', 'GitHub', 'Python', 'Funções', 'Ctrl K', 'ENEM', 'UERJ', 'INEP',
]);
