// The weekly plan, by fixed rules a student can read. Same profile, history and date: same plan.
//   Queue of topics: (1) with questions due for review, (2) under 70% right, (3) lessons not yet completed,
//   in course order, each followed by its practice, (4) completed topics, longest untouched first.
//   Each day with time is cut into blocks sized by level; the queue is dealt into them in order.
//   Regenerating keeps what was already done and only plans from today on.
import { dayNumber, weekday, weekStart } from './calendar.ts';
import { LOW_ACCURACY, topicStates } from './review.ts';
import type { Level, Plan, PlanTask, Question, StudyData, TaskKind, TaskReason, TopicId } from './types.ts';

export const BLOCK_MINUTES: Readonly<Record<Level, number>> = { iniciante: 25, intermediario: 30, avancado: 40 };
export const MIN_BLOCK = 10;

export const REASON_TEXT: Readonly<Record<TaskReason, string>> = {
  'review-due': 'Há questões deste assunto vencidas para revisão.',
  'low-accuracy': 'Menos de 70% das suas respostas mais recentes estão certas.',
  'next-lesson': 'Próxima aula da sequência que você ainda não concluiu.',
  consolidate: 'Exercícios para fixar a aula planejada.',
  'keep-fresh': 'Aula concluída: praticar de novo para não esquecer.',
  manual: 'Adicionada por você.',
};

/** Block lengths for one day: full blocks, then what is left when it is worth sitting down for. */
export function blocksFor(minutes: number, level: Level): number[] {
  const size = BLOCK_MINUTES[level];
  if (minutes < MIN_BLOCK) return [];
  const blocks = Array.from({ length: Math.floor(minutes / size) }, () => size);
  const rest = minutes % size;
  if (rest >= MIN_BLOCK) blocks.push(rest);
  return blocks;
}

interface Item { topic: TopicId; kind: TaskKind; reason: TaskReason }

export function studyQueue(data: StudyData, questions: readonly Question[], now: number): Item[] {
  const topics = data.profile?.topics ?? [];
  const states = new Map(topicStates(data.attempts, questions, now).map((s) => [s.topic, s]));
  const queue: Item[] = [];
  const used = new Set<TopicId>();
  for (const topic of topics) {
    if ((states.get(topic)?.due ?? 0) > 0) { queue.push({ topic, kind: 'review', reason: 'review-due' }); used.add(topic); }
  }
  for (const topic of topics) {
    const s = states.get(topic);
    if (s && s.accuracy < LOW_ACCURACY) { queue.push({ topic, kind: 'practice', reason: 'low-accuracy' }); used.add(topic); }
  }
  for (const topic of topics) {
    if (used.has(topic) || data.lessons[topic]?.completedAt) continue;
    queue.push({ topic, kind: 'lesson', reason: 'next-lesson' }, { topic, kind: 'practice', reason: 'consolidate' });
    used.add(topic);
  }
  const untouched = topics.filter((t) => !used.has(t))
    .sort((a, b) => (states.get(b)?.daysSince ?? 0) - (states.get(a)?.daysSince ?? 0));
  for (const topic of untouched) queue.push({ topic, kind: 'practice', reason: 'keep-fresh' });
  return queue;
}

export function generatePlan(data: StudyData, questions: readonly Question[], now: number): Plan {
  const start = weekStart(now);
  const kept = data.plan?.weekStart === start ? data.plan.tasks.filter((t) => t.doneAt !== null) : [];
  const tasks: PlanTask[] = [...kept];
  const queue = studyQueue(data, questions, now);
  if (!data.profile || queue.length === 0) return { weekStart: start, tasks };
  let next = 0;
  let serial = 0;
  const ids = new Set(kept.map((t) => t.id));
  for (let day = weekday(now); day < 7; day++) {
    const spent = kept.filter((t) => t.day === day).reduce((n, t) => n + t.minutes, 0);
    for (const minutes of blocksFor((data.profile.minutes[day] ?? 0) - spent, data.profile.level)) {
      const item = queue[next++ % queue.length]!;
      let id = `p${dayNumber(now)}-${serial++}`;
      while (ids.has(id)) id = `p${dayNumber(now)}-${serial++}`;
      ids.add(id);
      tasks.push({ id, day, minutes, doneAt: null, ...item });
    }
  }
  return { weekStart: start, tasks: tasks.sort((a, b) => a.day - b.day) };
}

/** Moves a task to another day (at its end) or one place up or down within its day. */
export function moveTask(plan: Plan, id: string, to: { day: number } | { by: -1 | 1 }): Plan {
  const task = plan.tasks.find((t) => t.id === id);
  if (!task) return plan;
  if ('day' in to) {
    if (!Number.isInteger(to.day) || to.day < 0 || to.day > 6) return plan;
    return { ...plan, tasks: [...plan.tasks.filter((t) => t.id !== id), { ...task, day: to.day }].sort((a, b) => a.day - b.day) };
  }
  const sameDay = plan.tasks.filter((t) => t.day === task.day);
  const neighbour = sameDay[sameDay.indexOf(task) + to.by];
  if (!neighbour) return plan;
  const tasks = [...plan.tasks];
  const a = tasks.indexOf(task);
  const b = tasks.indexOf(neighbour);
  [tasks[a], tasks[b]] = [tasks[b]!, tasks[a]!];
  return { ...plan, tasks };
}
