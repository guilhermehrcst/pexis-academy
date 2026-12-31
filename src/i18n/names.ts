// What no language translates: institutions, and the titles of courses and lessons, which are what their authors called them.
import { LESSONS } from '../content/study/index.ts';
import { publishedResources } from '../lib/learning-resources.ts';
import { TEAM } from '../lib/video/team.ts';
export const NAMES: ReadonlySet<string> = new Set([
  ...publishedResources.flatMap((r) => [r.title, r.provider]),
  ...LESSONS.map((l) => l.title),
  ...TEAM.flatMap((p) => [p.title, p.channel, p.author]),
  'Paulex Edu', 'Notes', 'Notes+', 'PCode', 'GitHub', 'Python', 'Funções', 'Ctrl K', 'ENEM', 'UERJ', 'INEP', 'YouTube',
]);
