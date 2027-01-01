// The catalogue as /cursos/ filters it: what each course, video, trail and material says of itself, and the institutions there are.
// Derived while building from the records the rest of the site uses; nothing is written here twice.
import { areaOf, publishedResources, type PublishedLearningResource, type TechnologyTopicId } from '../learning-resources.ts';
import { libraryGroups } from '../libraries.ts';
import { inPortuguese, normalize } from '../search-normalize.ts';
import { AREAS, OBJECTIVES, SUBJECTS, type SubjectId } from '../taxonomy.ts';
import { publishedTracks, type TechTrack } from '../tech-tracks.ts';
import { examsOf, pathsOf, TEAM, type Pick } from '../video/team.ts';
import { SUBJECT_THEMES, slugOf, type Facets, type ThemeId } from './state.ts';

/** The topics of technology that are to write programs, and those that are about artificial intelligence. */
const PROGRAMMING: ReadonlySet<TechnologyTopicId> = new Set<TechnologyTopicId>(['python', 'web', 'webdev', 'cs', 'algorithms']);
const INTELLIGENCE: ReadonlySet<TechnologyTopicId> = new Set<TechnologyTopicId>(['ai', 'genai']);
export function themesOf(subject: SubjectId | null, topic?: TechnologyTopicId): ThemeId[] {
  const area = areaOf({ subject });
  const own = SUBJECT_THEMES.find((s) => s === subject);
  return [...(area ? [area] : []), ...(own ? [own] : []), ...(topic && PROGRAMMING.has(topic) ? ['programacao' as const] : []), ...(topic && INTELLIGENCE.has(topic) ? ['ia' as const] : [])];
}
/** A partnership is found under each of its names. */
const sourcesOf = (name: string): string[] => name.split(' + ').map(slugOf);
const wordsOf = (...parts: (string | null | undefined)[]): string => normalize(parts.filter(Boolean).join(' ')).replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
const LANGUAGE = { pt: 'portugues', en: 'ingles', es: 'espanhol' } as const;
const about = (subject: SubjectId | null): (string | null)[] => (subject ? [SUBJECTS[subject].label, AREAS[SUBJECTS[subject].area].label] : []);

export const facetsOf = (r: PublishedLearningResource): Facets => ({
  kind: r.format === 'track' ? 'trilhas' : (['course', 'playlist', 'lessons', 'lesson'] as string[]).includes(r.format) ? 'cursos' : 'materiais',
  paths: r.paths, exams: r.exams ?? [], themes: themesOf(r.subject, r.technology?.topic), sources: sourcesOf(r.provider), languages: [r.language],
  words: wordsOf(r.title, inPortuguese(r.title), r.provider, ...about(r.subject), ...r.paths.map((p) => OBJECTIVES[p].label), ...(r.exams ?? []).map((e) => OBJECTIVES[e].label), LANGUAGE[r.language]),
});
export const facetsOfPick = (p: Pick): Facets => ({
  kind: p.kind === 'playlist' ? 'playlists' : 'videoaulas', paths: pathsOf(p), exams: examsOf(p), themes: themesOf(p.subject, p.topic), sources: sourcesOf(p.author), languages: [p.language],
  words: wordsOf(p.title, inPortuguese(p.title), p.channel, p.author, ...about(p.subject), 'videoaulas playlist youtube', LANGUAGE[p.language]),
});
/** A trail holds what its courses hold. */
export function facetsOfTrack(t: TechTrack): Facets {
  const inside = resourcesOf(t).map(facetsOf);
  return { kind: 'trilhas', paths: ['tecnologia'], exams: [], themes: [...new Set(inside.flatMap((f) => f.themes))], sources: [...new Set(inside.flatMap((f) => f.sources))], languages: [...new Set(inside.flatMap((f) => f.languages))], words: wordsOf(t.label, t.why, 'trilha', ...inside.map((f) => f.words)) };
}
export const resourcesOf = (t: TechTrack): PublishedLearningResource[] => t.resourceIds.flatMap((id) => publishedResources.find((r) => r.id === id) ?? []);
export const trails = (): readonly TechTrack[] => publishedTracks();
export const materials = (): PublishedLearningResource[] => libraryGroups('materiais').flatMap((g) => g.resources);

/** The attributes a card carries. */
export const attributesOf = (f: Facets): Record<string, string> => ({ 'data-kind': f.kind, 'data-paths': f.paths.join(' '), 'data-exams': f.exams.join(' '), 'data-themes': f.themes.join(' '), 'data-sources': f.sources.join(' '), 'data-languages': f.languages.join(' '), 'data-words': f.words });

/** Who offers what is in the catalogue: every institution with something published, in the order of the catalogue. A partnership is
 *  not one more institution. */
export interface Source { id: string; name: string; count: number }
export function sources(): Source[] {
  const all = [...libraryGroups('cursos'), ...libraryGroups('materiais')].flatMap((g) => g.resources);
  const names = [...new Set(all.map((r) => r.provider))].filter((n) => !n.includes(' + '));
  return names.map((name) => ({ id: slugOf(name), name, count: all.filter((r) => sourcesOf(r.provider).includes(slugOf(name))).length }));
}

/** The videos with the subjects taking turns, so that the first few are not all of one: each keeps the team's order inside its area. */
export function turns(picks: readonly Pick[] = TEAM): Pick[] {
  const rows = new Map<string, Pick[]>();
  for (const p of picks) { const area = areaOf(p) ?? 'geral'; rows.set(area, [...(rows.get(area) ?? []), p]); }
  const out: Pick[] = [];
  for (let i = 0; out.length < picks.length; i++) for (const row of rows.values()) if (row[i]) out.push(row[i]!);
  return out;
}
