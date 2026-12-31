// Which area of knowledge a page of the notebook is about, and so its colour (data-hue, src/styles/tokens.css). Read from what
// the student already said: what the page is tied to, else a label that is the name of a subject. Nothing is guessed from the
// text and nothing new is saved; a page about no area has no colour, because here a colour always means one.
import { AREAS, SUBJECTS, type AreaId, type SubjectId } from '../taxonomy.ts';
import type { Page, PageLink } from './model.ts';

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const NAMES = new Map<string, AreaId>([
  ...(Object.keys(AREAS) as AreaId[]).map((id): [string, AreaId] => [plain(AREAS[id].label), id]),
  ...(Object.keys(SUBJECTS) as SubjectId[]).map((id): [string, AreaId] => [plain(SUBJECTS[id].label), SUBJECTS[id].area]),
]);
export const hueOfTag = (tag: string): AreaId | null => NAMES.get(plain(tag)) ?? null;
/** Lessons, challenges and the course are all of Matemática: it is the one written here. */
export const hueOfLink = (link: PageLink): AreaId | null => (link.kind === 'subject' ? (Object.hasOwn(SUBJECTS, link.id) ? SUBJECTS[link.id as SubjectId].area : null) : 'matematica');
export const hueOf = (page: Pick<Page, 'link' | 'tags'>): AreaId | null => (page.link ? hueOfLink(page.link) : null) ?? page.tags.map(hueOfTag).find((a) => a !== null) ?? null;
