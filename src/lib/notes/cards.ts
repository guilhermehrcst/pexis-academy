// Flashcards: a question and its answer, written by the student. They come back by the rule of the review (src/lib/study/review.ts): a
// miss returns in 1 day, and each day in which it is known moves it on to 3, 7, 14 and 30. No model and no guess: the same answers
// always give the same day.
import { dayNumber } from '../study/calendar.ts';
import { REVIEW_INTERVALS } from '../study/review.ts';
import { SUBJECTS, type SubjectId } from '../taxonomy.ts';
import { isId, newId } from './model.ts';

export const SIDE = 1000;
export interface Card {
  v: 1; id: string; front: string; back: string; subject: SubjectId | null; createdAt: number; updatedAt: number;
  /** Times it was answered, and times it was missed. */
  seen: number; missed: number; answeredAt: number;
  /** Days in a row in which it was known, and the last of them, as a day number. -1: none. */
  streak: number; streakDay: number;
  /** The day it returns. A card never answered is due at once. */
  due: number;
}
export const keyOfCard = (id: string): string => `card:${id}`;
export const isCardKey = (key: string): boolean => key.startsWith('card:');

const isSide = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= SIDE;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
export function isCard(v: unknown): v is Card {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return c['v'] === 1 && isId(c['id']) && isSide(c['front']) && isSide(c['back']) && (c['subject'] === null || Object.hasOwn(SUBJECTS, String(c['subject'])))
    && ['createdAt', 'updatedAt', 'seen', 'missed', 'answeredAt', 'streak', 'due'].every((k) => isCount(c[k])) && (c['missed'] as number) <= (c['seen'] as number)
    && (c['streakDay'] === -1 || isCount(c['streakDay']));
}

export const newCard = (front: string, back: string, subject: SubjectId | null, now: number): Card =>
  ({ v: 1, id: newId(now), front: front.trim(), back: back.trim(), subject, createdAt: now, updatedAt: now, seen: 0, missed: 0, answeredAt: 0, streak: 0, streakDay: -1, due: dayNumber(now) });

/** Only one step a day counts, so answering five times in a row does not push it away. */
export function answered(card: Card, known: boolean, now: number): Card {
  const day = dayNumber(now);
  const step = known && card.streakDay !== day;
  const streak = known ? card.streak + (step ? 1 : 0) : 0;
  return { ...card, seen: card.seen + 1, missed: card.missed + (known ? 0 : 1), answeredAt: now, streak, streakDay: known ? day : -1, due: day + REVIEW_INTERVALS[Math.min(streak, REVIEW_INTERVALS.length - 1)]! };
}

/** The ones to answer today: the most missed first, then the most late, then the oldest. */
export function dueCards(cards: readonly Card[], now: number): Card[] {
  const today = dayNumber(now);
  return cards.filter((c) => c.due <= today).sort((a, b) => b.missed - a.missed || a.due - b.due || a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
}

/** Two records of one card, one from a copy: the words last written, and the answers last given. */
export function mergedCard(a: Card, b: Card): Card {
  const words = b.updatedAt > a.updatedAt ? b : a;
  const run = b.answeredAt > a.answeredAt ? b : a;
  return { ...run, front: words.front, back: words.back, subject: words.subject, updatedAt: words.updatedAt, createdAt: Math.min(a.createdAt, b.createdAt) };
}
