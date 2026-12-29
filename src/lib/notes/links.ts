// What a page can be about, and where that is on the site.
import { TOPIC_IDS } from '../study/types.ts';
import type { PageLink } from './model.ts';

export const SCHOOL_SUBJECTS: readonly [string, string][] = [['matematica', 'Matemática'], ['fisica', 'Física'], ['quimica', 'Química'], ['biologia', 'Biologia'], ['portugues', 'Português'], ['redacao', 'Redação'], ['historia', 'História'], ['geografia', 'Geografia'], ['filosofia', 'Filosofia'], ['sociologia', 'Sociologia'], ['ingles', 'Inglês'], ['espanhol', 'Espanhol']];
/** topics: the name of each lesson, given by who has the content loaded. */
export function linkOptions(topics: Readonly<Record<string, string>>): { group: string; options: { link: PageLink; label: string }[] }[] {
  return [
    { group: 'Aulas', options: TOPIC_IDS.map((id) => ({ link: { kind: 'lesson', id }, label: topics[id]! })) },
    { group: 'Desafios', options: TOPIC_IDS.map((id) => ({ link: { kind: 'challenge', id }, label: `Desafios de ${topics[id]!}` })) },
    { group: 'Cursos', options: [{ link: { kind: 'course', id: 'matematica' }, label: 'Curso de Matemática' }] },
    { group: 'Matérias', options: SCHOOL_SUBJECTS.map(([id, label]) => ({ link: { kind: 'subject', id }, label })) },
  ];
}
export function linkLabel(link: PageLink, topics: Readonly<Record<string, string>>): string | null {
  for (const g of linkOptions(topics)) for (const o of g.options) if (o.link.kind === link.kind && o.link.id === link.id) return o.label;
  return null;
}
export const linkPath = (link: PageLink): string => ({ lesson: `/notes/aulas/${link.id}/`, challenge: `/notes/desafios/?assunto=${link.id}`, course: `/notes/cursos/${link.id}/`, subject: `/materias/${link.id}/` })[link.kind];
