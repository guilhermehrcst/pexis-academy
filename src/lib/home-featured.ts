// The Home's courses (Home V1, V2): a short editorial list of ids, never a second catalogue. Each id must
// name a published course of the library (src/lib/libraries.ts); the records, their titles, providers and
// facts come from the catalogue itself. An unknown, unpublished or non-course id fails the build: the Home
// never shows what the library does not hold, and never the same course twice.
// V2.2 adds the order of the six path cards, the one thing here that is not about courses.
// No asset imports: this module runs under Node's test runner.
import { publishedResources, type PublishedLearningResource } from './learning-resources.ts';
import { libraryOf } from './libraries.ts';
import type { PathId } from './taxonomy.ts';

/** The order of the six path cards on the Home ("Aprenda do seu jeito."): the order of the header's line
 *  (Fundamental, Médio, Pré-Militar, Vestibular, Superior, Tecnologia), so the page and the navigation read
 *  alike. It is the Home's own list, typed and kept here on purpose: PATH_ORDER (src/lib/taxonomy.ts) orders
 *  other pages (the course filters, the footer, the sitemap) and stays as it is. A test holds the two orders
 *  that must agree (this one and the header's NAV_PATHS) and that every path appears once. */
export const HOME_PATH_ORDER = ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia'] as const satisfies readonly PathId[];

/** "Explore novas possibilidades": a small sample across paths, chosen by the editors. */
export const FEATURED_COURSE_IDS = ['cs50p', 'kultivi-writing-enem', 'mit-1801sc', 'cs50ai'] as const;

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
