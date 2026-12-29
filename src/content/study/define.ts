// How a topic is written: the lesson and its questions, as data. No logic about answers lives here.
import type { Lesson, Question, TopicId } from '../../lib/study/types.ts';

export interface TopicContent { lesson: Lesson; questions: readonly Question[] }

type Level = 1 | 2 | 3;

/** Question builders. The position in the file is part of the id, and ids are stored in students' history:
 *  append new questions at the end, never reorder. */
export function bank(topic: TopicId) {
  let n = 0;
  const base = (difficulty: Level, prompt: string, explanation: string) => ({ id: `${topic}-${++n}`, topic, difficulty, prompt, explanation });
  return {
    choice: (difficulty: Level, prompt: string, options: readonly string[], answer: number, explanation: string): Question =>
      ({ ...base(difficulty, prompt, explanation), kind: 'choice', options, answer }),
    boolean: (difficulty: Level, prompt: string, answer: boolean, explanation: string): Question =>
      ({ ...base(difficulty, prompt, explanation), kind: 'boolean', answer }),
    number: (difficulty: Level, prompt: string, answer: number, explanation: string, extra: { unit?: string; tolerance?: number } = {}): Question =>
      ({ ...base(difficulty, prompt, explanation), kind: 'number', answer, ...extra }),
  };
}
