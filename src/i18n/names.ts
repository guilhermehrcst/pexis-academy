// What no language translates: institutions, and the titles of courses and lessons, which are what their authors called them.
import { LESSONS } from '../content/study/index.ts';
import { publishedResources } from '../lib/learning-resources.ts';
import { WORKS } from '../lib/library/works.ts';
import { OBJECTS, SOURCES } from '../lib/museum/exhibitions.ts';
import { TEAM } from '../lib/video/team.ts';
export const NAMES: ReadonlySet<string> = new Set([
  ...publishedResources.flatMap((r) => [r.title, r.provider]),
  ...LESSONS.map((l) => l.title),
  ...TEAM.flatMap((p) => [p.title, p.channel, p.author]),
  ...WORKS.flatMap((w) => [w.title, w.by]),
  ...OBJECTS.flatMap((o) => [o.title, o.author, o.institution, o.credit]),
  ...Object.values(SOURCES).map((s) => s.name),
  'Paulex Edu', 'Notes', 'Notes+', 'PCode', 'GitHub', 'C', 'Python', 'Lua', 'JavaScript', 'Funções', 'Ctrl K', 'ENEM', 'UERJ', 'INEP', 'YouTube',
]);
