// Every indicator on screen is derived here from what this browser recorded. Nothing is estimated.
import { weekStart } from './calendar.ts';
import { questionStates } from './review.ts';
import type { Question, StudyData, TopicId } from './types.ts';

export interface TopicProgress { topic: TopicId; lessonDone: boolean; answered: number; correct: number; total: number; minutes: number }

export function topicProgress(data: StudyData, bank: readonly Question[], topics: readonly TopicId[]): TopicProgress[] {
  const states = questionStates(data.attempts);
  return topics.map((topic) => {
    const questions = bank.filter((q) => q.topic === topic);
    const seen = questions.flatMap((q) => states.get(q.id) ?? []);
    return {
      topic,
      lessonDone: Boolean(data.lessons[topic]?.completedAt),
      answered: seen.length,
      correct: seen.filter((s) => s.lastCorrect).length,
      total: questions.length,
      minutes: Math.round(data.sessions.filter((s) => s.topic === topic).reduce((n, s) => n + s.ms, 0) / 60_000),
    };
  });
}

export function weekSummary(data: StudyData, now: number): { studied: number; goal: number; done: number; planned: number } {
  const start = weekStart(now);
  const tasks = data.plan?.weekStart === start ? data.plan.tasks : [];
  return {
    studied: Math.floor(data.sessions.filter((s) => weekStart(s.startedAt) === start).reduce((n, s) => n + s.ms, 0) / 60_000),
    goal: data.profile?.minutes.reduce((n, m) => n + m, 0) ?? 0,
    done: tasks.filter((t) => t.doneAt !== null).length,
    planned: tasks.length,
  };
}

/** The lesson to continue: the most recently opened one not completed; else the first of the course not completed. */
export function continueLesson(data: StudyData, topics: readonly TopicId[]): TopicId | null {
  const open = topics
    .filter((t) => data.lessons[t] && !data.lessons[t]!.completedAt)
    .sort((a, b) => data.lessons[b]!.openedAt - data.lessons[a]!.openedAt);
  return open[0] ?? topics.find((t) => !data.lessons[t]?.completedAt) ?? null;
}

export interface HistoryEntry { at: number; kind: 'lesson' | 'session' | 'exam' | 'practice'; topic: TopicId | null; minutes?: number; correct?: number; total?: number }

/** Newest first. Practice answers are grouped by day and topic. */
export function history(data: StudyData, bank: readonly Question[]): HistoryEntry[] {
  const topicOf = new Map(bank.map((q) => [q.id, q.topic]));
  const practice = new Map<string, HistoryEntry>();
  for (const a of data.attempts) {
    const topic = topicOf.get(a.q);
    if (!topic || a.source === 'exam') continue;
    const key = `${new Date(a.at).toDateString()}|${topic}`;
    const row = practice.get(key) ?? { at: a.at, kind: 'practice' as const, topic, correct: 0, total: 0 };
    row.at = Math.max(row.at, a.at);
    row.total! += 1;
    row.correct! += a.correct ? 1 : 0;
    practice.set(key, row);
  }
  return [
    ...practice.values(),
    ...Object.entries(data.lessons).flatMap(([topic, s]) => (s.completedAt ? [{ at: s.completedAt, kind: 'lesson' as const, topic: topic as TopicId }] : [])),
    ...data.sessions.map((s) => ({ at: s.endedAt, kind: 'session' as const, topic: s.topic, minutes: Math.round(s.ms / 60_000) })),
    ...data.exams.map((e) => ({ at: e.finishedAt, kind: 'exam' as const, topic: null, correct: e.items.filter((i) => i.correct).length, total: e.items.length })),
  ].sort((a, b) => b.at - a.at);
}
