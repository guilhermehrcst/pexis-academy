// The closed vocabulary of studying in Notes+: what content looks like and what a browser may hold.
// Pure types and constants; no DOM, no storage, no content.

export const TOPIC_IDS = [
  'aritmetica', 'fracoes', 'razao-proporcao', 'porcentagem', 'equacoes', 'funcoes', 'geometria', 'probabilidade', 'estatistica',
] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export const OBJECTIVE_IDS = ['enem', 'uerj', 'ensino-fundamental', 'ensino-medio', 'pre-militar', 'ensino-superior', 'tecnologia'] as const;
export type StudyObjectiveId = (typeof OBJECTIVE_IDS)[number];

export const LEVELS = ['iniciante', 'intermediario', 'avancado'] as const;
export type Level = (typeof LEVELS)[number];

export const TASK_KINDS = ['lesson', 'practice', 'review'] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const ATTEMPT_SOURCES = ['practice', 'exam', 'review'] as const;
export type AttemptSource = (typeof ATTEMPT_SOURCES)[number];

/** A given answer: the option index, true/false, or the number typed. */
export type Answer = number | boolean;

interface QuestionBase { id: string; topic: TopicId; difficulty: 1 | 2 | 3; prompt: string; explanation: string }
export type Question = QuestionBase & (
  | { kind: 'choice'; options: readonly string[]; answer: number }
  | { kind: 'boolean'; answer: boolean }
  | { kind: 'number'; answer: number; tolerance?: number; unit?: string }
);

export type Block = { p: string } | { formula: string } | { list: readonly string[] };

export interface Lesson {
  id: TopicId;
  title: string;
  summary: string;
  objectives: readonly string[];
  prerequisites: readonly TopicId[];
  sections: readonly { title: string; blocks: readonly Block[] }[];
  examples: readonly { statement: string; steps: readonly string[]; result: string }[];
  recap: readonly string[];
  /** Ids of published catalogue resources; never a URL of its own. */
  materials: readonly string[];
}

export interface Profile {
  objective: StudyObjectiveId;
  level: Level;
  /** Minutes available on each day, Monday first. */
  minutes: number[];
  topics: TopicId[];
  createdAt: number;
}

export type TaskReason = 'review-due' | 'low-accuracy' | 'next-lesson' | 'consolidate' | 'keep-fresh' | 'manual';

export interface PlanTask {
  id: string;
  /** 0 = Monday. */
  day: number;
  topic: TopicId;
  kind: TaskKind;
  minutes: number;
  reason: TaskReason;
  doneAt: number | null;
}

export interface Plan { weekStart: string; tasks: PlanTask[] }

export interface Attempt { q: string; at: number; correct: boolean; source: AttemptSource }
export interface Session { id: string; startedAt: number; endedAt: number; ms: number; topic: TopicId | null }
export interface LessonState { openedAt: number; completedAt: number | null }

export interface ExamItem { q: string; answer: Answer | null; marked: boolean }
export interface ActiveExam { id: string; startedAt: number; deadline: number | null; current: number; items: ExamItem[] }
export interface ExamResult { id: string; startedAt: number; finishedAt: number; timedOut: boolean; items: { q: string; answer: Answer | null; correct: boolean }[] }

export interface FocusState {
  startedAt: number;
  /** Time already counted before the current run. */
  countedMs: number;
  runningSince: number | null;
  /** The last moment the page was seen open: the guard against counting a closed tab. */
  lastSeenAt: number;
  targetMs: number;
  topic: TopicId | null;
}

export interface StudyData {
  version: 1;
  profile: Profile | null;
  plan: Plan | null;
  lessons: Partial<Record<TopicId, LessonState>>;
  attempts: Attempt[];
  sessions: Session[];
  exams: ExamResult[];
  activeExam: ActiveExam | null;
  focus: FocusState | null;
  favorites: { lessons: TopicId[]; resources: string[] };
}

export const emptyData = (): StudyData => ({
  version: 1, profile: null, plan: null, lessons: {}, attempts: [], sessions: [], exams: [],
  activeExam: null, focus: null, favorites: { lessons: [], resources: [] },
});
