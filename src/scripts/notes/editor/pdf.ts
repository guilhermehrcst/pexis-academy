// The block of a PDF. The file is never changed: what is written on it, highlighted and commented is kept apart, page
// by page, in the measures of the page, so it falls on the same place at any size. Only the pages in sight are drawn.
import type { Box, Mark } from '../../../lib/notes/ink/types.ts';
import { union } from '../../../lib/notes/ink/geometry.ts';
import { newId, PALETTE } from '../../../lib/notes/model.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import type { InkStore, MarkStore } from '../ink/store.ts';
import type { Hand } from '../ink/pages.ts';
import { INK_NAMES } from '../ink/tools.ts';
import { InkView } from '../ink/view.ts';
import { library, toast } from '../store.ts';
import { downloadFile, type MakeBlock } from './blocks.ts';
import { button, menu, pop, type Pop } from './pop.ts';
import { findWords, readPage, type PageText, type Place } from '../../../lib/notes/pdf-find.ts';
import type { PDFDocumentProxy } from './pdfjs.ts';
import { msg } from '../../../i18n/words/editor.ts';

type Mode = 'read' | 'ink' | 'comment';
const MARKS = [...PALETTE, 'yellow', 'green', 'blue', 'red', 'purple'];
const MAX_PIXELS = 10_000_000;
interface Sheet { n: number; el: HTMLElement; w: number; h: number; /** The pieces of its text, while it is drawn. */ parts: readonly HTMLElement[] | null; drop: (() => void) | null; draw: (() => void) | null }

export const pdfBlock = (ink: InkStore, marks: MarkStore, hand: Hand): MakeBlock => (node) => {
  const { file, name, surface } = node.attrs as { file: string; name: string; surface: string };
  let mode: Mode = 'read';
  let zoom = 1;
  let doc: PDFDocumentProxy | null = null;
  let close: (() => Promise<void>) | null = null;
  let gone = false;
  let sheets: Sheet[] = [];
  let kit: typeof import('./pdfjs.ts') | null = null;

  const pages = h('div', { class: 'pdf-pages' });
  const scroller = h('div', { class: 'pdf-scroll', tabindex: '0', role: 'region', 'aria-label': `PDF ${name}` }, pages);
  const at = h('input', { type: 'text', inputmode: 'numeric', value: '1', 'aria-label': msg('pdf.pagina') });
  const of = h('span', {}, '');
  const shown = h('output', { 'aria-label': msg('pdf.ampliacao') }, '100%');
  const modes = ([['read', msg('pdf.lerEDestacar'), 'text'], ['ink', msg('pdf.escrever'), 'pen'], ['comment', msg('pdf.comentar'), 'comment']] as const).map(([m, label, sign]) => { const b = button(label, sign, () => setMode(m)); b.dataset['mode'] = m; return b; });
  const seek = button(msg('pdf.search'), 'search', () => search(!!finder.hidden));
  const book = button(msg('pdf.bookmarks'), 'bookmark', () => void bookmarks());
  seek.setAttribute('aria-expanded', 'false');
  const bar = h('div', { class: 'pdf-bar', role: 'toolbar', 'aria-label': 'PDF' }, ...modes, h('label', { class: 'pdf-at' }, at, of), h('span', { class: 'nt-row' }, button(msg('pdf.diminuir'), 'minus', () => rescale(1 / 1.25)), shown, button(msg('pdf.ampliar'), 'plus', () => rescale(1.25)), seek, book, button(msg('pdf.baixarOOriginal'), 'export', () => void library.then((l) => l.file(file)).then((f) => { if (f) downloadFile(f); else toast(msg('blocks.esteArquivoNaoEstaNeste')); }))));
  const asked = h('input', { type: 'search', 'aria-label': msg('pdf.search'), placeholder: msg('pdf.search'), autocomplete: 'off', enterkeyhint: 'search' });
  const answer = h('output', { class: 'pdf-count' });
  const finder = h('div', { class: 'pdf-find', role: 'search', hidden: true }, asked, answer, button(msg('pdf.previous'), 'up', () => step(-1)), button(msg('pdf.next'), 'down', () => step(1)), button(msg('pdf.searchClose'), 'close', () => search(false)));
  const state = h('p', { class: 'pdf-state', role: 'status' }, msg('pdf.abrindoOPdf'));
  const dom = h('div', { class: 'ed-pdf', 'data-mode': mode }, h('p', { class: 'pdf-name' }, icon('file'), h('strong', {}, name)), state);

  function setMode(next: Mode): void {
    if ((mode === 'ink') !== (next === 'ink')) hand.need(next === 'ink' ? 1 : -1);
    if (mode === 'ink' && next !== 'ink') hand.wake(null);
    mode = next;
    dom.dataset['mode'] = mode;
    for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset['mode'] === mode));
    choice?.close();
  }

  /* ---- Size and place. */
  let settle = 0;
  const scale = (s: Sheet) => s.el.clientWidth / s.w;
  function rescale(by: number, x = scroller.clientWidth / 2, y = scroller.clientHeight / 2): void {
    const next = Math.max(0.5, Math.min(4, zoom * by));
    const real = next / zoom;
    if (real === 1) return;
    zoom = next;
    dom.dataset['zooming'] = '';
    pages.style.setProperty('--zoom', String(zoom));
    shown.textContent = `${Math.round(zoom * 100)}%`;
    scroller.scrollLeft = (scroller.scrollLeft + x) * real - x;
    scroller.scrollTop = (scroller.scrollTop + y) * real - y;
    clearTimeout(settle);
    settle = window.setTimeout(again, 160);
  }
  const again = () => { delete dom.dataset['zooming']; for (const s of sheets) s.draw?.(); };
  const sized = new ResizeObserver(() => { clearTimeout(settle); settle = window.setTimeout(again, 160); });
  scroller.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); const r = scroller.getBoundingClientRect(); rescale(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top); } }, { passive: false });
  const here = (): number => { const middle = scroller.scrollTop + scroller.clientHeight / 3; return (sheets.findLast((s) => s.el.offsetTop <= middle) ?? sheets[0])?.n ?? 1; };
  scroller.addEventListener('scroll', () => { if (document.activeElement !== at) at.value = String(here()); }, { passive: true });
  const goTo = () => { const n = Math.max(1, Math.min(sheets.length, Math.round(Number(at.value)) || 1)); at.value = String(n); scroller.scrollTop = sheets[n - 1]!.el.offsetTop - 8; };
  /* ---- Where one stopped: kept in this browser, not in the page, so opening a book changes nothing of what was written. */
  const PLACE = `reading:${surface}`;
  let keeping = 0;
  scroller.addEventListener('scroll', () => { clearTimeout(keeping); keeping = window.setTimeout(() => { void library.then((l) => l.setPref(PLACE, here())).catch(() => {}); }, 600); }, { passive: true });

  /* ---- Words. The text of the book is read once, the first time something is asked. */
  let texts: Promise<PageText[]> | null = null;
  let places: Place[] = [];
  let now = -1;
  let turn = 0;
  function search(open: boolean): void {
    finder.hidden = !open;
    seek.setAttribute('aria-expanded', String(open));
    if (open) { asked.focus({ preventScroll: true }); asked.select(); return; }
    turn++;
    places = [];
    now = -1;
    answer.textContent = '';
    for (const s of sheets) light(s);
    scroller.focus({ preventScroll: true });
  }
  async function look(): Promise<void> {
    const mine = ++turn;
    const words = asked.value;
    answer.textContent = words.trim() ? msg('pdf.searching') : '';
    texts ??= (async () => { const out: PageText[] = []; for (const s of sheets) { if (gone) break; out.push(readPage((await (await doc!.getPage(s.n)).getTextContent()).items.filter((i) => 'str' in i))); } return out; })();
    const all = await texts.catch(() => null);
    if (gone || mine !== turn) return;
    places = all ? findWords(all, words) : [];
    // From the page one is on, not from the start of the book.
    now = places.length ? Math.max(0, places.findIndex((p) => p.page + 1 >= here())) : -1;
    if (!places.length) { answer.textContent = !words.trim() ? '' : all?.some((p) => p.text.trim()) ? msg('pdf.searchNone') : msg('pdf.noText'); for (const s of sheets) light(s); return; }
    show();
  }
  const step = (by: number): void => { if (places.length) { now = (now + by + places.length) % places.length; show(); } else void look(); };
  function show(): void {
    answer.textContent = msg('pdf.searchCount', { n: now + 1, total: places.length });
    const s = sheets[places[now]!.page]!;
    for (const x of sheets) if (x.parts) light(x);
    if (s.parts) bring(s); else scroller.scrollTop = s.el.offsetTop - 8;
  }
  const bring = (s: Sheet): void => { const el = s.el.querySelector<HTMLElement>('.pdf-found[data-now]'); if (el) scroller.scrollTop = s.el.offsetTop + el.offsetTop - scroller.clientHeight / 3; };
  /** The places of one page, over its letters. */
  function light(s: Sheet): void {
    s.el.querySelectorAll('.pdf-found').forEach((x) => x.remove());
    if (!s.parts || finder.hidden) return;
    const page = s.el.getBoundingClientRect();
    for (const [i, p] of places.entries()) {
      if (p.page !== s.n - 1) continue;
      const [a, b] = [s.parts[p.from[0]]?.firstChild, s.parts[p.to[0]]?.firstChild];
      if (!a || !b) continue;
      const range = document.createRange();
      range.setStart(a, Math.min(p.from[1], a.nodeValue?.length ?? 0));
      range.setEnd(b, Math.min(p.to[1], b.nodeValue?.length ?? 0));
      for (const r of range.getClientRects()) if (r.width >= 1) s.el.append(h('i', { class: 'pdf-found', 'data-now': i === now ? '' : null, style: `left:${((r.left - page.left) / page.width) * 100}%;top:${((r.top - page.top) / page.height) * 100}%;width:${(r.width / page.width) * 100}%;height:${(r.height / page.height) * 100}%` }));
    }
  }
  let typed = 0;
  asked.addEventListener('input', () => { clearTimeout(typed); typed = window.setTimeout(() => void look(), 250); });
  asked.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(typed); if (places.length) step(e.shiftKey ? -1 : 1); else void look(); } });
  dom.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !finder.hidden && finder.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); search(false); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f' && doc) { e.preventDefault(); e.stopPropagation(); search(true); }
  });

  /* ---- Bookmarks: a mark laid over the page like the others, so it goes with the page in a copy. */
  async function bookmarks(): Promise<void> {
    const n = here();
    await Promise.all(sheets.map((s) => marks.ready(`${surface}-p${s.n}`)));
    if (gone) return;
    const of = (page: number) => marks.strokes(`${surface}-p${page}`).filter((m) => m.kind === 'bookmark');
    const mine = of(n);
    menu([
      mine.length ? { label: msg('pdf.bookmarkDrop', { n }), icon: 'trash', run: () => marks.change(`${surface}-p${n}`, mine, []) }
        : { label: msg('pdf.bookmarkAdd', { n }), icon: 'plus', run: () => { const s = sheets[n - 1]!; const m = mark(s, { kind: 'bookmark', color: 'red', boxes: [[0, 0, 1, 1]] }); marks.change(m.surface, [], [m]); } },
      ...sheets.filter((s) => of(s.n).length).map((s, i) => ({ label: msg('pdf.pagina2', { n: s.n }), icon: 'bookmark' as const, line: i === 0, run: () => { scroller.scrollTop = s.el.offsetTop - 8; } })),
    ], { from: book, label: msg('pdf.bookmarks') });
  }
  at.addEventListener('change', goTo);
  at.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goTo(); } });

  /* ---- One page, while it is near. */
  async function fill(s: Sheet): Promise<void> {
    let live = true;
    let task: { cancel(): void; promise: Promise<unknown> } | null = null;
    const id = `${surface}-p${s.n}`;
    const canvas = h('canvas', { role: 'img', 'aria-label': msg('pdf.pagina2', { n: s.n }) });
    const words = h('div', { class: 'pdf-text' });
    const over = h('div', { class: 'pdf-marks' });
    const view = new InkView({
      store: ink, surface: id, label: msg('pdf.paginaEscritaAMao', { n: s.n }), look: { paper: 'plain', spacing: 32, tone: 'light' }, size: { width: s.w, height: s.h }, ...hand.options(),
      gesture: (g) => { const r = scroller.getBoundingClientRect(); if (Math.abs(g.scale - 1) > 1e-4) rescale(g.scale, g.x - r.left, g.y - r.top); scroller.scrollBy(-g.dx, -g.dy); },
    });
    hand.add(view, () => toast(msg('pdf.aquiOPapelEA')));
    const stop = marks.watch(id, () => drawMarks());
    void marks.ready(id).then(() => { if (live) drawMarks(); });
    s.el.replaceChildren(canvas, words, over, view.el);
    s.drop = () => { live = false; s.drop = s.draw = null; s.parts = null; stop(); task?.cancel(); hand.drop(view); canvas.width = 0; s.el.replaceChildren(); };

    function drawMarks(): void {
      over.replaceChildren(...marks.strokes(id).flatMap((m) => {
        const open = (e: Event) => { e.stopPropagation(); editMark(m, e.currentTarget as HTMLElement); };
        const place = (b: Box) => `left:${(b[0] / s.w) * 100}%;top:${(b[1] / s.h) * 100}%;width:${((b[2] - b[0]) / s.w) * 100}%;height:${((b[3] - b[1]) / s.h) * 100}%;--c:var(--${m.kind === 'comment' ? 'pen' : 'mark'}-${m.color === 'ink' ? 'grey' : m.color})`;
        if (m.kind === 'comment') return [h('button', { type: 'button', class: 'pdf-pin', style: place(m.boxes[0]!), 'aria-label': msg('pdf.comentario', { n: m.text.slice(0, 80) || 'vazio' }), onclick: open }, icon('comment'))];
        if (m.kind === 'bookmark') return [h('i', { class: 'pdf-ribbon', role: 'img', 'aria-label': msg('pdf.bookmark') })];
        const last = union(m.boxes)!;
        return [...m.boxes.map((b) => h('i', { class: 'pdf-light', style: place(b) })), h('button', { type: 'button', class: 'pdf-grab', style: `left:${(last[2] / s.w) * 100}%;top:${(last[1] / s.h) * 100}%`, 'aria-label': m.text ? msg('pdf.destaqueComComentario', { n: m.text.slice(0, 80) }) : msg('pdf.destaqueOpcoes'), onclick: open }, icon(m.text ? 'comment' : 'dots'))];
      }));
    }
    const page = await doc!.getPage(s.n);
    if (!live) return;
    const natural = page.getViewport({ scale: 1 });
    if (Math.abs(natural.width - s.w) > 0.5 || Math.abs(natural.height - s.h) > 0.5) { [s.w, s.h] = [natural.width, natural.height]; frame(s); view.setSize({ width: s.w, height: s.h }); drawMarks(); }
    s.draw = () => {
      const k = Math.min(scale(s) * (devicePixelRatio || 1), Math.sqrt(MAX_PIXELS / (s.w * s.h)));
      if (!live || !k || Math.abs(canvas.width - Math.floor(s.w * k)) < 2) { view.fit(); s.el.style.setProperty('--total-scale-factor', String(scale(s))); return; }
      task?.cancel();
      const viewport = page.getViewport({ scale: k });
      // On another canvas, shown when it is ready: a page never goes blank while it is drawn larger.
      const fresh = document.createElement('canvas');
      [fresh.width, fresh.height] = [Math.floor(viewport.width), Math.floor(viewport.height)];
      const mine = page.render({ canvas: fresh, viewport });
      task = mine;
      mine.promise.then(() => { if (!live || task !== mine) return; [canvas.width, canvas.height] = [fresh.width, fresh.height]; canvas.getContext('2d')!.drawImage(fresh, 0, 0); fresh.width = 0; s.el.dataset['drawn'] = ''; }, () => { /* another size was asked for, or the page left */ });
      s.el.style.setProperty('--total-scale-factor', String(scale(s)));
      view.fit();
    };
    s.draw();
    const layer = new kit!.TextLayer({ textContentSource: page.streamTextContent(), container: words, viewport: natural });
    await layer.render().catch(() => {});
    if (!live) return;
    s.parts = layer.textDivs;
    if (places.length) { light(s); if (places[now]?.page === s.n - 1) bring(s); }
  }
  const frame = (s: Sheet) => { s.el.style.aspectRatio = `${s.w} / ${s.h}`; };

  /* ---- Highlights and comments. */
  let choice: Pop | null = null;
  const sheetOf = (el: Node | null) => sheets.find((s) => s.el.contains(el));
  /** The lines of the selection, in the measures of the page: boxes of the same line become one. */
  function selected(): { s: Sheet; boxes: Box[]; rect: DOMRect } | null {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    const s = sheetOf(range.startContainer);
    if (!s) return null;
    const page = s.el.getBoundingClientRect();
    const k = s.w / page.width;
    const boxes: [number, number, number, number][] = [];
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 2 || r.top >= page.bottom || r.bottom <= page.top || r.width > page.width * 0.99) continue;
      const b: [number, number, number, number] = [(r.left - page.left) * k, (r.top - page.top) * k, (r.right - page.left) * k, (r.bottom - page.top) * k];
      const same = boxes.find((o) => Math.min(o[3], b[3]) - Math.max(o[1], b[1]) > Math.min(o[3] - o[1], b[3] - b[1]) * 0.6 && b[0] - o[2] < 12 && o[0] - b[2] < 12);
      if (same) { same[0] = Math.min(same[0], b[0]); same[1] = Math.min(same[1], b[1]); same[2] = Math.max(same[2], b[2]); same[3] = Math.max(same[3], b[3]); } else boxes.push(b);
    }
    return boxes.length ? { s, boxes: boxes.slice(0, 500), rect: range.getBoundingClientRect() } : null;
  }
  const mark = (s: Sheet, over: Partial<Mark>): Mark => ({ id: newId(), surface: `${surface}-p${s.n}`, kind: 'highlight', color: 'yellow', boxes: [], text: '', at: Date.now(), ...over });
  const colors = (now: string | null, pick: (c: string) => void) => h('div', { class: 'ink-colors', role: 'group', 'aria-label': msg('pdf.cor') }, ...MARKS.map((c) => h('button', { type: 'button', 'aria-label': msg('pdf.destacarEm', { n: INK_NAMES[c]!.toLowerCase() }), 'aria-pressed': String(c === now), style: `--c:var(--mark-${c})`, onclick: () => pick(c) })));
  const offer = () => {
    if (mode !== 'read') return;
    const got = selected();
    if (!got) return;
    const add = (color: string) => { const m = mark(got.s, { color, boxes: got.boxes }); marks.change(m.surface, [], [m]); getSelection()?.removeAllRanges(); choice?.close(); };
    choice = pop([colors(null, add)], { label: msg('pdf.destacar'), box: () => got.rect, above: true, class: 'pdf-choice', onclose: () => { choice = null; } });
  };
  pages.addEventListener('pointerup', () => setTimeout(offer, 10));
  pages.addEventListener('keyup', (e) => { if (e.shiftKey || e.key === 'Shift') offer(); });
  pages.addEventListener('click', (e) => {
    if (mode !== 'comment' || (e.target as Element).closest('button')) return;
    const s = sheetOf(e.target as Node);
    if (!s) return;
    const r = s.el.getBoundingClientRect();
    const k = s.w / r.width;
    const [x, y] = [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
    editMark(mark(s, { kind: 'comment', color: 'blue', boxes: [[x, y, x + 1, y + 1]] }), null, new DOMRect(e.clientX, e.clientY, 1, 1));
  });
  function editMark(m: Mark, from: HTMLElement | null, spot?: DOMRect): void {
    const isNew = !marks.strokes(m.surface).some((x) => x.id === m.id);
    const text = h('textarea', { rows: '3', maxlength: '5000', 'aria-label': msg('pdf.comentario2'), placeholder: msg('pdf.escrevaUmComentario') }) as HTMLTextAreaElement;
    text.value = m.text;
    let now = m;
    let removed = false;
    const put = (next: Mark) => { const was = now; now = next; marks.change(m.surface, isNew && was === m ? [] : [was], [next]); };
    const box = spot ?? from!.getBoundingClientRect();
    const p = pop([
      m.kind === 'highlight' ? colors(m.color, (color) => { put({ ...now, color }); p.close(); }) : null, text,
      h('div', { class: 'nt-row' }, h('button', { type: 'button', class: 'nt-btn', onclick: () => p.close() }, msg('formula.pronto')), isNew ? null : button(msg('document.apagar'), 'trash', () => { removed = true; marks.change(m.surface, [now], []); p.close(); })),
    ], { label: m.kind === 'comment' ? msg('pdf.comentario2') : msg('pdf.destaque'), box: () => box, class: 'pdf-edit', onclose: () => { if (!removed && text.value.trim() !== now.text) put({ ...now, text: text.value.trim() }); } });
    if (m.kind === 'comment') text.focus({ preventScroll: true });
  }

  /* ---- Opening. */
  const near = new IntersectionObserver((list) => { for (const e of list) { const s = sheets.find((x) => x.el === e.target); if (!s) continue; if (e.isIntersecting) { if (!s.drop) void fill(s).catch(() => {}); } else s.drop?.(); } }, { root: scroller, rootMargin: '80% 0px' });
  const ask = (again: boolean): Promise<string> => new Promise((done) => {
    const field = h('input', { type: 'password', 'aria-label': msg('pdf.senhaDoPdf'), autocomplete: 'off' });
    state.replaceChildren(again ? `${msg('pdf.wrongPassword')} ` : `${msg('pdf.asksPassword')} `, field, h('button', { type: 'button', class: 'nt-btn', onclick: () => done(field.value) }, msg('pdf.abrir')));
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(field.value); } });
  });
  async function start(): Promise<void> {
    const stored = await (await library).file(file);
    if (!stored) { state.textContent = msg('pdf.oArquivoDestePdfNao'); return; }
    kit = await import('./pdfjs.ts');
    if (gone) return;
    const opened = kit.openPdf(stored.data, ask);
    close = () => opened.close();
    doc = await opened.ready;
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    if (gone) return;
    sheets = Array.from({ length: doc.numPages }, (_, i) => ({ n: i + 1, el: h('section', { class: 'pdf-page', 'data-tone': 'light', 'aria-label': msg('pdf.pagina2', { n: i + 1 }) }), w: first.width, h: first.height, parts: null, drop: null, draw: null }));
    sheets.forEach(frame);
    pages.append(...sheets.map((s) => s.el));
    of.textContent = msg('pdf.de', { numPages: doc.numPages });
    state.replaceWith(bar, finder, scroller);
    setMode('read');
    const last = await (await library).pref<number>(PLACE).catch(() => 1);
    if (gone) return;
    if (typeof last === 'number' && last > 1 && last <= sheets.length) { scroller.scrollTop = sheets[last - 1]!.el.offsetTop - 8; at.value = String(last); }
    for (const s of sheets) near.observe(s.el);
    sized.observe(scroller);
  }
  // Only when it comes near: a page with five books opens none until it is scrolled to.
  const waiting = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) { waiting.disconnect(); start().catch((e: unknown) => { if (!gone) state.replaceChildren(`${msg(e instanceof Error && /password/i.test(e.message) ? 'pdf.locked' : 'pdf.unreadable')} `, button(msg('pdf.baixarOOriginal'), 'export', () => void library.then((l) => l.file(file)).then((f) => { if (f) downloadFile(f); }))); }); } }, { rootMargin: '600px' });
  waiting.observe(dom);
  return {
    dom, update: (next) => next.type === node.type && next.attrs['file'] === file && next.attrs['surface'] === surface,
    stopEvent: () => true, ignoreMutation: () => true,
    destroy() { gone = true; if (mode === 'ink') hand.need(-1); waiting.disconnect(); near.disconnect(); sized.disconnect(); clearTimeout(settle); clearTimeout(typed); clearTimeout(keeping); choice?.close(); for (const s of sheets) s.drop?.(); void close?.().catch(() => {}); },
  };
};
