// Every internal URL, derived from the taxonomy (spec §6.2). Pages never write an internal path by
// hand: they ask here. URLs stay short and human; the technical grouping stays in the code.
import { COURSE_PRESENTATIONS } from './course-presentations.ts';
import { TOPIC_IDS, type TopicId } from './study/types.ts';
import { ACADEMIC_SUBJECTS, EXAM_ORDER, PATH_ORDER, PREPARING_PATHS, SUBJECTS, type ObjectiveId, type SubjectId } from './taxonomy.ts';

const objective = (id: ObjectiveId): string => `/${id}/`;

/** Technology is both an objective and a subject, with one page: /tecnologia/. */
const subject = (id: SubjectId): string => (id === 'tecnologia' ? objective('tecnologia') : `/materias/${SUBJECTS[id].slug}/`);

const topic = (subjectId: SubjectId, topicId: string): string => {
  const found = SUBJECTS[subjectId].topics.find((t) => t.id === topicId);
  // `published` is the literal `false` in V0.1; the check stays so the rule survives the type widening.
  if (!found || !(found.published as boolean)) throw new Error(`routes: topic ${subjectId}/${topicId} has no page`);
  return `${subject(subjectId)}${topicId}/`;
};

export const routes = {
  home: '/',
  objective,
  subjectIndex: '/materias/',
  subject,
  topic,
  search: '/buscar/',
  about: '/sobre/',
  help: '/ajuda/',
  /** Every published course, by what it is. */
  courses: '/cursos/',
  /** A video or a playlist beside the notes. Which one comes after the # (src/lib/video/address.ts). */
  watch: '/cursos/assistir/',
  /** The library: works of other people, at their sources (src/lib/library/works.ts). A work is open at ?obra=. */
  library: '/biblioteca/',
  /** The museum: exhibitions, each open at ?exposicao=. */
  museum: '/museu/',
  /** PCode: write and run programs in this browser. An environment of its own, in its own shell (src/pages/code/index.astro). */
  code: '/code/',
  /** Notes+: the student's workspace. Its own shell (src/layouts/Notes.astro). */
  notes: '/notes/',
  notesStart: '/notes/comecar/',
  notesCourses: '/notes/cursos/',
  /** The one course written here so far. */
  notesMath: '/notes/cursos/matematica/',
  lesson: (id: TopicId): string => `/notes/aulas/${id}/`,
  challenges: '/notes/desafios/',
  pages: '/notes/anotacoes/',
  plan: '/notes/planejamento/',
  notesLibrary: '/notes/biblioteca/',
  lab: '/notes/laboratorio/',
  review: '/notes/revisao/',
  flashcards: '/notes/flashcards/',
  focus: '/notes/foco/',
  mockExam: '/notes/simulado/',
  progress: '/notes/progresso/',
  data: '/notes/dados/',
  system: '/notes/sistema/',
  /** A course's own page: only for a course with a presentation (src/lib/course-presentations.ts). */
  course: (id: string): string => {
    if (!COURSE_PRESENTATIONS.some((p) => p.id === id)) throw new Error(`routes: course ${id} has no page`);
    return `/cursos/${id}/`;
  },
} as const;

/** The indexable pages, in a stable order: each ready path, with Vestibular's exams right after it. */
export const canonicalPaths = (): string[] => [
  routes.home,
  ...PATH_ORDER.filter((id) => !PREPARING_PATHS.includes(id)).flatMap((id) =>
    id === 'vestibulares' ? [objective(id), ...EXAM_ORDER.map(objective)] : [objective(id)]),
  routes.subjectIndex,
  ...ACADEMIC_SUBJECTS.map(subject),
  routes.courses,
  ...COURSE_PRESENTATIONS.map((p) => `/cursos/${p.id}/`),
  routes.watch,
  routes.library,
  routes.museum,
  routes.code,
  routes.notes,
  routes.notesStart,
  routes.notesCourses,
  routes.notesMath,
  ...TOPIC_IDS.map(routes.lesson),
  routes.challenges,
  routes.pages,
  routes.plan,
  routes.notesLibrary,
  routes.lab,
  routes.review,
  routes.flashcards,
  routes.focus,
  routes.mockExam,
  routes.progress,
  routes.data,
  routes.system,
  routes.search,
  routes.about,
  routes.help,
];

/** Pages of paths in preparation: built and linked, but noindex and out of the sitemap. */
export const preparingPaths = (): string[] => PREPARING_PATHS.map(objective);

/** Routes of the former personal site that keep a destination (spec §8.4). The résumé has none: it is gone. */
export const LEGACY_REDIRECTS: Readonly<Record<string, string>> = {
  '/pt/': routes.home,
  '/courses/': routes.subjectIndex,
  '/pt/cursos/': routes.subjectIndex,
  '/courses/enem/': objective('enem'),
  '/pt/cursos/enem/': objective('enem'),
  '/courses/uerj/': objective('uerj'),
  '/pt/cursos/uerj/': objective('uerj'),
  // Where PCode was while it was being made, inside Notes+. What was kept there is in this browser under the same name.
  '/notes/code/': '/code/',
};
/** Pages that moved and take the rest of their address along: src/pages/<old>/ leads to the new one. */
export const MOVED = { '/materiais/': '/biblioteca/' } as const;
