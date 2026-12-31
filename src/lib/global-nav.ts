// The header's four menus (headerMenus, below), and what each of the six paths holds by kind of content:
// Cursos, Livros and Provas. Derived at build time from the published catalogue and the editorial book
// layer, never typed: a kind with nothing published says "Em preparação" and links nowhere. The
// destinations are the two libraries, filtered by a shareable URL (the path in the query, the view in the
// fragment, which the page answers in CSS with :target: no JavaScript, no page per combination).
// No asset imports: this module runs under Node's test runner.
import { BOOK_CLASSIFICATIONS, bookKindOf, type BookClassification } from './books.ts';
import { publishedResources, type LearningFormatId, type PublishedLearningResource } from './learning-resources.ts';
import { COURSE_FORMATS, type LibraryId } from './libraries.ts';
import { routes } from './routes.ts';
import type { IconId } from './notes/icons.ts';
import { AREA_ORDER, AREAS, EXAM_ORDER, EXAM_PARENT, OBJECTIVES, PATH_ORDER, PREPARING_PATHS, SUBJECTS, subjectsOf, type AreaId, type PathId } from './taxonomy.ts';
import { publishedTracks, type TechTrackId } from './tech-tracks.ts';
import texts from '../locales/pt-BR/common.json' with { type: 'json' };

/** The header's order, as the owner set it (it differs from PATH_ORDER on purpose). */
export const NAV_PATHS = ['ensino-fundamental', 'ensino-medio', 'pre-militar', 'vestibulares', 'ensino-superior', 'tecnologia'] as const satisfies readonly PathId[];

/** The short names of the header line. The full names (OBJECTIVES) title the menus. */
export const NAV_LABELS: Readonly<Record<PathId, string>> = {
  'ensino-fundamental': 'Fundamental',
  'ensino-medio': 'Médio',
  'pre-militar': 'Pré-Militar',
  vestibulares: 'Vestibular',
  'ensino-superior': 'Superior',
  tecnologia: 'Tecnologia',
};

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

/** The library that holds each kind. */
export const LIBRARY_OF_TYPE: Readonly<Record<ContentType, LibraryId>> = { cursos: 'cursos', livros: 'materiais', provas: 'materiais' };

/** The id of a filtered view on its library page: the fragment of its URL. */
export const viewId = (type: ContentType, path: PathId): string => `${type}-${path}`;

/** The shareable URL of a filtered view. The query names it for people (and makes every view a distinct
 *  document, so following one always closes the menu it came from); the fragment selects it. */
export const viewHref = (type: ContentType, path: PathId): string =>
  type === 'cursos'
    ? `${routes.courses}?caminho=${path}#${viewId(type, path)}`
    : `${routes.materials}?caminho=${path}&tipo=${type}#${viewId(type, path)}`;

/** How many published resources of this kind serve this path. A path in preparation lists none. */
export const countOf = (
  type: ContentType,
  path: PathId,
  resources: readonly PublishedLearningResource[] = publishedResources,
  books: readonly BookClassification[] = BOOK_CLASSIFICATIONS,
): number =>
  PREPARING_PATHS.includes(path) ? 0 : resources.filter((r) => r.paths.includes(path) && contentTypeOf(r, books) === type).length;

export interface NavEntry {
  type: ContentType;
  count: number;
  /** Null: nothing published yet ("Em preparação"), and no link. */
  href: string | null;
}

export interface NavMenu {
  id: PathId;
  /** The short name, on the header line. */
  label: string;
  /** The full name, titling the menu. */
  name: string;
  preparing: boolean;
  /** The path's own page. */
  explore: string;
  entries: NavEntry[];
}

export const globalNav = (
  resources: readonly PublishedLearningResource[] = publishedResources,
  books: readonly BookClassification[] = BOOK_CLASSIFICATIONS,
): NavMenu[] =>
  NAV_PATHS.map((id) => ({
    id,
    label: NAV_LABELS[id],
    name: OBJECTIVES[id].label,
    preparing: PREPARING_PATHS.includes(id),
    explore: routes.objective(id),
    entries: CONTENT_TYPES.map((type) => {
      const count = countOf(type, id, resources, books);
      return { type, count, href: count > 0 ? viewHref(type, id) : null };
    }),
  }));

/** The filtered views a library page answers: every path for each kind it holds, empty ones included, so a
 *  shared URL always lands on a view that says what it holds. */
export const libraryViews = (
  library: LibraryId,
  resources: readonly PublishedLearningResource[] = publishedResources,
  books: readonly BookClassification[] = BOOK_CLASSIFICATIONS,
): { id: string; type: ContentType; path: PathId; count: number }[] =>
  CONTENT_TYPES.filter((type) => LIBRARY_OF_TYPE[type] === library).flatMap((type) =>
    NAV_PATHS.map((path) => ({ id: viewId(type, path), type, path, count: countOf(type, path, resources, books) })));

/** The path a page belongs to, for the header's current marker: a path's page, or an exam inside it. The
 *  libraries are marked by their view (in CSS); other pages belong to no path. */
export const navPathOf = (pathname: string): PathId | null => {
  const path = PATH_ORDER.find((id) => routes.objective(id) === pathname);
  if (path) return path;
  const exam = EXAM_ORDER.find((id) => routes.objective(id) === pathname);
  return exam ? EXAM_PARENT[exam] : null;
};

/** One place in a menu of the header, with the places inside it. */
export interface Place {
  id: string;
  label: string;
  icon: IconId;
  /** Null: nothing there yet. */
  href: string | null;
  note?: string;
  preparing?: boolean;
  inside?: { label: string; href: string }[];
}
export interface HeaderMenu { id: 'courses' | 'subjects' | 'tracks' | 'resources'; label: string; places: Place[]; all?: { label: string; href: string } }

const PATH_ICON: Readonly<Record<PathId, IconId>> = { 'ensino-fundamental': 'pencil', 'ensino-medio': 'courses', 'pre-militar': 'shield', vestibulares: 'exam', 'ensino-superior': 'cap', tecnologia: 'code' };
export const AREA_ICON: Readonly<Record<AreaId, IconId>> = { matematica: 'sigma', natureza: 'leaf', linguagens: 'text', humanas: 'column', idiomas: 'comment', tecnologia: 'code' };
const TRACK_ICON: Readonly<Partial<Record<TechTrackId, IconId>>> = { 'ciencia-da-computacao': 'graph', 'desenvolvimento-web': 'globe', python: 'file', 'inteligencia-artificial': 'hint', dados: 'data', 'seguranca-e-privacidade': 'shield' };
const KIND = { cursos: texts['header.kindCourses'], livros: texts['header.kindBooks'], provas: texts['header.kindExams'] } as const;

/** Every place the header leads to, once. A link is a page or a section that exists (verify-dist follows each). */
export const headerMenus = (): HeaderMenu[] => {
  const tech = routes.objective('tecnologia');
  return [
    {
      id: 'courses', label: texts['header.courses'], all: { label: texts['header.allCourses'], href: routes.courses },
      places: globalNav().map((path) => ({
        id: path.id, label: path.name, icon: PATH_ICON[path.id], href: path.explore, preparing: path.preparing,
        inside: path.entries.flatMap(({ type, href }) => (href ? [{ label: KIND[type], href }] : [])),
      })),
    },
    {
      id: 'subjects', label: texts['header.subjects'], all: { label: texts['header.allSubjects'], href: routes.subjectIndex },
      places: AREA_ORDER.map((id) => {
        const subjects = subjectsOf(id);
        return subjects.length === 1
          ? { id, label: AREAS[id].label, icon: AREA_ICON[id], href: routes.subject(subjects[0]!) }
          : { id, label: AREAS[id].label, icon: AREA_ICON[id], href: `${routes.subjectIndex}#area-${id}`, inside: subjects.map((s) => ({ label: SUBJECTS[s].label, href: routes.subject(s) })) };
      }),
    },
    {
      id: 'tracks', label: texts['header.tracks'],
      places: [
        { id: 'enem', label: texts['header.trackEnem'], icon: 'task', href: routes.objective('enem') },
        { id: 'vestibulares', label: texts['header.trackExams'], icon: 'exam', href: routes.objective('vestibulares') },
        { id: 'uerj', label: texts['header.trackUerj'], icon: 'column', href: routes.objective('uerj') },
        ...publishedTracks().map((track): Place => (track.id === 'comecar-a-programar'
          ? { id: track.id, label: texts['header.programming'], icon: 'code', href: `${tech}#${track.id}` }
          : { id: track.id, label: track.label, icon: TRACK_ICON[track.id] ?? 'code', href: `${tech}#${track.id}` })),
      ],
    },
    {
      id: 'resources', label: texts['header.resources'],
      places: [
        { id: 'library', label: texts['header.library'], note: texts['header.libraryNote'], icon: 'library', href: routes.materials },
        { id: 'lab', label: texts['header.lab'], note: texts['header.labNote'], icon: 'lab', href: routes.lab },
        { id: 'challenges', label: texts['header.challenges'], note: texts['header.challengesNote'], icon: 'challenge', href: routes.challenges },
        { id: 'exams', label: texts['header.exams'], note: texts['header.examsNote'], icon: 'exam', href: routes.mockExam },
        { id: 'help', label: texts['header.help'], note: texts['header.helpNote'], icon: 'info', href: routes.help },
      ],
    },
  ];
};
/** The menu a page is found under, if one. */
export const menuOf = (pathname: string): HeaderMenu['id'] | null => {
  if (navPathOf(pathname) === 'vestibulares' && pathname !== routes.objective('vestibulares')) return 'tracks';
  if (navPathOf(pathname) || pathname.startsWith(routes.courses)) return 'courses';
  if (pathname.startsWith(routes.subjectIndex)) return 'subjects';
  return pathname === routes.materials || pathname === routes.help ? 'resources' : null;
};
