// What a page can be about, and where that is on the site.
import { TOPIC_IDS } from '../study/types.ts';
import type { PageLink } from './model.ts';
import { msg } from '../../i18n/words/notes.ts';

export const SCHOOL_SUBJECTS: readonly [string, string][] = [['matematica', msg('links.matematica')], ['fisica', msg('links.fisica')], ['quimica', msg('links.quimica')], ['biologia', msg('links.biologia')], ['portugues', msg('links.portugues')], ['redacao', msg('links.redacao')], ['historia', msg('links.historia')], ['geografia', msg('links.geografia')], ['filosofia', msg('links.filosofia')], ['sociologia', msg('links.sociologia')], ['ingles', msg('links.ingles')], ['espanhol', msg('links.espanhol')]];
/** topics: the name of each lesson, given by who has the content loaded. */
export function linkOptions(topics: Readonly<Record<string, string>>): { group: string; options: { link: PageLink; label: string }[] }[] {
  return [
    { group: msg('links.aulas'), options: TOPIC_IDS.map((id) => ({ link: { kind: 'lesson', id }, label: topics[id]! })) },
    { group: msg('finder.desafios'), options: TOPIC_IDS.map((id) => ({ link: { kind: 'challenge', id }, label: msg('links.desafiosDe', { topic: topics[id]! }) })) },
    { group: msg('finder.cursos'), options: [{ link: { kind: 'course', id: 'matematica' }, label: msg('links.cursoDeMatematica') }] },
    { group: msg('links.materias'), options: SCHOOL_SUBJECTS.map(([id, label]) => ({ link: { kind: 'subject', id }, label })) },
  ];
}
export function linkLabel(link: PageLink, topics: Readonly<Record<string, string>>): string | null {
  for (const g of linkOptions(topics)) for (const o of g.options) if (o.link.kind === link.kind && o.link.id === link.id) return o.label;
  return null;
}
export const linkPath = (link: PageLink): string => ({ lesson: `/notes/aulas/${link.id}/`, challenge: `/notes/desafios/?assunto=${link.id}`, course: `/notes/cursos/${link.id}/`, subject: `/materias/${link.id}/` })[link.kind];
