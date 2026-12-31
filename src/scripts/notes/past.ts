// What the student did, in words: the start of Notes+ shows the last ones, and Progresso shows them all.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import type { HistoryEntry } from '../../lib/study/stats.ts';
import { dateTime, h, url } from '../study/app.ts';
import { msg } from '../../i18n/words/notes.ts';

const say = (e: HistoryEntry): string => {
  const topic = e.topic ? TOPIC_LABEL[e.topic] : '';
  if (e.kind === 'lesson') return msg('workspace.aulaConcluida', { topic });
  if (e.kind === 'session') return msg('workspace.sessaoDeMin', { minutes: e.minutes, n: topic ? `: ${topic}` : '' });
  if (e.kind === 'exam') return msg('workspace.simuladoDeCertas', { correct: e.correct, total: e.total });
  return msg('workspace.exerciciosDeDeCertas', { topic, correct: e.correct, total: e.total });
};
export const past = (list: readonly HistoryEntry[]): HTMLElement => h('ul', { class: 'st-list' }, list.map((e) => h('li', {},
  e.kind === 'exam' ? h('a', { href: url('/notes/simulado/') }, say(e)) : h('span', {}, say(e)), h('span', { class: 'nt-muted' }, dateTime(e.at)))));
