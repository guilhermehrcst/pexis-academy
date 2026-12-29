// What comes back from the browser's storage is untrusted: every record is checked against a closed shape,
// and one that does not fit is dropped, never repaired by guessing.
import {
  ATTEMPT_SOURCES, emptyData, LEVELS, OBJECTIVE_IDS, TASK_KINDS, TOPIC_IDS,
  type ActiveExam, type Attempt, type ExamResult, type FocusState, type PlanTask, type Profile, type Session, type StudyData, type TopicId,
} from './types.ts';

export const LIMITS = { attempts: 5000, sessions: 2000, exams: 100, tasks: 200, examItems: 100 } as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const time = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 8.64e15;
const span = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const id = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,64}$/.test(v);
const bool = (v: unknown): v is boolean => typeof v === 'boolean';
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const topic = (v: unknown): v is TopicId => oneOf(TOPIC_IDS, v);
const answer = (v: unknown): boolean => v === null || bool(v) || (typeof v === 'number' && Number.isFinite(v));

const profile = (v: unknown): v is Profile => isObj(v) && oneOf(OBJECTIVE_IDS, v['objective']) && oneOf(LEVELS, v['level'])
  && Array.isArray(v['minutes']) && v['minutes'].length === 7 && v['minutes'].every((m) => int(m, 0, 600))
  && Array.isArray(v['topics']) && v['topics'].length > 0 && v['topics'].every(topic) && time(v['createdAt']);
const task = (v: unknown): v is PlanTask => isObj(v) && id(v['id']) && int(v['day'], 0, 6) && topic(v['topic'])
  && oneOf(TASK_KINDS, v['kind']) && int(v['minutes'], 1, 600)
  && oneOf(['review-due', 'low-accuracy', 'next-lesson', 'consolidate', 'keep-fresh', 'manual'] as const, v['reason'])
  && (v['doneAt'] === null || time(v['doneAt']));
const attempt = (v: unknown): v is Attempt => isObj(v) && id(v['q']) && time(v['at']) && bool(v['correct']) && oneOf(ATTEMPT_SOURCES, v['source']);
const session = (v: unknown): v is Session => isObj(v) && id(v['id']) && time(v['startedAt']) && time(v['endedAt'])
  && span(v['ms'], 24 * 3_600_000) && (v['topic'] === null || topic(v['topic']));
const examResult = (v: unknown): v is ExamResult => isObj(v) && id(v['id']) && time(v['startedAt']) && time(v['finishedAt']) && bool(v['timedOut'])
  && Array.isArray(v['items']) && v['items'].length <= LIMITS.examItems
  && v['items'].every((i) => isObj(i) && id(i['q']) && answer(i['answer']) && bool(i['correct']));
const activeExam = (v: unknown): v is ActiveExam => isObj(v) && id(v['id']) && time(v['startedAt']) && (v['deadline'] === null || time(v['deadline']))
  && Array.isArray(v['items']) && v['items'].length > 0 && v['items'].length <= LIMITS.examItems
  && v['items'].every((i) => isObj(i) && id(i['q']) && answer(i['answer']) && bool(i['marked']))
  && int(v['current'], 0, v['items'].length - 1);
const focus = (v: unknown): v is FocusState => isObj(v) && time(v['startedAt']) && span(v['countedMs'], 24 * 3_600_000)
  && (v['runningSince'] === null || time(v['runningSince'])) && time(v['lastSeenAt']) && span(v['targetMs'], 24 * 3_600_000)
  && (v['topic'] === null || topic(v['topic']));

/** Returns the data that fits, and how many records were left out. */
export function sanitize(raw: Obj): { data: StudyData; dropped: number } {
  const data = emptyData();
  let dropped = 0;
  const one = <T>(value: unknown, check: (v: unknown) => v is T): T | null => {
    if (value === null || value === undefined) return null;
    if (check(value)) return value;
    dropped++;
    return null;
  };
  const many = <T>(value: unknown, check: (v: unknown) => v is T, max: number): T[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) { dropped++; return []; }
    const kept = value.filter(check);
    dropped += value.length - kept.length;
    return kept.slice(-max);
  };

  data.profile = one(raw['profile'], profile);
  const plan = raw['plan'];
  if (isObj(plan) && typeof plan['weekStart'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan['weekStart'])) {
    data.plan = { weekStart: plan['weekStart'], tasks: many(plan['tasks'], task, LIMITS.tasks) };
  } else if (plan !== null && plan !== undefined) dropped++;
  if (isObj(raw['lessons'])) {
    for (const [key, value] of Object.entries(raw['lessons'])) {
      if (topic(key) && isObj(value) && time(value['openedAt']) && (value['completedAt'] === null || time(value['completedAt']))) {
        data.lessons[key] = { openedAt: value['openedAt'], completedAt: value['completedAt'] };
      } else dropped++;
    }
  } else if (raw['lessons'] !== undefined) dropped++;
  data.attempts = many(raw['attempts'], attempt, LIMITS.attempts);
  data.sessions = many(raw['sessions'], session, LIMITS.sessions);
  data.exams = many(raw['exams'], examResult, LIMITS.exams);
  data.activeExam = one(raw['activeExam'], activeExam);
  data.focus = one(raw['focus'], focus);
  if (isObj(raw['favorites'])) {
    data.favorites = {
      lessons: many(raw['favorites']['lessons'], topic, TOPIC_IDS.length),
      resources: many(raw['favorites']['resources'], id, 500),
    };
  } else if (raw['favorites'] !== undefined) dropped++;
  return { data, dropped };
}
