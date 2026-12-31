// The ways out of a page, and in. Everything is made here, in the browser; nothing is sent anywhere.
import { backup, MAX_BYTES, only, toBase64 } from '../../lib/notes/backup.ts';
import { fromHtml, fromMarkdown, fromPlain, docOf, toHtml, toMarkdown, toText, htmlPage } from '../../lib/notes/convert.ts';
import { graphSvg, describe } from '../../lib/notes/graph.ts';
import { bounds, grown, toSvg, union } from '../../lib/notes/ink/geometry.ts';
import { paperSvg } from '../../lib/notes/ink/paper.ts';
import type { Box, Mark, Stroke } from '../../lib/notes/ink/types.ts';
import { parseMath } from '../../lib/notes/math.ts';
import { LIMITS, newPage, pageTitle, references, type Page, type Paper, type PaperTone } from '../../lib/notes/model.ts';
import { h } from '../study/app.ts';
import { mathElement } from './dom.ts';
import { save } from './editor/blocks.ts';
import type { Editor } from './editor/open.ts';
import { menu } from './editor/pop.ts';
import { BLOCK_WIDTH } from './ink/pages.ts';
import { INKS, linesOf, palette } from './ink/tools.ts';
import { changed, library, toast } from './store.ts';
import { msg } from '../../i18n/words/editor.ts';

/** A surface as it leaves: what it is on, and how much of it. */
interface Drawing { name: string; surface: string; paper: Paper; spacing: number; tone: PaperTone; box: Box | null }
/** On white, unless the sheet is a dark one: whoever opens the file has no theme. */
function colorsOf(tone: PaperTone) {
  const el = h('div', { 'data-tone': tone === 'dark' ? 'dark' : 'light', hidden: true });
  document.body.append(el);
  const ink = palette(el);
  const style = getComputedStyle(el);
  const of = (name: string) => style.getPropertyValue(name).trim();
  const out = { sheet: of('--background'), rule: of('--rule'), dot: of('--interactive-border'), text: of('--text-primary'), grid: of('--border'), axis: of('--text-secondary'), ink };
  // Read now: the element leaves, and a style that is no longer attached says nothing.
  for (const c of INKS) { ink(c); ink(c, 'marker'); }
  el.remove();
  return out;
}
function drawingSvg(d: Drawing, strokes: readonly Stroke[], paper = true): string {
  const c = colorsOf(d.tone);
  const box = d.box ?? grown(union(strokes.map(bounds)) ?? [0, 0, 400, 300], 40);
  return toSvg(strokes, box, c.ink, paper ? paperSvg(d.paper, d.spacing, box, c) : '');
}
function drawings(editor: Editor): Drawing[] {
  const c = editor.content();
  if (c.kind === 'notebook') return c.sheets.map((s, i) => ({ name: msg('export.folha', { n: i + 1 }), surface: s.surface, paper: s.paper, spacing: s.spacing, tone: s.tone, box: [0, 0, s.width, s.height] }));
  if (c.kind === 'board') return [{ name: msg('export.quadro'), surface: c.surface, paper: c.paper, spacing: c.spacing, tone: c.tone, box: null }];
  const out: Drawing[] = [];
  editor.document?.view.state.doc.descendants((n) => { if (n.type.name === 'ink') out.push({ name: msg('export.desenho', { n: out.length + 1 }), surface: n.attrs['surface'], paper: n.attrs['paper'], spacing: n.attrs['spacing'], tone: n.attrs['tone'], box: [0, 0, BLOCK_WIDTH, n.attrs['height']] }); });
  return out;
}
const MAX_PIXELS = 16_000_000; // what an iPad gives a canvas
async function png(svg: string): Promise<Blob> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const k = Math.min(2, Math.sqrt(MAX_PIXELS / (image.naturalWidth * image.naturalHeight)));
  const canvas = h('canvas', { width: Math.floor(image.naturalWidth * k), height: Math.floor(image.naturalHeight * k) });
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, no) => canvas.toBlob((b) => (b ? done(b) : no(new Error('png'))), 'image/png'));
}

/** The page as a file that needs nothing else: its images, drawings and formulas are inside it. */
async function pageHtml(editor: Editor): Promise<string> {
  const lib = await library;
  const title = pageTitle(editor.page);
  const { surfaces, files } = references(editor.content());
  const ink = new Map<string, Stroke[]>();
  const marks = new Map<string, Mark[]>();
  for (const s of surfaces) { ink.set(s, await lib.strokes(s)); marks.set(s, await lib.marks(s)); }
  const all = drawings(editor);
  if (!editor.document) return htmlPage(title, all.map((d) => `<figure class="sheet">${drawingSvg(d, ink.get(d.surface) ?? [])}</figure>`).join(''));
  const images = new Map<string, string>();
  for (const f of files) { const file = await lib.file(f); if (file?.type.startsWith('image/')) images.set(f, `data:${file.type};base64,${toBase64(new Uint8Array(file.data))}`); }
  const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const doc = editor.document.view.state.doc;
  let tex = false;
  doc.descendants((n) => { if (n.type.name.startsWith('math')) tex = true; });
  const { mathml } = tex ? await import('./editor/katex.ts') : { mathml: null };
  const c = colorsOf('light');
  return toHtml(doc, title, {
    math(source, syntax, display) {
      if (syntax === 'simple') try { return mathElement(parseMath(source)).outerHTML; } catch { /* as LaTeX, then */ }
      try { return mathml!(source, display); } catch { return `<code>${escape(source)}</code>`; }
    },
    ink: (surface) => { const d = all.find((x) => x.surface === surface); return d ? drawingSvg(d, ink.get(surface) ?? []) : ''; },
    image: (file, alt, width) => (images.has(file) ? `<img src="${images.get(file)}" alt="${escape(alt)}" style="width:${Number(width)}%">` : `<p>${escape(alt || msg('open.imagem'))}</p>`),
    graph: (graph) => graphSvg(graph, { axis: c.axis, grid: c.grid, text: c.text, lines: linesOf(graph).map((x) => c.ink(x)) }, describe(graph)),
    pdf: (surface) => { const said = (marks.get(surface) ?? []).filter((m) => m.text).map((m) => ({ page: Number(/-p(\d+)$/.exec(m.surface)?.[1] ?? 1), text: m.text })).sort((a, b) => a.page - b.page); return said.length ? `<ul>${said.map((m) => `<li>Página ${m.page}: ${escape(m.text)}</li>`).join('')}</ul>` : ''; },
  });
}
/** The browser's own print, which also saves as PDF. The page is put aside and only the clean copy is printed. */
async function print(editor: Editor): Promise<void> {
  const html = await pageHtml(editor);
  const read = new DOMParser().parseFromString(html, 'text/html');
  const holder = h('div', { class: 'nb-print' });
  const root = holder.attachShadow({ mode: 'open' });
  root.append(...[...read.querySelectorAll('style')].map((s) => document.importNode(s, true)), h('style', {}, ':host{display:block;font:11pt/1.55 system-ui,sans-serif;color:black;background:white}figure,table,pre{break-inside:avoid}h1,h2,h3,h4{break-after:avoid}.sheet{margin:0;break-after:page}.sheet svg{display:block;width:100%;height:auto;max-height:100vh}'), ...[...read.body.childNodes].filter((n) => editor.document || n.nodeName !== 'H1').map((n) => document.importNode(n, true)));
  const page = editor.document ? null : h('style', {}, '@page{margin:0}');
  document.body.append(holder);
  if (page) document.head.append(page);
  const done = () => { holder.remove(); page?.remove(); };
  addEventListener('afterprint', () => setTimeout(done, 500), { once: true });
  await Promise.all([...root.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  window.print();
}
export async function saveCopy(ids: readonly string[] | null, study: unknown, name: string, files = true): Promise<boolean> {
  const whole = await (await library).everything();
  const all = ids ? only(whole, ids) : whole;
  if (!files) all.files = [];
  if (all.files.reduce((n, f) => n + f.size * 1.34, 0) + all.strokes.reduce((n, s) => n + s.points.byteLength * 1.34, 0) > MAX_BYTES) { toast(msg('export.asImagensEOsArquivos')); return false; }
  save(new Blob([...backup(all, study)], { type: 'application/json' }), `${name}.json`);
  return true;
}

export function exportMenu(from: HTMLElement, editor: Editor): void {
  const name = pageTitle(editor.page);
  const doc = editor.document;
  const text = (kind: string, ending: string, make: () => string | Promise<string>) => () => { void (async () => { try { save(new Blob([await make()], { type: `${kind};charset=utf-8` }), `${name}.${ending}`); } catch { toast(msg('export.naoFoiPossivelExportarEsta')); } })(); };
  const list = drawings(editor);
  /** Which drawing, when there are several. */
  const which = (go: (d: Drawing, strokes: Stroke[]) => Promise<void>) => () => {
    const run = (d: Drawing) => void editor.flush().then(() => library).then((lib) => lib.strokes(d.surface)).then((s) => go(d, s)).catch(() => toast(msg('export.naoFoiPossivelExportarEste')));
    if (list.length === 1) run(list[0]!); else menu(list.map((d) => ({ label: d.name, icon: 'pen', run: () => run(d) })), { from, label: msg('export.qual') });
  };
  const title = (d: Drawing) => (list.length > 1 ? `${name}, ${d.name.toLowerCase()}` : name);
  void editor.flush();
  menu([
    doc && { label: msg('export.markdownMd'), icon: 'file', run: text('text/markdown', 'md', () => toMarkdown(doc.view.state.doc, name)) },
    doc && { label: msg('export.textoTxt'), icon: 'text', run: text('text/plain', 'txt', () => `${name}\n\n${toText(doc.view.state.doc)}\n`) },
    { label: msg('export.paginaDaWebHtml'), icon: 'code', run: text('text/html', 'html', () => pageHtml(editor)) },
    { label: msg('export.imprimirOuSalvarEmPdf'), icon: 'file', run: () => void print(editor).catch(() => toast(msg('export.naoFoiPossivelPrepararA'))) },
    list.length > 0 && { label: doc ? msg('export.desenhoEmPng') : msg('export.imagemPng'), icon: 'image', line: true, run: which(async (d, s) => save(await png(drawingSvg(d, s)), `${title(d)}.png`)) },
    list.length > 0 && { label: doc ? msg('export.desenhoEmSvg') : msg('export.vetorSvg'), icon: 'shapes', run: which(async (d, s) => save(new Blob([drawingSvg(d, s, false)], { type: 'image/svg+xml' }), `${title(d)}.svg`)) },
    { label: msg('export.copiaParaONotesJson'), icon: 'archive', line: true, run: () => void editor.flush().then(() => saveCopy([editor.page.id], null, name)).catch(() => toast(msg('export.naoFoiPossivelExportarEsta'))) },
  ], { from, label: msg('export.exportar') });
}

/** A text of the student's becomes a page. What it carries that could run is not read: only words and their shape. */
export async function importText(file: File, folder: string | null): Promise<Page | null> {
  if (file.size > LIMITS.doc) { toast(msg('export.eGrandeDemaisParaUma', { name: file.name })); return null; }
  const source = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (source.includes('\u0000')) { toast(msg('export.naoEUmArquivoDe', { name: file.name })); return null; }
  const kind = /\.html?$/i.test(file.name) ? 'html' : /\.(md|markdown)$/i.test(file.name) ? 'md' : 'txt';
  let title = file.name.replace(/\.[^.]+$/, '').slice(0, LIMITS.title);
  let nodes;
  if (kind === 'html') {
    const read = new DOMParser().parseFromString(source, 'text/html');
    title = (read.title.trim() || title).slice(0, LIMITS.title);
    nodes = fromHtml(read.body);
  } else nodes = kind === 'md' ? fromMarkdown(source, true) : fromPlain(source);
  // The first title of the file is the title of the page.
  const first = nodes[0];
  if (kind !== 'txt' && first?.type === 'heading' && first.content?.length) { const words = first.content.map((n) => n.text ?? '').join('').trim(); if (words && words.length <= LIMITS.title && (kind === 'md' || words === title)) { title = words; nodes.shift(); } }
  const saved = await (await library).save(newPage({ title, folder }), { kind: 'document', doc: docOf(nodes) });
  if (saved.result !== 'saved') { toast(msg('export.naoPodeSerLido', { name: file.name })); return null; }
  changed({ page: saved.page.id });
  return saved.page;
}
