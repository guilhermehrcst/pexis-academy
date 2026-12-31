// What the team chose. An entry is here because a person of the team, or this project's own check, opened the address on the day
// written and found that it exists, whose it is and that its owner lets it play outside YouTube. It is not a review of what the
// lessons teach, it is not a partnership, and the page says both (docs/videos.md: how to add one).
import type { ExamId, PathId, SubjectId } from '../taxonomy.ts';
import type { TechnologyTopicId } from '../learning-resources.ts';
import { addressOf, hashOf, isListId, isVideoId } from './address.ts';

/** Who it is for, as its own title or channel says. The team's reading, not the author's claim. */
export type Level = 'school' | 'exam' | 'university' | 'general';
export interface Pick {
  kind: 'playlist' | 'video';
  id: string;
  /** The title and the channel, written as YouTube writes them. */
  title: string;
  channel: string;
  /** The channel's address on YouTube: youtube.com/@… */
  handle: string;
  /** The person or the institution that signs it. */
  author: string;
  language: 'pt' | 'en' | 'es';
  /** null: none of the subjects of the site (Psychology). */
  subject: SubjectId | null;
  level: Level;
  topic?: TechnologyTopicId;
  /** The video whose picture stands for it: for a playlist, the one YouTube shows. */
  cover: string;
  /** YouTube has that picture in 1280 by 720 too; without it, only small. */
  wide?: true;
  /** The last day someone looked: AAAA-MM-DD. */
  verified: string;
}
export const officialUrl = (p: Pick): string => addressOf(p.kind === 'playlist' ? { list: p.id } : { video: p.id });
export const channelUrl = (p: Pick): string => `https://www.youtube.com/${p.handle}`;
export const goodId = (p: Pick): boolean => (p.kind === 'playlist' ? isListId : isVideoId)(p.id) && isVideoId(p.cover);
/** Where it opens here: the page with the player and the notes. */
export const watchPath = (p: Pick): string => `/cursos/assistir/${hashOf(p.kind === 'playlist' ? { list: p.id } : { video: p.id })}`;

/** The picture its author gave it, from YouTube's own server, which is asked for it only when the card comes near the screen. Behind it
 *  there is always the drawn cover, so nothing is missing where the picture does not come. */
export const COVER = { small: 'mqdefault', large: 'hq720' } as const;
export const coverUrl = (video: string, size: keyof typeof COVER = 'small'): string => `https://i.ytimg.com/vi/${video}/${COVER[size]}.jpg`;

export const pathsOf = (p: Pick): PathId[] => [
  ...(p.level === 'school' || p.level === 'exam' ? ['ensino-medio' as const] : []), ...(p.level === 'exam' ? ['vestibulares' as const] : []),
  ...(p.level === 'university' ? ['ensino-superior' as const] : []), ...(p.subject === 'tecnologia' ? ['tecnologia' as const] : []),
];
export const examsOf = (p: Pick): ExamId[] => (p.level === 'exam' ? ['enem'] : []);

/** All of these were looked at on the same day, through YouTube's own oEmbed: they exist, are of that channel, and the video they
 *  open with may be played outside YouTube. */
const list = (p: Omit<Pick, 'kind' | 'verified'>): Pick => ({ kind: 'playlist', verified: '2026-12-31', ...p });
export const TEAM: readonly Pick[] = [
  list({ id: 'PLTPg64KdGgYhYpS5nXdFgdqEZDOS5lARB', title: 'Matemática Básica - 2026 (Curso Completo)', channel: 'Professor Ferretto | ENEM e Vestibulares', handle: '@professorferretto', author: 'Professor Ferretto', language: 'pt', subject: 'matematica', level: 'exam', cover: 'e78_5WIssSU', wide: true }),
  list({ id: 'PLTPg64KdGgYhZXVdJhFeWne8_oI5ib0YV', title: 'Ferretto Resolve', channel: 'Professor Ferretto | ENEM e Vestibulares', handle: '@professorferretto', author: 'Professor Ferretto', language: 'pt', subject: 'matematica', level: 'exam', cover: '-aSbITXntMA', wide: true }),
  list({ id: 'PLzjR7HXQnrcf84SMs9pE7XycU--cRAls4', title: 'FÍSICA BÁSICA - FÍSICA do ZERO', channel: 'Professor Boaro', handle: '@professorboaro', author: 'Professor Boaro', language: 'pt', subject: 'fisica', level: 'school', cover: 'wlTa_yTElGM', wide: true }),
  list({ id: 'PLrbN1orI9RVBCnuYPewidJhI8N4H6a0Ks', title: 'Física - Mecânica - Seleção de Vídeos - prof Renato Brito', channel: 'Física Com Renato Brito', handle: '@FisicacomRenatoBrito', author: 'Renato Brito', language: 'pt', subject: 'fisica', level: 'school', cover: '69LEWTVHdUg' }),
  list({ id: 'PLVyIxkvuIqxp1vpXrdsOzpL25V5srrynk', title: 'Classe de Palavras [Professor Noslen]', channel: 'Professor Noslen', handle: '@ProfessorNoslen', author: 'Professor Noslen', language: 'pt', subject: 'portugues', level: 'school', cover: 's8a6eXncWY8' }),
  list({ id: 'PLHz_AreHm4dmSj0MHol_aoNYCSGFqvfXV', title: 'Curso de Algoritmos e Lógica de Programação', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'algorithms', cover: '8mei6uVttho', wide: true }),
  list({ id: 'PLHz_AreHm4dlKP6QQCekuIPky1CiwmdI6', title: 'Curso de Python 3 - Mundo 1: Fundamentos', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'python', cover: 'EBrZSrB8eUw', wide: true }),
  list({ id: 'PLHz_AreHm4dk_nZHmxxf_J0WRAqy5Czye', title: 'Curso de Python 3 - Mundo 2: Estruturas de Controle', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'python', cover: 'nJkVHusJp6E', wide: true }),
  list({ id: 'PLHz_AreHm4dksnH2jVTIVNviIMBVYyFnH', title: 'Curso de Python 3 - Mundo 3: Estruturas Compostas', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'python', cover: '0LB3FSfjvao', wide: true }),
  list({ id: 'PLHz_AreHm4dkZ9-atkcmcBaMZdmLHft8n', title: 'Curso completo e atual de HTML5 e CSS3 - Módulo 1 de 5', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'web', cover: 'Ejkb_YpuHWs', wide: true }),
  list({ id: 'PLHz_AreHm4dlsK3Nr9GVvXCbpQyHQl1o1', title: 'Curso Grátis de JavaScript e ECMAScript para Iniciantes', channel: 'Curso em Vídeo', handle: '@cursoemvideo', author: 'Curso em Vídeo', language: 'pt', subject: 'tecnologia', level: 'general', topic: 'web', cover: 'BXqUH86F-kA', wide: true }),
  list({ id: 'PLxI8Can9yAHf8k8LrUePyj0y3lLpigGcl', title: 'Engenharia de Computação - Estrutura de Dados - 09º Bimestre', channel: 'UNIVESP', handle: '@univesptv', author: 'UNIVESP', language: 'pt', subject: 'tecnologia', level: 'university', topic: 'algorithms', cover: 'ovkITlgyJ2s', wide: true }),
  list({ id: 'PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr', title: 'Essence of calculus', channel: '3Blue1Brown', handle: '@3blue1brown', author: '3Blue1Brown', language: 'en', subject: 'matematica', level: 'general', cover: 'WUvTyaaNkzM', wide: true }),
  list({ id: 'PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab', title: 'Essence of linear algebra', channel: '3Blue1Brown', handle: '@3blue1brown', author: '3Blue1Brown', language: 'en', subject: 'matematica', level: 'general', cover: 'fNk_zzaMoSs', wide: true }),
  list({ id: 'PL590CCC2BC5AF3BC1', title: 'MIT 18.01 Single Variable Calculus, Fall 2006', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'matematica', level: 'university', cover: '7K1sB05pE0A' }),
  list({ id: 'PLE7DDD91010BC51F8', title: 'MIT 18.06 Linear Algebra, Spring 2005', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'matematica', level: 'university', cover: 'ZK3O402wf1c' }),
  list({ id: 'PLB7540DEDD482705B', title: 'MIT 6.042J Mathematics for Computer Science, Fall 2010', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'tecnologia', level: 'university', topic: 'math-cs', cover: 'L3LMbpZIKhQ' }),
  list({ id: 'PLUl4u3cNGP61Oq3tWYp6V_F-5jb5L2iHb', title: 'MIT 6.006 Introduction to Algorithms, Fall 2011', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'tecnologia', level: 'university', topic: 'algorithms', cover: 'moPtwq_cVH8' }),
  list({ id: 'PLUl4u3cNGP63WbdFxL8giv4yhgdMGaZNA', title: '6.0001 Introduction to Computer Science and Programming in Python. Fall 2016', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'tecnologia', level: 'university', topic: 'python', cover: 'nykOeWgQcHM', wide: true }),
  list({ id: 'PLUl4u3cNGP619EG1wp0kT-7rDE_Az5TNd', title: 'MIT 6.0002 Introduction to Computational Thinking and Data Science, Fall 2016', channel: 'MIT OpenCourseWare', handle: '@mitocw', author: 'Massachusetts Institute of Technology', language: 'en', subject: 'tecnologia', level: 'university', topic: 'data-computing', cover: 'C1lhuz6pZC0', wide: true }),
  list({ id: 'PLhQjrBD2T380F_inVRXMIHCqLaNUd7bN4', title: 'CS50x 2023 Lectures', channel: 'CS50', handle: '@cs50', author: 'Harvard University', language: 'en', subject: 'tecnologia', level: 'university', topic: 'cs', cover: 'IDDmrzzB14M', wide: true }),
  list({ id: 'PLhQjrBD2T382_R182iC2gNZI9HzWFMC_8', title: 'CS50 Lectures 2020', channel: 'CS50', handle: '@cs50', author: 'Harvard University', language: 'en', subject: 'tecnologia', level: 'university', topic: 'cs', cover: 'YoXxevp1WRQ', wide: true }),
  list({ id: 'PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V', title: 'CS50\'s Introduction to Programming with Python (CS50P)', channel: 'CS50', handle: '@cs50', author: 'Harvard University', language: 'en', subject: 'tecnologia', level: 'general', topic: 'python', cover: 'OvKCESUCWII', wide: true }),
  list({ id: 'PLhQjrBD2T380xvFSUmToMMzERZ3qB5Ueu', title: 'CS50\'s Web Programming with Python and JavaScript (CS50W) 2020', channel: 'CS50', handle: '@cs50', author: 'Harvard University', language: 'en', subject: 'tecnologia', level: 'general', topic: 'webdev', cover: 'Nn7EX3zkGUo', wide: true }),
  list({ id: 'PLhQjrBD2T382Nz7z1AEXmioc27axa19Kv', title: 'CS50\'s Introduction to Artificial Intelligence with Python 2020', channel: 'CS50', handle: '@cs50', author: 'Harvard University', language: 'en', subject: 'tecnologia', level: 'general', topic: 'ai', cover: 'gR8QvFmNuLE', wide: true }),
  list({ id: 'PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi', title: 'Neural networks', channel: '3Blue1Brown', handle: '@3blue1brown', author: '3Blue1Brown', language: 'en', subject: 'tecnologia', level: 'general', topic: 'ai', cover: 'aircAruvnKk', wide: true }),
  list({ id: 'PLblh5JKOoLUICTaGLRoHQDuF_7q2GfuJF', title: 'Machine Learning', channel: 'StatQuest with Josh Starmer', handle: '@statquest', author: 'Josh Starmer', language: 'en', subject: 'tecnologia', level: 'general', topic: 'ai', cover: 'Gv9_4yMHFhI', wide: true }),
  list({ id: 'PL8dPuuaLjXtO65LeD2p4_Sb5XQ51par_b', title: 'Artificial Intelligence', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'tecnologia', level: 'general', topic: 'ai', cover: 'GvYYFloV0aA', wide: true }),
  list({ id: 'PL8dPuuaLjXtNlUrzyH5r6jN9ulIgZBpdo', title: 'Computer Science', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'tecnologia', level: 'general', topic: 'cs', cover: 'tpIctyqH29Q', wide: true }),
  list({ id: 'PL8dPuuaLjXtN0ge7yDk_UA0ldZJdhwkoV', title: 'Physics', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'fisica', level: 'general', cover: 'OoO5d5P0Jn4', wide: true }),
  list({ id: 'PL8dPuuaLjXtPAJr1ysd5yGIyiSFuh0mIL', title: 'Astronomy', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'fisica', level: 'general', cover: 'sViAwfeMjV0', wide: true }),
  list({ id: 'PL8dPuuaLjXtONguuhLdVmq0HTKS0jksS4', title: 'Organic Chemistry', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'quimica', level: 'general', cover: 'bSMx0NS0XfY', wide: true }),
  list({ id: 'PL8dPuuaLjXtNppY8ZHMPDH5TKK2UpU8Ng', title: 'History of Science', channel: 'CrashCourse', handle: '@crashcourse', author: 'CrashCourse', language: 'en', subject: 'historia', level: 'general', cover: '-hjGgFgnYIA', wide: true }),
  list({ id: 'PL6A08EB4EEFF3E91F', title: 'Introduction to Psychology with Paul Bloom', channel: 'YaleCourses', handle: '@YaleCourses', author: 'Yale University', language: 'en', subject: null, level: 'university', cover: '7emS3ye3cVU' }),
];
export const pickOf = (id: string): Pick | undefined => TEAM.find((p) => p.id === id);
