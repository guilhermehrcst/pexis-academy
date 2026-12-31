// The Home's courses (Home V1, V2): a short editorial list of ids, never a second catalogue. Each id must
// name a published course of the library (src/lib/libraries.ts); the records, their titles, providers and
// facts come from the catalogue itself. An unknown, unpublished or non-course id fails the build: the Home
// never shows what the library does not hold, and never the same course twice.
// V2.2 adds the order of the six path cards, the one thing here that is not about courses.
// No asset imports: this module runs under Node's test runner.
import { publishedResources, type PublishedLearningResource } from './learning-resources.ts';
import { libraryOf } from './libraries.ts';
import type { PathId } from './taxonomy.ts';
import { pickOf, type Pick } from './video/team.ts';
import { WORKS, type Work } from './library/works.ts';
import { EXHIBITIONS, type Exhibition } from './museum/exhibitions.ts';
import type { ExhibitionId } from './museum/state.ts';

/** The order of the six path cards on the Home ("Aprenda do seu jeito."): the order of the header's line
 *  (Fundamental, Médio, Pré-Militar, Vestibular, Superior, Tecnologia), so the page and the navigation read
 *  alike. It is the Home's own list, typed and kept here on purpose: PATH_ORDER (src/lib/taxonomy.ts) orders
 *  other pages (the course filters, the footer, the sitemap) and stays as it is. A test holds the two orders
 *  that must agree (this one and the header's NAV_PATHS) and that every path appears once. */
export const HOME_PATH_ORDER = ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia'] as const satisfies readonly PathId[];

/** "Explore novas possibilidades": a small sample across paths, chosen by the editors. */
export const FEATURED_COURSE_IDS = ['cs50p', 'kultivi-writing-enem', 'mit-1801sc', 'cs50ai'] as const;

/** Beside them, playlists of lessons the team chose (src/lib/video/team.ts), by id: two for each area that has more than one, in
 *  Portuguese first. An id that is not in that list fails the build, as with the courses. */
export const FEATURED_VIDEO_IDS = [
  'PLTPg64KdGgYhYpS5nXdFgdqEZDOS5lARB', // Matemática Básica, Professor Ferretto
  'PLzjR7HXQnrcf84SMs9pE7XycU--cRAls4', // Física Básica, Professor Boaro
  'PLHz_AreHm4dmSj0MHol_aoNYCSGFqvfXV', // Algoritmos e Lógica de Programação, Curso em Vídeo
  'PLVyIxkvuIqxp1vpXrdsOzpL25V5srrynk', // Classe de Palavras, Professor Noslen
  'PL8dPuuaLjXtNppY8ZHMPDH5TKK2UpU8Ng', // History of Science, CrashCourse
  'PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr', // Essence of calculus, 3Blue1Brown
  'PLHz_AreHm4dlKP6QQCekuIPky1CiwmdI6', // Python 3, Mundo 1, Curso em Vídeo
  'PL8dPuuaLjXtONguuhLdVmq0HTKS0jksS4', // Organic Chemistry, CrashCourse
] as const;
export const featuredVideos = (): Pick[] => {
  if (new Set<string>(FEATURED_VIDEO_IDS).size !== FEATURED_VIDEO_IDS.length) throw new Error('home-featured: a playlist is listed twice');
  return FEATURED_VIDEO_IDS.map((id) => { const p = pickOf(id); if (!p) throw new Error(`home-featured: ${id} is not a playlist the team chose`); return p; });
};

/** Six books of the library, one for each area of knowledge, and three rooms of the museum. */
export const FEATURED_WORK_IDS = ['calculus-made-easy', 'dom-casmurro', 'origem-das-especies', 'lei-aurea', 'my-airships', 'dicionario-candido-de-figueiredo'] as const;
export const FEATURED_ROOM_IDS = ['sistema-solar', 'dinossauros', 'aviacao-brasileira'] as const satisfies readonly ExhibitionId[];
export const featuredWorks = (): Work[] => FEATURED_WORK_IDS.map((id) => { const w = WORKS.find((x) => x.id === id); if (!w) throw new Error(`home-featured: ${id} is not in the library`); return w; });
export const featuredRooms = (): Exhibition[] => FEATURED_ROOM_IDS.map((id) => EXHIBITIONS.find((e) => e.id === id)!);

export const homeCourseProblems = (
  ids: readonly string[],
  published: readonly PublishedLearningResource[] = publishedResources,
): string[] => {
  const problems: string[] = [];
  if (new Set(ids).size !== ids.length) problems.push('a course is listed twice');
  for (const id of ids) {
    const r = published.find((resource) => resource.id === id);
    if (!r) { problems.push(`${id} is not a published resource`); continue; }
    if (libraryOf(r.format) !== 'cursos') problems.push(`${id} is a ${r.format}, not a course`);
  }
  return problems;
};

export const featuredCourses = (): PublishedLearningResource[] => {
  const problems = homeCourseProblems(FEATURED_COURSE_IDS);
  if (problems.length) throw new Error(`home-featured: ${problems.join('; ')}`);
  return FEATURED_COURSE_IDS.map((id) => publishedResources.find((r) => r.id === id)!);
};
