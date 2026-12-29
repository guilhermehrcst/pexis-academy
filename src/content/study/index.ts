// The content of Paulex Edu Study, assembled and checked. Mathematics is the only discipline written so far.
// Adding a question is adding a line to its topic file: nothing else changes. The checks run when this module
// loads, so a broken record fails the build instead of reaching a student.
import type { Lesson, Question, TopicId } from '../../lib/study/types.ts';
import { TOPIC_IDS } from '../../lib/study/types.ts';
import type { TopicContent } from './define.ts';
import { aritmetica } from './aritmetica.ts';
import { equacoes } from './equacoes.ts';
import { estatistica } from './estatistica.ts';
import { fracoes } from './fracoes.ts';
import { funcoes } from './funcoes.ts';
import { geometria } from './geometria.ts';
import { porcentagem } from './porcentagem.ts';
import { probabilidade } from './probabilidade.ts';
import { razaoProporcao } from './razao-proporcao.ts';

const all: readonly TopicContent[] = [aritmetica, fracoes, razaoProporcao, porcentagem, equacoes, funcoes, geometria, probabilidade, estatistica];

export function contentProblems(contents: readonly TopicContent[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const earlier = new Set<TopicId>();
  for (const { lesson, questions } of contents) {
    for (const needed of lesson.prerequisites) if (!earlier.has(needed)) problems.push(`${lesson.id}: prerequisite ${needed} does not come before it`);
    earlier.add(lesson.id);
    if (!lesson.objectives.length || !lesson.sections.length || !lesson.examples.length || !lesson.recap.length) problems.push(`${lesson.id}: lesson is incomplete`);
    for (const q of questions) {
      if (ids.has(q.id)) problems.push(`${q.id}: repeated id`);
      ids.add(q.id);
      if (q.topic !== lesson.id) problems.push(`${q.id}: belongs to another topic`);
      if (!q.prompt.trim() || !q.explanation.trim()) problems.push(`${q.id}: prompt or explanation is empty`);
      if (q.kind === 'choice' && (q.options.length < 2 || new Set(q.options).size !== q.options.length || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length)) problems.push(`${q.id}: options or answer`);
      if (q.kind === 'number' && !Number.isFinite(q.answer)) problems.push(`${q.id}: answer is not a number`);
    }
  }
  return problems;
}

const problems = contentProblems(all);
if (problems.length) throw new Error(`study content:\n${problems.join('\n')}`);
if (all.map((c) => c.lesson.id).join() !== TOPIC_IDS.join()) throw new Error('study content: every topic has its lesson, in course order');

export const LESSONS: readonly Lesson[] = all.map((c) => c.lesson);
export const QUESTIONS: readonly Question[] = all.flatMap((c) => c.questions);
export const lessonOf = (id: TopicId): Lesson => LESSONS.find((l) => l.id === id)!;
export const questionsOf = (id: TopicId): readonly Question[] => QUESTIONS.filter((q) => q.topic === id);
export const TOPIC_LABEL = Object.fromEntries(LESSONS.map((l) => [l.id, l.title])) as Record<TopicId, string>;
