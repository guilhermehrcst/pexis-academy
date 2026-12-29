// A practice exam of the Academy's own questions. It is not an official exam and gives no TRI score:
// only how many were right, and in which topics.
import { isCorrect } from './grading.ts';
import type { ActiveExam, Attempt, ExamResult, Question, TopicId } from './types.ts';

/** mulberry32: a small seeded generator, so an exam can be rebuilt and tested. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** `count` questions, never repeated, spread over the chosen topics in turns. Fewer when the bank is smaller. */
export function pickQuestions(bank: readonly Question[], topics: readonly TopicId[], count: number, seed: number): Question[] {
  const random = seeded(seed);
  const piles = shuffle(topics, random).map((t) => shuffle(bank.filter((q) => q.topic === t), random));
  const picked: Question[] = [];
  while (picked.length < count && piles.some((p) => p.length)) {
    for (const pile of piles) {
      const next = picked.length < count ? pile.pop() : undefined;
      if (next) picked.push(next);
    }
  }
  return picked;
}

export function startExam(questions: readonly Question[], minutes: number | null, now: number): ActiveExam {
  return {
    id: `s${now}`,
    startedAt: now,
    deadline: minutes ? now + minutes * 60_000 : null,
    current: 0,
    items: questions.map((q) => ({ q: q.id, answer: null, marked: false })),
  };
}

export const isExpired = (exam: ActiveExam, now: number): boolean => exam.deadline !== null && now >= exam.deadline;

/** Grades the exam. Blank counts as not right in the score; only answered questions become attempts, so a
 *  blank does not enter the review history. */
export function finishExam(exam: ActiveExam, bank: readonly Question[], now: number): { result: ExamResult; attempts: Attempt[] } {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const timedOut = isExpired(exam, now);
  const finishedAt = timedOut ? exam.deadline! : now;
  const items = exam.items.flatMap((item) => {
    const question = byId.get(item.q);
    return question ? [{ q: item.q, answer: item.answer, correct: isCorrect(question, item.answer) }] : [];
  });
  return {
    result: { id: exam.id, startedAt: exam.startedAt, finishedAt, timedOut, items },
    attempts: items.filter((i) => i.answer !== null).map((i) => ({ q: i.q, at: finishedAt, correct: i.correct, source: 'exam' as const })),
  };
}

export function scoreByTopic(result: ExamResult, bank: readonly Question[]): { topic: TopicId; correct: number; total: number }[] {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const out = new Map<TopicId, { topic: TopicId; correct: number; total: number }>();
  for (const item of result.items) {
    const topic = byId.get(item.q)?.topic;
    if (!topic) continue;
    const row = out.get(topic) ?? { topic, correct: 0, total: 0 };
    row.total += 1;
    row.correct += item.correct ? 1 : 0;
    out.set(topic, row);
  }
  return [...out.values()];
}
