// The environments of the header (headerDoors, below), and what each of the six paths holds by kind of content, derived at build time from
// the published catalogue and the editorial book layer, never typed. A view of the courses has a shareable URL (the path in the query, the
// view in the fragment, which the page answers in CSS with :target: no JavaScript, no page per combination).
// No asset imports: this module runs under Node's test runner.
import { BOOK_CLASSIFICATIONS, bookKindOf, type BookClassification } from './books.ts';
import { publishedResources, type LearningFormatId, type PublishedLearningResource } from './learning-resources.ts';
import { COURSE_FORMATS } from './libraries.ts';
import { routes } from './routes.ts';
import type { IconId } from './notes/icons.ts';
import { EXAM_ORDER, PATH_ORDER, PREPARING_PATHS, type AreaId, type PathId } from './taxonomy.ts';
import { ENVIRONMENTS } from './environments.ts';
import { LEVEL } from './learn/state.ts';
import texts from '../locales/pt-BR/common.json' with { type: 'json' };

/** The header's order, as the owner set it (it differs from PATH_ORDER on purpose). */
export const NAV_PATHS = ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia'] as const satisfies readonly PathId[];

export const CONTENT_TYPES = ['cursos', 'livros', 'provas'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** Provas: past exams (with their answer keys) and simulados. An exercise list is practice, never a prova. */
export const EXAM_FORMATS = ['past-exam', 'simulator'] as const satisfies readonly LearningFormatId[];

/** The kind of content a published resource is, or null when it is none of the three (practice, or a
 *  reference not classified as a reading material). */
export const contentTypeOf = (
  resource: Pick<PublishedLearningResource, 'id' | 'format'>,
  books: readonly BookClassification[] = BOOK_CLASSIFICATIONS,
): ContentType | null => {
  if ((COURSE_FORMATS as readonly LearningFormatId[]).includes(resource.format)) return 'cursos';
  if ((EXAM_FORMATS as readonly LearningFormatId[]).includes(resource.format)) return 'provas';
  if (bookKindOf(resource.id, books) !== null) return 'livros';
  return null;
};

/** The id of a filtered view of the courses: the fragment of its URL. */
export const viewId = (path: PathId): string => `cursos-${path}`;

/** The shareable URL of a filtered view of the courses. The query names it for people; the fragment selects it without a script. */
export const viewHref = (path: PathId): string => `${routes.courses}?nivel=${LEVEL[path]}#${viewId(path)}`;

/** How many published resources of this kind serve this path. A path in preparation lists none. */
export const countOf = (
  type: ContentType,
  path: PathId,
  resources: readonly PublishedLearningResource[] = publishedResources,
  books: readonly BookClassification[] = BOOK_CLASSIFICATIONS,
): number =>
  PREPARING_PATHS.includes(path) ? 0 : resources.filter((r) => r.paths.includes(path) && contentTypeOf(r, books) === type).length;

/** The filtered views /cursos/ answers without a script: every path, empty ones included, so a shared URL always lands on a view that says
 *  what it holds. */
export const courseViews = (): { id: string; path: PathId; count: number }[] => NAV_PATHS.map((path) => ({ id: viewId(path), path, count: countOf('cursos', path) }));

/** An environment of the header: a link, a word on what is there, and the pages that belong to it. */
export interface Door { id: 'courses' | 'library' | 'museum' | 'code'; href: string; icon: IconId; label: string; note: string }
export const headerDoors = (): Door[] => ENVIRONMENTS.flatMap(({ id, href, icon, name }) => (id === 'notes' || id === 'home' ? [] : [{ id, href, icon, label: name ?? texts[`header.${id as 'courses' | 'library' | 'museum'}`], note: texts[`header.${id}Note`] }]));
/** The environment a page is found in, if one. The pages of a level, of an exam and of a subject are the guides of Cursos. */
export const doorOf = (pathname: string): Door['id'] | null => {
  if (pathname.startsWith(routes.courses) || pathname.startsWith(routes.subjectIndex) || [...PATH_ORDER, ...EXAM_ORDER].some((id) => routes.objective(id) === pathname)) return 'courses';
  return headerDoors().find((d) => pathname.startsWith(d.href))?.id ?? null;
};
export const AREA_ICON: Readonly<Record<AreaId, IconId>> = { matematica: 'sigma', natureza: 'leaf', linguagens: 'text', humanas: 'column', idiomas: 'comment', tecnologia: 'code' };
