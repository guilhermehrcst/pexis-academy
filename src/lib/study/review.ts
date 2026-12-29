// Spaced review by fixed, published rules. No model: the same history always gives the same list.
//   1. A question enters review once it was answered.
//   2. After a wrong answer it returns in 1 day. Each correct answer in a row moves it on: 3, 7, 14, 30 days.
//   3. Due questions are ordered by how often they were missed, then by how late they are.
// Only one step per calendar day counts, so answering a question five times in a row does not push it away.
import { dayNumber } from './calendar.ts';
import type { Attempt, Question, TopicId } from './types.ts';

export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;

export interface QuestionState {
  q: string;
  attempts: number;
  wrong: number;
  lastAt: number;
  lastCorrect: boolean;
  /** Day number on which it is due. */
  due: number;
}

export function questionStates(attempts: readonly Attempt[]): Map<string, QuestionState> {
  const states = new Map<string, QuestionState & { streak: number; streakDay: number }>();
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) {
    const day = dayNumber(a.at);
    const s = states.get(a.q) ?? { q: a.q, attempts: 0, wrong: 0, lastAt: 0, lastCorrect: false, due: 0, streak: 0, streakDay: -1 };
    s.attempts += 1;
    s.lastAt = a.at;
    s.lastCorrect = a.correct;
    if (!a.correct) { s.wrong += 1; s.streak = 0; s.streakDay = -1; }
    else if (s.streakDay !== day) { s.streak += 1; s.streakDay = day; }
    // streak 0 (just missed) -> 1 day; 1 correct day -> 3; 2 -> 7; 3 -> 14; 4 or more -> 30.
    s.due = day + REVIEW_INTERVALS[Math.min(s.streak, REVIEW_INTERVALS.length - 1)]!;
    states.set(a.q, s);
  }
  return states;
}

export function dueQuestions(attempts: readonly Attempt[], now: number): QuestionState[] {
  const today = dayNumber(now);
  return [...questionStates(attempts).values()]
    .filter((s) => s.due <= today)
    .sort((a, b) => b.wrong - a.wrong || a.due - b.due || a.q.localeCompare(b.q));
}

/** Questions whose latest answer is wrong: they can be redone at any time, due or not. */
export const incorrectQuestions = (attempts: readonly Attempt[]): QuestionState[] =>
  [...questionStates(attempts).values()].filter((s) => !s.lastCorrect).sort((a, b) => b.wrong - a.wrong || b.lastAt - a.lastAt);

export interface TopicState {
  topic: TopicId;
  answered: number;
  /** Share of answered questions whose latest answer is right. */
  accuracy: number;
  daysSince: number;
  due: number;
}

export function topicStates(attempts: readonly Attempt[], questions: readonly Question[], now: number): TopicState[] {
  const topicOf = new Map(questions.map((q) => [q.id, q.topic]));
  const byTopic = new Map<TopicId, QuestionState[]>();
  for (const s of questionStates(attempts).values()) {
    const topic = topicOf.get(s.q);
    if (topic) byTopic.set(topic, [...(byTopic.get(topic) ?? []), s]);
  }
  const today = dayNumber(now);
  return [...byTopic].map(([topic, list]) => ({
    topic,
    answered: list.length,
    accuracy: list.filter((s) => s.lastCorrect).length / list.length,
    daysSince: today - Math.max(...list.map((s) => dayNumber(s.lastAt))),
    due: list.filter((s) => s.due <= today).length,
  }));
}

/** A topic needs attention under 70% of latest answers right. */
export const LOW_ACCURACY = 0.7;
