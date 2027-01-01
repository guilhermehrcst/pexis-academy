// The search index (spec §6.8): one entry per environment, path and exam, area, subject, published track, published
// resource, video of the team, work of the library, exhibition, volume, person and object of the museum, in a fixed order. Pure and deterministic. Every entry leads to a page of the site (a
// resource leads to where it is shown, never straight out), so /buscar/ stays a directory of the site.
// About 280 entries live inline in /buscar/; past ~500, move the index to a JSON file built at build time
// and loaded on demand.
import { areaOf, publishedResources } from './learning-resources.ts';
import { queryOf } from './learn/state.ts';
import { workPath, WORKS } from './library/works.ts';
import { EXHIBITIONS, objectOf, OBJECTS } from './museum/exhibitions.ts';
import { placeOf, queryOf as roomOf } from './museum/state.ts';
import { LIBRARY, PEOPLE } from './museum/volumes.ts';
import { TEAM, watchPath } from './video/team.ts';
import l from '../locales/pt-BR/library.json' with { type: 'json' };
import m from '../locales/pt-BR/museum.json' with { type: 'json' };
import { routes } from './routes.ts';
import { TOPIC_IDS } from './study/types.ts';
import { TOPIC_LABEL } from '../content/study/index.ts';
import { inPortuguese, normalize } from './search-normalize.ts';
import { publishedTracks, publishedTracksFor } from './tech-tracks.ts';
import { AREA_ORDER, AREAS, EXAM_ORDER, EXAM_PARENT, OBJECTIVES, PATH_ORDER, PATH_STATUS, PREPARING_PATHS, SUBJECT_ORDER, SUBJECTS, subjectsOf } from './taxonomy.ts';
import { resourceFacets, type Facets } from './search-filter.ts';
import { placementOf, type Placeable, type PlacementContextResource } from './placement.ts';

export type SearchKind = 'ambiente' | 'objetivo' | 'area' | 'materia' | 'trilha' | 'recurso' | 'video' | 'obra' | 'exposicao' | 'pessoa' | 'objeto' | 'notes';

export interface SearchEntry {
  id: string;
  kind: SearchKind;
  title: string;
  url: string;
  context: string;
  /** Who made it, when it is a name: never translated, nor is the title beside it. */
  by?: string;
  terms: string;
  /** A resource's values for each search filter (V0.4 M4); other entries have none. */
  facets?: Facets;
}

const entry = (kind: SearchKind, key: string, title: string, url: string, context: string, extra: readonly string[] = []): SearchEntry =>
  ({ id: `${kind}:${key}`, kind, title, url, context, terms: normalize([title, inPortuguese(title), context, ...extra].join(' ')) });

/** What has a name of its own: a video, a work, an object. */
const named = (kind: SearchKind, key: string, title: string, url: string, context: string, by: string, extra: readonly string[] = []): SearchEntry =>
  ({ ...entry(kind, key, title, url, context, [by, ...extra]), by });

/** The id of the element that is a resource, on the page that shows it (V0.4 §5.4). */
export const resourceAnchor = (id: string): string => `recurso-${id}`;

/** Where a resource is shown: its canonical page (src/lib/placement.ts, the rules the pages render by), and on
 *  /tecnologia/ the first track that holds it. No page shows it: the build fails rather than send the
 *  student somewhere it is not. */
export const resourceHome = (
  resource: Placeable,
  context: readonly PlacementContextResource[] = publishedResources,
): string => {
  // Default to the real published catalogue. A Gate B test may opt into an explicit
  // candidate context without changing the actual routes or indexable content.
  const at = placementOf(resource, PATH_STATUS, context);
  if (!at) throw new Error(`search-index: ${resource.id}: no page shows it yet`);
  if (at.page !== routes.objective('tecnologia')) return at.page;
  const track = publishedTracksFor(context).find((t) => t.resourceIds.includes(resource.id));
  if (!track) throw new Error(`search-index: ${resource.id}: no published track shows it`);
  return `${at.page}#${track.id}`;
};

/** Which resources of a page's lists carry their anchor: those whose home is this page, at their first
 *  occurrence. One set per list, in order. Anchors are never repeated, never on a page that is not home. */
export const anchorPlan = (
  page: string,
  lists: readonly (readonly Placeable[])[],
  context: readonly PlacementContextResource[] = publishedResources,
): Set<string>[] => {
  const done = new Set<string>();
  return lists.map((list) => {
    const anchored = new Set<string>();
    for (const resource of list) {
      if (done.has(resource.id) || resourceHome(resource, context).split('#')[0] !== page) continue;
      anchored.add(resource.id);
      done.add(resource.id);
    }
    return anchored;
  });
};

/** Every Notes+ page, so the directory reaches the whole site. */
const notesEntries = (): SearchEntry[] => {
  const page = (key: string, title: string, url: string, extra: readonly string[] = [], context = 'Notes+') =>
    entry('notes', key, title, url, context, ['estudar', ...extra]);
  return [
    page('inicio', 'Notes+', routes.notes, ['caderno', 'workspace', 'meu aprendizado']),
    page('comecar', 'Personalizar estudos', routes.notesStart, ['objetivo', 'plano']),
    page('cursos', 'Aulas do Notes+', routes.notesCourses, ['cursos', 'trilhas']),
    page('matematica', 'Curso de Matemática', routes.notesMath, ['aulas']),
    ...TOPIC_IDS.map((id) => page(`aula-${id}`, TOPIC_LABEL[id], routes.lesson(id), ['matematica', 'aula', 'exercicios'], 'Aula do Notes+')),
    page('desafios', 'Desafios', routes.challenges, ['matematica', 'exercicios', 'questoes', 'provas']),
    page('anotacoes', 'Anotações', routes.pages, ['notas', 'caderno']),
    page('plano', 'Planejamento', routes.plan, ['planejador', 'plano de estudos', 'semana']),
    page('biblioteca', 'Meus materiais', routes.notesLibrary, ['biblioteca', 'salvos', 'guardados', 'fichas', 'resumo', 'matematica']),
    page('laboratorio', 'Laboratório', routes.lab, ['matematica', 'graficos', 'simulacoes']),
    page('revisao', 'Revisão', routes.review, ['erros']),
    page('flashcards', 'Flashcards', routes.flashcards, ['cartões', 'memorizar']),
    page('foco', 'Sessão de foco', routes.focus, ['cronometro']),
    page('simulado', 'Simulado de Matemática', routes.mockExam, ['prova']),
    page('progresso', 'Progresso', routes.progress, ['histórico', 'desempenho']),
    page('dados', 'Seus dados', routes.data, ['apagar historico', 'privacidade']),
    page('sistema', 'Sistema de design do Notes+', routes.system, ['cores', 'tipografia']),
  ];
};

export const buildSearchIndex = (): SearchEntry[] => [
  ...notesEntries(),
  entry('ambiente', 'cursos', 'Cursos', routes.courses, 'Ambiente', ['cursos gratuitos', 'cursos pagos', 'assinatura', 'trilhas', 'playlists', 'videoaulas', 'aulas']),
  entry('ambiente', 'videoaulas', 'Videoaulas', `${routes.courses}${queryOf({ place: 'videoaulas' })}`, 'Cursos', ['videos', 'youtube', 'playlists', 'assistir']),
  entry('ambiente', 'biblioteca', 'Biblioteca', routes.library, 'Ambiente', ['livros', 'artigos', 'documentacao', 'exercicios', 'simulados', 'provas anteriores', 'materiais', 'referencia']),
  entry('ambiente', 'museu', 'Museu', routes.museum, 'Ambiente', ['exposicoes', 'historia', 'ciencia', 'astronomia', 'simulacoes']),
  entry('ambiente', 'pcode', 'PCode', routes.code, 'Ambiente', ['programacao', 'codigo', 'editor', 'python', 'lua', 'javascript', 'typescript', 'html', 'css', 'sql']),
  ...PATH_ORDER.map((id) => entry('objetivo', id, OBJECTIVES[id].label, routes.objective(id), PREPARING_PATHS.includes(id) ? 'Caminho em preparação' : 'Caminho')),
  ...EXAM_ORDER.map((id) => entry('objetivo', id, OBJECTIVES[id].label, routes.objective(id), OBJECTIVES[EXAM_PARENT[id]].label, ['vestibular', 'prova'])),
  ...AREA_ORDER.map((id) => entry('area', id, AREAS[id].label, `${routes.subjectIndex}#area-${id}`, 'Área',
    subjectsOf(id).map((s) => SUBJECTS[s].label))),
  // A subject's context is its area, or "Matéria" when the area has the subject's own name (Matemática).
  ...SUBJECT_ORDER.map((id) => {
    const area = AREAS[SUBJECTS[id].area].label;
    return entry('materia', id, SUBJECTS[id].label, routes.subject(id), area === SUBJECTS[id].label ? 'Matéria' : area);
  }),
  ...publishedTracks().map((t) => entry('trilha', t.id, t.label, `${routes.objective('tecnologia')}#${t.id}`, 'Trilha de Tecnologia', [t.why])),
  ...publishedResources.map((r) => {
    const area = areaOf(r);
    const url = `${resourceHome(r).split('#')[0]}#${resourceAnchor(r.id)}`;
    const context = [r.provider, r.subject === null ? null : SUBJECTS[r.subject].label].filter(Boolean).join(' · ');
    return { ...entry('recurso', r.id, r.title, url, context, area === null ? [] : [AREAS[area].label]), facets: resourceFacets(r) };
  }),
  ...TEAM.map((p) => named('video', p.id, p.title, watchPath(p), p.kind === 'playlist' ? 'Playlist' : 'Videoaula', p.author, [p.channel, 'videoaulas', ...(p.subject ? [SUBJECTS[p.subject].label] : [])])),
  // A material of the courses is a resource already, just above.
  ...WORKS.filter((w) => w.key.startsWith('work:')).map((w) => named('obra', w.id, w.title, workPath(w.id), l[`one.${w.format}`], w.by, w.categories.map((c) => l[`category.${c}`]))),
  ...EXHIBITIONS.map((e) => entry('exposicao', e.id, m[`show.${e.id}`], `${routes.museum}${roomOf({ exhibition: e.id })}#${e.id}`, 'Exposição do Museu', [m[`dept.${e.department}`], ...e.sections.map((s) => s.title)])),
  ...LIBRARY.map((v) => entry('exposicao', v.id, v.title, `${routes.museum}${placeOf({ volume: v.id, page: 1 })}#${v.id}-1`, `${m['volume.name'].replace('{number}', String(v.number))} do Museu`, ['livro', 'biografias', 'personalidades', ...v.pages.flatMap((p) => [p.title, p.about])])),
  ...PEOPLE.map((p) => entry('pessoa', normalize(p.name).replace(/[^a-z]+/g, '-'), p.name, 'room' in p.at ? `${routes.museum}${roomOf({ exhibition: p.at.room })}#${p.at.room}` : `${routes.museum}${placeOf(p.at)}#${p.at.volume}-${p.at.page}`, 'room' in p.at ? m[`show.${p.at.room}`] : 'Perfil no Museu', ['personalidade', 'biografia', p.about])),
  // An object is in one room at least: the first that shows it.
  ...OBJECTS.map((o) => { const room = EXHIBITIONS.find((e) => e.objects.includes(o.id))!; return named('objeto', o.id, objectOf(o.id).title, `${routes.museum}${roomOf({ exhibition: room.id, object: o.id })}#${room.id}`, 'Objeto do Museu', o.author, [m[`show.${room.id}`]]); }),
];
