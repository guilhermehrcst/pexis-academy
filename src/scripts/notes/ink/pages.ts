// Where handwriting lives: a block in a document, the sheets of a notebook, a board without edges.
import { LIMITS, newId, newSheet, type Content, type Sheet } from '../../../lib/notes/model.ts';
import type { Stroke } from '../../../lib/notes/ink/types.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { toast } from '../store.ts';
import type { MakeBlock } from '../editor/blocks.ts';
import { button, menu } from '../editor/pop.ts';
import type { Timeline } from '../editor/timeline.ts';
import { askLook, inkBar } from './bar.ts';
import { fresh, type InkStore } from './store.ts';
import { InkView, type Gesture, type InkOptions, type Look } from './view.ts';
import { msg } from '../../../i18n/words/editor.ts';

/** The width of a block of handwriting, in units, whatever its width on screen: it turns with the tablet and stays. */
export const BLOCK_WIDTH = 800;

/** One surface has the hand at a time, and the tools are of that one. They are on screen from the moment the page
 *  has where to write: appearing under a pen, they would push away what it is writing on. */
export class Hand {
  view: InkView | null = null;
  private readonly looks = new WeakMap<InkView, (from: HTMLElement) => void>();
  private readonly views = new Set<InkView>();
  private readonly bar;
  readonly el: HTMLElement;
  private readonly always: boolean;
  constructor(always: boolean) {
    this.always = always;
    this.bar = inkBar({ view: () => this.view, look: (from) => { if (this.view) this.looks.get(this.view)?.(from); } });
    this.el = h('div', { class: 'ink-dock', hidden: !always }, this.bar.el);
    if (!always) document.addEventListener('pointerdown', this.outside, true);
  }
  private readonly outside = (e: Event) => { if (this.view && !(e.target as Element).closest?.('.ink, .ink-dock, .ed-pop, .nb-tools, .ed-inkgrip, .nt-toast')) this.wake(null); };
  private needs = 0;
  /** Something on the page is for writing on, or no longer is. */
  need(by: 1 | -1): void { this.needs += by; if (!this.always) this.el.hidden = this.needs <= 0; }
  add(view: InkView, look: (from: HTMLElement) => void): void { this.views.add(view); this.looks.set(view, look); if (this.always && !this.view) this.wake(view); }
  drop(view: InkView): void { this.views.delete(view); if (this.view === view) this.wake(this.always ? [...this.views][0] ?? null : null); view.destroy(); }
  wake(view: InkView | null): void {
    const was = this.view;
    this.view = view;
    if (was && was !== view) was.woke();
    view?.woke();
  }
  options(): Pick<InkOptions, 'activate' | 'isActive'> { return { activate: (v) => this.wake(v), isActive: (v) => this.view === v }; }
  destroy(): void { document.removeEventListener('pointerdown', this.outside, true); this.bar.destroy(); for (const v of this.views) v.destroy(); }
}
/** What scrolls the page a surface is in. */
export const frameOf = (el: HTMLElement): Element => { for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p; return document.scrollingElement!; };

/* ---- A block in a document. */
export const inkBlock = (store: InkStore, hand: Hand): MakeBlock => (first, view, pos) => {
  let node = first;
  const look = (): Look => ({ paper: node.attrs['paper'], spacing: node.attrs['spacing'], tone: node.attrs['tone'] });
  const setLook = (l: Look) => { const p = pos(); if (p !== undefined) view.dispatch(view.state.tr.setNodeMarkup(p, null, { ...node.attrs, ...l })); };
  const resize = (height: number, quiet = false) => { const p = pos(); const to = Math.round(Math.max(80, Math.min(6000, height))); if (p !== undefined && to !== node.attrs['height']) view.dispatch(view.state.tr.setNodeAttribute(p, 'height', to).setMeta('addToHistory', !quiet)); };
  const ink = new InkView({
    store, surface: node.attrs['surface'], label: node.attrs['use'] === 'draw' ? msg('open.desenho') : msg('open.escritaAMao'), look: look(), size: { width: BLOCK_WIDTH, height: node.attrs['height'] }, ...hand.options(),
    gesture: (g) => frameOf(dom).scrollBy(0, -g.dy),
    // Writing never reaches the bottom: the paper goes on.
    wrote: (box) => { if (node.attrs['use'] === 'write' && box[3] > node.attrs['height'] - 48) resize(Math.max(box[3] + 160, node.attrs['height'] + 128), true); },
  });
  const grip = h('button', { type: 'button', class: 'ed-inkgrip', 'aria-label': msg('pages.alturaDaAreaArrasteOu') });
  const dom = h('div', { class: 'ed-ink', 'data-use': node.attrs['use'] }, ink.el, grip);
  const show = () => { ink.el.style.aspectRatio = `${BLOCK_WIDTH} / ${node.attrs['height']}`; ink.setSize({ width: BLOCK_WIDTH, height: node.attrs['height'] }); };
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const [y, was, scale] = [e.clientY, node.attrs['height'] as number, BLOCK_WIDTH / ink.el.clientWidth];
    let to = was;
    const move = (m: PointerEvent) => { to = Math.max(80, was + (m.clientY - y) * scale); ink.setSize({ width: BLOCK_WIDTH, height: to }); ink.el.style.aspectRatio = `${BLOCK_WIDTH} / ${to}`; };
    const end = (u: PointerEvent) => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end); if (u.type === 'pointerup') resize(to); show(); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  });
  grip.addEventListener('keydown', (e) => { const by = { ArrowDown: 32, ArrowUp: -32 }[e.key]; if (by) { e.preventDefault(); resize(node.attrs['height'] + by); } });
  show();
  hand.add(ink, (from) => askLook(from, look, setLook));
  hand.need(1);
  return {
    dom,
    update(next) { if (next.type !== node.type || next.attrs['surface'] !== node.attrs['surface'] || next.attrs['use'] !== node.attrs['use']) return false; node = next; show(); ink.setLook(look()); return true; },
    stopEvent: () => true, ignoreMutation: () => true,
    destroy: () => { hand.need(-1); hand.drop(ink); },
  };
};

export interface Surfaces { el: HTMLElement; content(): Content; blank(): boolean; replace(content: Content): void; focus(): void; destroy(): void }

/* ---- A notebook: sheets of paper, one under the other. */
export function notebook(first: Sheet[], store: InkStore, hand: Hand, timeline: Timeline, changed: () => void): Surfaces {
  let sheets = first;
  let zoom = 1;
  const views = new Map<string, { row: HTMLElement; view: InkView; name: HTMLElement }>();
  const list = h('div', { class: 'book-sheets' });
  const shown = h('output', { 'aria-label': msg('pdf.ampliacao') });
  const el = h('div', { class: 'book' }, list,
    h('button', { type: 'button', class: 'nt-btn nt-quiet book-add', onclick: () => insert(sheets.length) }, icon('plus'), msg('pages.adicionarFolha')));
  const zooms = h('div', { class: 'ink-zoom', role: 'group', 'aria-label': msg('pdf.ampliacao') }, button(msg('pdf.diminuir'), 'minus', () => rescale(1 / 1.25)), shown, button(msg('pdf.ampliar'), 'plus', () => rescale(1.25)));
  el.append(zooms);

  /** A step that can be undone, like any stroke. */
  const change = (next: Sheet[]) => { const was = sheets; const set = (to: Sheet[]) => { sheets = to; draw(); changed(); }; set(next); timeline.record({ undo: () => set(was), redo: () => set(next) }); };
  const insert = (at: number) => {
    if (sheets.length >= LIMITS.sheets) { toast(msg('pages.umCadernoTemAteFolhas', { sheets: LIMITS.sheets })); return; }
    const like = sheets[Math.max(0, at - 1)]!;
    const made = newSheet({ paper: like.paper, spacing: like.spacing, tone: like.tone, width: like.width, height: like.height });
    store.start(made.surface);
    change([...sheets.slice(0, at), made, ...sheets.slice(at)]);
    const { row, view } = views.get(made.surface)!;
    row.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    hand.wake(view);
  };
  const copy = async (i: number) => {
    const from = sheets[i]!;
    await store.ready(from.surface);
    const to = { ...from, surface: newId() };
    store.start(to.surface);
    const strokes: Stroke[] = fresh(store.strokes(from.surface), to.surface, 1);
    change([...sheets.slice(0, i + 1), to, ...sheets.slice(i + 1)]);
    store.change(to.surface, [], strokes);
  };
  const look = (surface: string) => (from: HTMLElement) => {
    const at = () => sheets.find((s) => s.surface === surface)!;
    askLook(from, () => at(), (l) => change(sheets.map((s) => (s.surface === surface ? { ...s, ...l } : s))), [
      h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => { const { paper, spacing, tone } = at(); change(sheets.map((s) => ({ ...s, paper, spacing, tone }))); toast(msg('pages.papelUsadoEmTodasAs')); } }, msg('pages.usarEmTodasAsFolhas'))]);
  };
  function make(s: Sheet) {
    const view = new InkView({ store, surface: s.surface, label: msg('pages.folha'), look: s, size: s, always: true, ...hand.options(), gesture: pinch });
    const name = h('span', {});
    const more: HTMLButtonElement = button(msg('pages.opcoesDaFolha'), 'dots', () => {
      const i = sheets.findIndex((x) => x.surface === s.surface);
      const swap = (j: number) => { const next = [...sheets]; [next[i], next[j]] = [next[j]!, next[i]!]; change(next); };
      menu([
        { label: msg('pages.papel'), icon: 'table', run: () => look(s.surface)(more) },
        { label: msg('pages.folhaNovaDepoisDesta'), icon: 'plus', run: () => insert(i + 1) },
        { label: msg('document.duplicar'), icon: 'copy', run: () => void copy(i) },
        { label: msg('document.moverParaCima'), icon: 'up', disabled: i === 0, run: () => swap(i - 1) },
        { label: msg('document.moverParaBaixo'), icon: 'down', disabled: i === sheets.length - 1, run: () => swap(i + 1) },
        { label: msg('pages.apagarFolha'), icon: 'trash', danger: true, line: true, disabled: sheets.length === 1, run: () => { change(sheets.filter((x) => x.surface !== s.surface)); toast(msg('pages.folhaApagada'), { label: msg('document.desfazer'), run: () => timeline.undo() }); } },
      ], { from: more, label: msg('pages.folha') });
    }, { 'aria-haspopup': 'menu' });
    const row = h('section', { class: 'book-sheet' }, h('header', {}, name, more), view.el);
    hand.add(view, look(s.surface));
    return { row, view, name };
  }
  function draw(): void {
    for (const [id, v] of views) if (!sheets.some((s) => s.surface === id)) { hand.drop(v.view); v.row.remove(); views.delete(id); }
    sheets.forEach((s, i) => {
      let v = views.get(s.surface);
      if (!v) { v = make(s); views.set(s.surface, v); }
      v.view.setLook(s);
      v.view.el.style.aspectRatio = `${s.width} / ${s.height}`;
      v.name.textContent = msg('pages.folhaDe', { n: i + 1, count: sheets.length });
      v.row.setAttribute('aria-label', msg('pages.folhaDe', { n: i + 1, count: sheets.length }));
      v.view.el.setAttribute('aria-label', msg('pages.folhaEscritaAMao', { n: i + 1 }));
      if (list.children[i] !== v.row) list.insertBefore(v.row, list.children[i] ?? null);
    });
    show();
  }
  const show = () => { el.style.setProperty('--zoom', String(zoom)); shown.textContent = `${Math.round(zoom * 100)}%`; };
  let settle = 0;
  /** Larger or smaller around a point of the screen, which stays where it is. */
  function rescale(scale: number, x = innerWidth / 2, y = innerHeight / 2): void {
    const next = Math.max(0.5, Math.min(3, zoom * scale));
    const box = list.getBoundingClientRect();
    const real = next / zoom;
    if (real === 1) return;
    zoom = next;
    // While it changes, the pictures are stretched; they are drawn again when it stops.
    el.dataset['zooming'] = '';
    show();
    const now = list.getBoundingClientRect();
    list.scrollLeft += (x - box.left + list.scrollLeft) * (real - 1);
    frameOf(el).scrollBy(0, (y - box.top) * (now.height / box.height - 1));
    clearTimeout(settle);
    settle = window.setTimeout(() => { delete el.dataset['zooming']; for (const v of views.values()) v.view.fit(); }, 140);
  }
  function pinch(g: Gesture): void { if (Math.abs(g.scale - 1) > 1e-4) rescale(g.scale, g.x, g.y); list.scrollLeft -= g.dx; frameOf(el).scrollBy(0, -g.dy); }
  draw();
  return {
    el, content: () => ({ kind: 'notebook', sheets }), blank: () => sheets.length === 1 && !store.any,
    replace: (c) => { if (c.kind === 'notebook') { sheets = c.sheets; draw(); } },
    focus: () => views.get(sheets[0]!.surface)?.view.el.focus({ preventScroll: true }),
    destroy: () => clearTimeout(settle),
  };
}

/* ---- A board: one surface without edges. */
export function board(first: Extract<Content, { kind: 'board' }>, store: InkStore, hand: Hand, timeline: Timeline, changed: () => void): Surfaces {
  let now = first;
  let view!: InkView;
  const shown = h('output', { 'aria-label': msg('pdf.ampliacao') });
  const zooms = h('div', { class: 'ink-zoom', role: 'group', 'aria-label': msg('pdf.ampliacao') }, button(msg('pdf.diminuir'), 'minus', () => view.zoom(1 / 1.25)), shown, button(msg('pdf.ampliar'), 'plus', () => view.zoom(1.25)), button(msg('pages.verTudo'), 'full', () => view.whole()));
  const el = h('div', { class: 'board' }, zooms);
  const set = (next: typeof now) => { now = next; view.setLook(now); changed(); };
  const make = () => {
    view = new InkView({ store, surface: now.surface, label: msg('pages.quadroLivre'), look: now, always: true, ...hand.options(), camera: () => { shown.textContent = `${Math.round(view.camera.z * 100)}%`; } });
    hand.add(view, (from) => askLook(from, () => now, (l) => { const was = now; const next = { ...now, ...l }; set(next); timeline.record({ undo: () => set(was), redo: () => set(next) }); }));
    shown.textContent = '100%';
    el.prepend(view.el);
  };
  make();
  return {
    el, content: () => now, blank: () => !store.any,
    replace: (c) => { if (c.kind !== 'board') return; const other = c.surface !== now.surface; now = c; if (other) { const old = view; make(); hand.drop(old); hand.wake(view); } else view.setLook(now); },
    focus: () => view.el.focus({ preventScroll: true }), destroy() {},
  };
}
