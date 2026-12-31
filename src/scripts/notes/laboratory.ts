// The laboratory page: nine models, one on the table. The address keeps which (#funcoes).
// Without this script each link leads to the lesson that holds the model.
import { TOPIC_IDS } from '../../lib/study/types.ts';
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { url } from '../study/app.ts';
import { LABS, lab } from './labs.ts';
import { appear } from './motion.ts';
import { takeToNotes } from './take.ts';
import { liveTraco } from './traco.ts';
import { msg } from '../../i18n/words/notes.ts';

const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-labs] a')];
const stage = document.querySelector<HTMLElement>('[data-stage]')!;
const [title, about, holder, back] = ['title', 'about', 'lab', 'lesson-link'].map((k) => stage.querySelector<HTMLElement>(`[data-${k}]`)!) as [HTMLElement, HTMLElement, HTMLElement, HTMLAnchorElement];
const art = liveTraco(stage.querySelector<SVGSVGElement>('[data-traco]')!);

function show(first = false): void {
  const id = TOPIC_IDS.find((t) => t === location.hash.slice(1)) ?? 'funcoes';
  for (const a of links) { if (a.dataset.model === id) { a.setAttribute('aria-current', 'true'); a.scrollIntoView({ block: 'nearest', inline: 'center' }); } else a.removeAttribute('aria-current'); }
  title.textContent = LABS[id].title;
  about.textContent = LABS[id].about;
  back.href = url(`/notes/aulas/${id}/`);
  back.textContent = msg('laboratory.aula', { topic: TOPIC_LABEL[id] });
  art.to(id);
  lab(holder, id, (taken) => void takeToNotes(id, taken));
  if (!first) appear(holder);
}
for (const a of links) a.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (location.hash === `#${a.dataset.model}`) return;
  history.pushState(null, '', `#${a.dataset.model}`);
  show();
});
window.addEventListener('popstate', () => show());
show(true);
