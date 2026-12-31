// From a model of the laboratory to the student's page of that lesson: what it says, how it looks now, and, for a
// function, a graph that can go on being changed there.
import { TOPIC_LABEL } from '../../content/study/index.ts';
import { lessonPageId, newId, type DocNode } from '../../lib/notes/model.ts';
import type { Graph } from '../../lib/notes/schema.ts';
import type { TopicId } from '../../lib/study/types.ts';
import { url } from '../study/app.ts';
import type { DocumentEditor } from './editor/document.ts';
import { changed, library, toast } from './store.ts';

export interface Taken { title: string; text: string; svg: SVGSVGElement; graph: Graph | null }

const LOOKS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'dominant-baseline', 'visibility'];
/** The drawing as an image: each part takes with it the look the page gave it. */
async function picture(svg: SVGSVGElement): Promise<ArrayBuffer> {
  const [w, hh] = [svg.viewBox.baseVal.width, svg.viewBox.baseVal.height];
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const [from, to] = [[...svg.querySelectorAll<SVGElement>('*')], [...copy.querySelectorAll<SVGElement>('*')]];
  from.forEach((el, i) => { const s = getComputedStyle(el); for (const p of LOOKS) to[i]!.style.setProperty(p, s.getPropertyValue(p)); });
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(w));
  copy.setAttribute('height', String(hh));
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w * 2, hh * 2];
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return (await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('picture'))), 'image/png'))).arrayBuffer();
}

/** Puts it in the open page beside the lesson, or in the stored one. */
export async function takeToNotes(topic: TopicId, taken: Taken, open: DocumentEditor | null = null): Promise<void> {
  const id = lessonPageId(topic);
  try {
    const lib = await library;
    const file = newId();
    if (!taken.graph) { const data = await picture(taken.svg); await lib.putFile({ id: file, page: id, name: `${taken.title}.png`, type: 'image/png', size: data.byteLength, data, createdAt: Date.now() }); }
    const block: DocNode = taken.graph ? { type: 'graph', attrs: { graph: taken.graph } } : { type: 'image', attrs: { file, alt: `${taken.title}. ${taken.text}`.slice(0, 500), width: 100 } };
    const nodes: DocNode[] = [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: taken.title }] }, block, { type: 'paragraph', content: [{ type: 'text', text: taken.text }] }];
    if (open) { open.add(nodes); toast('O modelo foi para a página desta aula.'); return; }
    const { load } = await import('./editor/open.ts');
    const page = await load(id, { title: TOPIC_LABEL[topic], link: { kind: 'lesson', id: topic } });
    if (typeof page === 'string' || page.content.kind !== 'document') { toast('A página desta aula não pôde ser aberta. Nada foi mudado.'); return; }
    const before = page.page.rev ? page.content.doc.content ?? [] : [];
    const saved = await lib.save({ ...page.page, trashedAt: null }, { kind: 'document', doc: { type: 'doc', content: [...before, ...nodes] } });
    if (saved.result !== 'saved') { toast('A página desta aula mudou agora mesmo em outra aba. Tente de novo.'); return; }
    if (page.page.trashedAt !== null) await lib.patch([id], () => ({ trashedAt: null }));
    changed({ page: id });
    toast('O modelo foi para a página desta aula.', { label: 'Abrir', run: () => location.assign(`${url('/notes/anotacoes/')}#${id}`) });
  } catch { toast('Não foi possível guardar. Pode faltar espaço neste navegador.'); }
}
