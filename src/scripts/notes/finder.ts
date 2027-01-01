// The search window: a native dialog with a combobox. Built the first time it is asked for.
import { LESSONS } from '../../content/study/index.ts';
import { find, type FindEntry } from '../../lib/notes/find.ts';
import { pageTitle } from '../../lib/notes/model.ts';
import { h, url } from '../study/app.ts';
import { icon } from './dom.ts';
import { library } from './store.ts';
import { msg } from '../../i18n/words/notes.ts';

const PLACES: FindEntry[] = [
  [msg('finder.inicio'), '/notes/', 'espaço workspace'], [msg('finder.cursos'), '/notes/cursos/', 'aulas trilhas'], [msg('finder.desafios'), '/notes/desafios/', 'exercícios questões problemas'],
  [msg('finder.anotacoes'), '/notes/anotacoes/', 'páginas notas caderno'], [msg('shell.videoaulas'), '/cursos/?tipo=videoaula', 'vídeos youtube playlists aulas'], [msg('finder.planejamento'), '/notes/planejamento/', 'plano semana horários'], [msg('finder.materiais'), '/notes/biblioteca/', 'biblioteca salvos livros fichas'],
  [msg('finder.laboratorio'), '/notes/laboratorio/', 'simulações gráficos'], ['PCode', '/code/', 'programação código editor python lua javascript typescript html css sql'], [msg('finder.revisao'), '/notes/revisao/', 'erros erradas'], [msg('finder.simulado'), '/notes/simulado/', 'prova'],
  [msg('finder.sessaoDeFoco'), '/notes/foco/', 'cronômetro tempo'], [msg('finder.flashcards'), '/notes/flashcards/', 'cartões decorar memorizar'], [msg('finder.progresso'), '/notes/progresso/', 'histórico desempenho estatísticas'], [msg('finder.seusDados'), '/notes/dados/', 'apagar privacidade'], [msg('finder.objetivoEHorarios'), '/notes/comecar/', 'personalizar meta'],
].map(([title, href, more]) => ({ title: title!, href: url(href!), more: more!, kind: msg('finder.pagina') }));
const LEARN: FindEntry[] = LESSONS.flatMap((l) => [
  { title: l.title, kind: msg('finder.aula'), href: url(`/notes/aulas/${l.id}/`), more: l.summary },
  ...l.sections.map((s, i) => ({ title: s.title, kind: l.title, href: url(`/notes/aulas/${l.id}/#parte-${i + 1}`) })),
]);

let dialog: HTMLDialogElement | null = null;
let field: HTMLInputElement;
let draw: () => void;
let mine: FindEntry[] = [];
/** The pages with their words, read again each time the window opens. */
async function readPages(): Promise<void> {
  const lib = await library;
  const [pages, texts] = await Promise.all([lib.pages(), lib.texts()]);
  const words = new Map(texts.map((t) => [t.id, t.text]));
  mine = pages.filter((p) => p.trashedAt === null).sort((a, b) => b.updatedAt - a.updatedAt).map((p) => ({ title: pageTitle(p), kind: msg('finder.anotacao'), href: `${url('/notes/anotacoes/')}#${p.id}`, more: words.get(p.id) ?? p.excerpt }));
}

function build(): HTMLDialogElement {
  let shown: FindEntry[] = [];
  let at = 0;
  const list = h('ul', { role: 'listbox', id: 'busca-lista', 'aria-label': msg('finder.resultados') });
  const none = h('p', { role: 'status' });
  field = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'busca-lista', 'aria-autocomplete': 'list', 'aria-label': msg('finder.buscarNoNotes'), placeholder: msg('finder.aulaAnotacaoCursoOuPagina'), autocomplete: 'off', spellcheck: 'false' });
  const go = (entry: FindEntry | undefined, apart = false) => {
    if (!entry) return;
    dialog!.close();
    if (apart) window.open(entry.href, '_blank', 'noopener,noreferrer');
    else location.assign(entry.href);
  };
  const point = (i: number) => {
    at = i;
    [...list.children].forEach((el, n) => { el.setAttribute('aria-selected', String(n === i)); if (n === i) el.scrollIntoView({ block: 'nearest' }); });
    if (shown[i]) field.setAttribute('aria-activedescendant', `busca-${i}`); else field.removeAttribute('aria-activedescendant');
  };
  draw = () => {
    const query = field.value.trim();
    shown = query ? [...find([...PLACES, ...LEARN, ...mine], query, 10), { title: msg('finder.procurarNoCatalogo', { query }), kind: 'Paulex Edu', href: `${url('/buscar/')}?q=${encodeURIComponent(query)}` }] : [...mine.slice(0, 3), ...PLACES.slice(0, 7)];
    list.replaceChildren(...shown.map((e, i) => h('li', { role: 'option', id: `busca-${i}`, 'aria-selected': 'false', onclick: (ev: Event) => go(e, (ev as MouseEvent).metaKey || (ev as MouseEvent).ctrlKey), onpointermove: () => { if (at !== i) point(i); } }, h('span', {}, e.title), h('span', {}, e.kind))));
    // The way to the catalogue is always there; when it is all there is, say so.
    none.textContent = query && shown.length === 1 ? msg('finder.nadaComNoNotes', { query }) : '';
    none.hidden = !none.textContent;
    point(0);
  };
  field.addEventListener('input', draw);
  field.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && shown.length) { e.preventDefault(); point((at + step + shown.length) % shown.length); }
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(shown[at], e.metaKey || e.ctrlKey); }
  });
  const el = h('dialog', { class: 'nt-find', 'aria-label': msg('finder.busca') }, h('div', { class: 'nt-find-field' }, icon('search'), field), list, none);
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
  document.body.append(el);
  return el;
}

export function openFinder(): void {
  dialog ??= build();
  if (dialog.open) return;
  field.value = '';
  draw();
  readPages().then(draw, () => {});
  dialog.showModal();
  field.focus();
}
