// A surface of handwriting on screen. Two canvases: the lower keeps what is finished and is redrawn only where
// something changed; the upper has only the line under the hand, once a frame. Nothing here touches the document,
// and no document is updated while a hand moves.
import { newId, type Paper, type PaperTone } from '../../../lib/notes/model.ts';
import { around, bounds, circled, cut, distance, edge, flat, grown, moved, RULER, samples, shape, touches, union, type Colors, type Matrix, type Point, type Ruler } from '../../../lib/notes/ink/geometry.ts';
import { MAX_POINTS, STRIDE, type Box, type Stroke } from '../../../lib/notes/ink/types.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { appear } from '../motion.ts';
import { menu } from '../editor/pop.ts';
import { drawAll, drawStroke, outline, paint, textWidth } from './draw.ts';
import { fresh, type Changed, type InkStore } from './store.ts';
import { fingerWrites, INK_NAMES, INKS, onTools, palette, sawPen, swatch, tools, type Held } from './tools.ts';
import { msg } from '../../../i18n/words/editor.ts';

export type Tone = PaperTone;
export interface Look { paper: Paper; spacing: number; tone: Tone }
/** Two fingers: how far their middle went, how much they opened, where the middle is on screen. */
export interface Gesture { dx: number; dy: number; scale: number; x: number; y: number }
export interface InkOptions {
  store: InkStore;
  surface: string;
  label: string;
  look: Look;
  /** The size in units; none for a board, which has no edges. */
  size?: { width: number; height: number };
  /** Told when a hand comes to it, so that only one surface answers at a time. */
  activate(view: InkView): void;
  isActive(view: InkView): boolean;
  /** A page that is only for writing needs no waking up. */
  always?: boolean;
  gesture?(g: Gesture): void;
  /** A stroke was finished: a page may need to grow under it. */
  wrote?(box: Box): void;
  camera?(): void;
}
/** Enough for a page at the density of a tablet, and less than what makes one of them drop a canvas. */
const MAX_PIXELS = 12_000_000;
let clipboard: Stroke[] = [];
export const hasClip = (): boolean => clipboard.length > 0;

interface Action { type: string; move(e: PointerEvent): void; frame?(): void; end(e: PointerEvent | null): void; cancel(): void; started: number; from: Point }
const degrees = (rad: number) => Math.round((((rad * 180) / Math.PI) % 180 + 180) % 180);

export class InkView {
  readonly el: HTMLElement;
  readonly surface: string;
  readonly camera = { x: 0, y: 0, z: 1 };
  private readonly o: InkOptions;
  private readonly base = h('canvas', { 'aria-hidden': 'true' });
  private readonly live = h('canvas', { 'aria-hidden': 'true' });
  private readonly over = h('div', { class: 'ink-over' });
  private readonly dot = h('div', { class: 'ink-dot', hidden: true });
  private readonly ctx = this.base.getContext('2d')!;
  private readonly top = this.live.getContext('2d')!;
  private color: Colors = () => 'currentColor';
  private look: Look;
  private size: { width: number; height: number } | null;
  private near = false;
  private k = 1; // pixels in a unit of the screen
  private css = { w: 0, h: 0 };
  private raf = 0;
  private stale: Box | 'all' | null = 'all';
  private action: Action | null = null;
  private lit: Box | null = null; // what the upper canvas has drawn on
  private hidden = new Set<string>();
  private extra: Stroke[] = [];
  private chosen: Stroke[] = [];
  private frameEl: HTMLElement | null = null;
  private ruler: Ruler | null = null;
  private rulerEl: HTMLElement | null = null;
  private field: HTMLInputElement | null = null;
  private readonly fingers = new Map<number, Point>();
  private pinch: { x: number; y: number; d: number } | null = null;
  private penDown = false;
  private lastPen = -1e9;
  private space = false;
  private readonly off: (() => void)[] = [];

  constructor(options: InkOptions) {
    this.o = options;
    this.surface = options.surface;
    this.look = options.look;
    this.size = options.size ?? null;
    this.el = h('div', { class: 'ink', tabindex: '0', role: 'group', 'aria-label': options.label, 'aria-roledescription': msg('view.areaDeEscritaAMao'), 'data-board': options.size ? null : '' }, this.base, this.live, this.over);
    this.over.append(this.dot);
    this.setLook(options.look);
    const el = this.el;
    const on = <K extends keyof HTMLElementEventMap>(type: K, run: (e: HTMLElementEventMap[K]) => void, more?: AddEventListenerOptions) => el.addEventListener(type, run as EventListener, more);
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e));
    on('pointercancel', (e) => this.interrupted(e));
    on('lostpointercapture', (e) => { if (this.action && this.pointer === e.pointerId) this.interrupted(e); });
    on('touchstart', (e) => this.touch(e), { passive: false });
    on('touchmove', (e) => { if (e.cancelable && (this.action || this.pinch)) e.preventDefault(); }, { passive: false });
    on('contextmenu', (e) => e.preventDefault());
    on('wheel', (e) => this.wheel(e), { passive: false });
    on('keydown', (e) => this.key(e));
    on('keyup', (e) => { if (e.key === ' ') this.space = false; });
    on('blur', () => { delete el.dataset['by']; });
    on('dragstart', (e) => e.preventDefault());
    const seen = new IntersectionObserver((list) => { this.near = list.at(-1)!.isIntersecting; if (this.near) this.fit(); else this.free(); }, { rootMargin: '500px' });
    seen.observe(el);
    const sized = new ResizeObserver(() => { if (this.near && !this.el.closest('[data-zooming]')) this.fit(); });
    sized.observe(el);
    const themed = new MutationObserver(() => this.recolor());
    themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    this.off.push(() => seen.disconnect(), () => sized.disconnect(), () => themed.disconnect(), options.store.watch(this.surface, (what) => this.told(what)), onTools(() => this.held()));
    void document.fonts.ready.then(() => this.redraw());
    this.held();
  }
  destroy(): void { for (const f of this.off) f(); cancelAnimationFrame(this.raf); this.free(); this.el.remove(); }

  /* ---- Where things are. */
  private get z(): number { return this.size ? this.css.w / this.size.width || 1 : this.camera.z; }
  private unit(e: { clientX: number; clientY: number }, r = this.el.getBoundingClientRect()): Point { return [(e.clientX - r.left - this.el.clientLeft) / this.z + this.camera.x, (e.clientY - r.top - this.el.clientTop) / this.z + this.camera.y]; }
  /** What is seen now, in units. */
  visible(): Box { return [this.camera.x, this.camera.y, this.camera.x + this.css.w / this.z, this.camera.y + this.css.h / this.z]; }
  strokes(): readonly Stroke[] { return this.o.store.strokes(this.surface); }

  setSize(size: { width: number; height: number }): void { this.size = size; }
  setLook(look: Look): void {
    const tone = this.look.tone !== look.tone || !this.el.dataset['paper'];
    this.look = look;
    this.el.dataset['paper'] = look.paper;
    if (look.tone === 'auto') delete this.el.dataset['tone']; else this.el.dataset['tone'] = look.tone;
    this.lines();
    if (tone) this.recolor();
  }
  private recolor(): void { requestAnimationFrame(() => { this.color = palette(this.el); this.redraw(); }); }
  /** The lines of the paper are the background of the element: they never mix with what is written. */
  private lines(): void {
    let cell = this.look.spacing * this.z;
    while (cell < 9) cell *= 4;
    this.el.style.setProperty('--cell', `${cell}px`);
    this.el.style.setProperty('--at', `${-((this.camera.x * this.z) % cell)}px ${-((this.camera.y * this.z) % cell)}px`);
  }
  /** Its size changed: the pictures are made again at the new one. */
  fit(): void {
    const [w, hh] = [this.el.clientWidth, this.el.clientHeight];
    if (!w || !hh) return;
    const k = Math.min(devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * hh)));
    if (this.css.w === w && this.css.h === hh && this.k === k && this.base.width) return;
    const first = !this.css.w;
    this.css = { w, h: hh };
    this.k = k;
    for (const c of [this.base, this.live]) { c.width = Math.ceil(w * k); c.height = Math.ceil(hh * k); }
    this.lit = null;
    if (first && !this.size) void this.o.store.ready(this.surface).then(() => { if (this.strokes().length) this.whole(); });
    this.lines();
    this.stale = 'all';
    this.now();
    this.overlay();
  }
  /** A surface far from what is seen holds no pictures: only its strokes. */
  private free(): void { this.base.width = this.live.width = 0; this.css = { w: 0, h: 0 }; this.lit = null; }
  private place(ctx: CanvasRenderingContext2D): void { const s = this.z * this.k; ctx.setTransform(s, 0, 0, s, -this.camera.x * s, -this.camera.y * s); }

  /* ---- The lower canvas. */
  redraw(region: Box | 'all' = 'all'): void { this.stale = region === 'all' || this.stale === 'all' ? 'all' : union(this.stale ? [this.stale, region] : [region]); this.raf ||= requestAnimationFrame(() => this.tick()); }
  private now(): void {
    const { stale, ctx } = this;
    this.stale = null;
    if (!stale || !this.base.width) return;
    const all = this.visible();
    ctx.save();
    this.place(ctx);
    let region = all;
    if (stale !== 'all') {
      // Whole pixels: half-covered edges would show as a frame.
      const s = this.z * this.k;
      const [x, y] = [this.camera.x, this.camera.y];
      const snap = (n: number, o: number, up: boolean) => (up ? Math.ceil((n - o) * s + 1) : Math.floor((n - o) * s - 1)) / s + o;
      region = [snap(stale[0], x, false), snap(stale[1], y, false), snap(stale[2], x, true), snap(stale[3], y, true)];
      ctx.beginPath();
      ctx.rect(region[0], region[1], region[2] - region[0], region[3] - region[1]);
      ctx.clip();
    }
    ctx.clearRect(region[0], region[1], region[2] - region[0], region[3] - region[1]);
    const list = this.extra.length ? [...this.strokes(), ...this.extra].sort((a, b) => a.order - b.order) : this.strokes();
    drawAll(ctx, list, region, this.color, this.hidden);
    ctx.restore();
  }
  private tick(): void { this.raf = 0; if (this.stale) this.now(); this.action?.frame?.(); }
  private ask(): void { this.raf ||= requestAnimationFrame(() => this.tick()); }
  private told(what: Changed): void {
    if (this.chosen.length && (!what || what.gone.some((g) => this.chosen.includes(g)))) this.choose([]);
    if (!this.base.width) return;
    if (!what) { this.redraw(); return; }
    const last = this.strokes();
    // A new line on top of all: it is simply drawn. Anything else redraws the region it is in.
    if (!what.gone.length && !this.stale && what.came.every((s, i) => s.tool !== 'marker' && last[last.length - what.came.length + i] === s)) { this.ctx.save(); this.place(this.ctx); for (const s of what.came) drawStroke(this.ctx, s, this.color(s.color, s.tool)); this.ctx.restore(); return; }
    const region = union([...what.gone, ...what.came].map(bounds));
    if (region) { this.stale = this.stale === 'all' ? 'all' : union(this.stale ? [this.stale, region] : [region]); this.now(); }
  }

  /* ---- The upper canvas. */
  private clear(): void { if (!this.lit || !this.live.width) return; this.top.save(); this.place(this.top); const [l, t, r, b] = grown(this.lit, 3 / this.z); this.top.clearRect(l, t, r - l, b - t); this.top.restore(); this.lit = null; }
  private light(box: Box | null, draw: (ctx: CanvasRenderingContext2D) => void): void { this.clear(); this.top.save(); this.place(this.top); draw(this.top); this.top.restore(); this.lit = box; }

  /* ---- Who is touching. */
  private pointer = -1;
  private held(): void {
    const { held, ruler } = tools();
    if (held !== 'lasso') this.choose([]);
    this.el.dataset['held'] = held;
    // Where a finger writes, the page does not scroll under it; elsewhere it does, by itself.
    this.el.toggleAttribute('data-write', !this.size || (this.awake && fingerWrites() && held !== 'hand'));
    if (ruler && this.awake) this.showRuler(); else this.hideRuler();
  }
  get awake(): boolean { return this.o.isActive(this); }
  /** Another surface got the hand, or this one did. */
  woke(): void { this.el.toggleAttribute('data-awake', this.awake); if (!this.awake) { this.choose([]); this.closeField(true); } this.held(); }
  private touch(e: TouchEvent): void {
    const pen = this.penDown || [...e.changedTouches].some((t) => (t as Touch & { touchType?: string }).touchType === 'stylus');
    if (pen) { if (e.cancelable) e.preventDefault(); return; }
    // The palm that rests while a pen writes moves nothing.
    const palm = performance.now() - this.lastPen < 600;
    if (e.cancelable && (palm || this.el.hasAttribute('data-write') || (e.touches.length > 1 && this.o.gesture && this.o.always))) e.preventDefault();
  }
  private down(e: PointerEvent): void {
    if ((e.target as Element).closest('.ink-field')) return;
    const type = e.pointerType;
    if (type === 'pen') { sawPen(); this.penDown = true; this.lastPen = performance.now(); if (this.action?.type === 'touch') this.drop(); this.pinch = null; this.fingers.clear(); }
    if (type === 'touch') {
      if (this.penDown || performance.now() - this.lastPen < 400) return;
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size > 1) {
        // A second finger soon after the first: it was going to move the page, not to write.
        if (this.action && performance.now() - this.action.started > 350) return;
        this.drop();
        this.startPinch();
        return;
      }
    }
    if (this.action) return;
    const rubber = type === 'pen' && (e.button === 5 || (e.buttons & 32) > 0);
    if (type === 'mouse' && e.button !== 0 && e.button !== 1) return;
    const { held } = tools();
    const pan = held === 'hand' || (type === 'mouse' && (e.button === 1 || this.space)) || (type === 'touch' && !fingerWrites() && held !== 'lasso' && held !== 'text');
    const asleep = !this.awake && !this.o.always;
    if (type === 'touch' && (asleep || (pan && this.size))) return; // it scrolls; a tap wakes it (up)
    if (!this.o.store.isReady(this.surface)) return;
    if (!this.awake) this.o.activate(this);
    if (type !== 'touch' || !this.size) e.preventDefault();
    this.closeField(true);
    this.el.dataset['by'] = 'hand';
    if (document.activeElement !== this.el) this.el.focus({ preventScroll: true });
    this.pointer = e.pointerId;
    try { this.el.setPointerCapture(e.pointerId); } catch { /* a synthetic one */ }
    this.action = pan ? this.panning(e) : this.begin(rubber ? 'eraser' : held, e, asleep);
    this.ask();
  }
  private move(e: PointerEvent): void {
    if (e.pointerType === 'pen') this.lastPen = performance.now();
    if (this.fingers.has(e.pointerId)) { this.fingers.set(e.pointerId, [e.clientX, e.clientY]); if (this.pinch) { this.pinched(); return; } }
    if (!this.action || e.pointerId !== this.pointer) return;
    this.action.move(e);
    this.ask();
  }
  private up(e: PointerEvent): void {
    if (e.pointerType === 'pen') { this.penDown = false; this.lastPen = performance.now(); }
    const from = this.fingers.get(e.pointerId);
    this.fingers.delete(e.pointerId);
    if (this.pinch) { if (!this.fingers.size) this.pinch = null; else if (this.fingers.size > 1) this.startPinch(); return; }
    if (this.action && e.pointerId === this.pointer) { const a = this.action; this.action = null; this.pointer = -1; a.end(e); this.clearLater(); return; }
    // A tap on a sleeping surface: cancelled by the browser if it was a scroll.
    if (from && e.pointerType === 'touch' && !this.awake) { this.o.activate(this); this.el.focus({ preventScroll: true }); }
  }
  private interrupted(e: PointerEvent): void {
    if (e.pointerType === 'pen') this.penDown = false;
    this.fingers.delete(e.pointerId);
    if (!this.fingers.size) this.pinch = null;
    if (!this.action || e.pointerId !== this.pointer) return;
    // The system took a finger to scroll: it was not writing. It took the pen (a call, a notification): what was written stays.
    if (e.pointerType === 'touch') this.drop(); else { const a = this.action; this.action = null; this.pointer = -1; a.end(null); this.clearLater(); }
  }
  private drop(): void { const a = this.action; if (!a) return; this.action = null; this.pointer = -1; a.cancel(); this.clear(); }
  private clearLater(): void { if (!this.action && !this.chosen.length) this.clear(); }

  /* ---- Moving the page. */
  private startPinch(): void { const [a, b] = [...this.fingers.values()] as [Point, Point]; this.pinch = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; }
  private pinched(): void {
    const was = this.pinch!;
    if (this.fingers.size < 2) return;
    this.startPinch();
    const is = this.pinch!;
    this.go({ dx: is.x - was.x, dy: is.y - was.y, scale: is.d / was.d, x: is.x, y: is.y });
  }
  private go(g: Gesture): void {
    if (this.size) { this.o.gesture?.(g); return; }
    const r = this.el.getBoundingClientRect();
    const c = this.camera;
    const [px, py] = [g.x - r.left, g.y - r.top];
    const z = Math.max(0.1, Math.min(4, c.z * g.scale));
    c.x += px / c.z - px / z - g.dx / z;
    c.y += py / c.z - py / z - g.dy / z;
    c.z = z;
    this.lines();
    this.redraw();
    this.overlay();
    this.o.camera?.();
  }
  zoom(scale: number): void { const r = this.el.getBoundingClientRect(); this.go({ dx: 0, dy: 0, scale, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }
  /** Everything that is drawn, in sight. */
  whole(): void {
    const box = union(this.strokes().map(bounds));
    const { w, h: hh } = this.css;
    if (this.size || !w) return;
    const [l, t, r, b] = box ?? [0, 0, w, hh];
    const z = Math.max(0.1, Math.min(1, (w - 80) / (r - l || 1), (hh - 80) / (b - t || 1)));
    Object.assign(this.camera, { z, x: (l + r) / 2 - w / z / 2, y: (t + b) / 2 - hh / z / 2 });
    this.lines(); this.redraw(); this.overlay(); this.o.camera?.();
  }
  private wheel(e: WheelEvent): void {
    const zooming = e.ctrlKey || e.metaKey;
    if (this.size && !(zooming && this.o.gesture && this.o.always)) return;
    e.preventDefault();
    const by = e.deltaMode ? 24 : 1;
    this.go(zooming ? { dx: 0, dy: 0, scale: Math.exp(-e.deltaY * by * 0.0025), x: e.clientX, y: e.clientY } : { dx: -(e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * by, dy: e.shiftKey && !e.deltaX ? 0 : -e.deltaY * by, scale: 1, x: e.clientX, y: e.clientY });
  }
  private panning(e: PointerEvent): Action {
    let [x, y] = [e.clientX, e.clientY];
    this.el.dataset['moving'] = '';
    const end = () => { delete this.el.dataset['moving']; };
    return { type: e.pointerType, started: performance.now(), from: this.unit(e), move: (m) => { this.go({ dx: m.clientX - x, dy: m.clientY - y, scale: 1, x: m.clientX, y: m.clientY }); [x, y] = [m.clientX, m.clientY]; }, end, cancel: end };
  }

  /* ---- What each tool does from the moment it touches to the moment it leaves. */
  private begin(held: Held, e: PointerEvent, waking: boolean): Action {
    const from = this.unit(e);
    const base = { type: e.pointerType, started: performance.now(), from };
    if (held === 'eraser') return { ...base, ...this.erasing(from) };
    if (held === 'lasso') return { ...base, ...this.circling(from) };
    if (held === 'text') return { ...base, move() {}, cancel() {}, end: (u) => { if (u) this.write(from); } };
    if (held === 'shape') return { ...base, ...this.shaping(from) };
    return { ...base, ...this.drawing(held as 'pen' | 'pencil' | 'fine' | 'marker', e, waking) };
  }
  private stroke(tool: Stroke['tool'], points: Float32Array, order = this.o.store.top(this.surface)): Stroke {
    const style = tools().styles[tool];
    return { id: newId(), surface: this.surface, order, tool, color: style.color, width: style.width, opacity: style.opacity, points, at: Date.now() };
  }
  private add(list: Stroke[]): void { this.o.store.change(this.surface, [], list); const box = union(list.map(bounds)); if (box) this.o.wrote?.(box); }

  private drawing(tool: 'pen' | 'pencil' | 'fine' | 'marker', first: PointerEvent, waking: boolean): Omit<Action, 'type' | 'started' | 'from'> {
    let points = new Float32Array(STRIDE * 256);
    let n = 0;
    const style = tools().styles[tool];
    const like = { tool, width: style.width };
    const color = this.color(style.color, tool);
    const start = first.timeStamp;
    const pen = first.pointerType === 'pen';
    const pull = this.ruler ? edge(this.ruler, this.unit(first), 16 / this.z) : null;
    const follow = pull ? 1 : pen ? 0.85 : 0.65;
    let far = 0;
    const read = (e: PointerEvent, r: DOMRect, exact = false): number[] => {
      const at = this.unit(e, r);
      const [ux, uy] = pull ? pull(at) : at;
      const last = (n - 1) * STRIDE;
      const s = n && !exact ? follow : 1;
      const [x, y] = n ? [points[last]! + (ux - points[last]!) * s, points[last + 1]! + (uy - points[last + 1]!) * s] : [ux, uy];
      const force = pen ? e.pressure || 0.05 : 0.5;
      let [tx, ty] = [e.tiltX || 0, e.tiltY || 0];
      const { altitudeAngle: alt, azimuthAngle: az } = e as PointerEvent & { altitudeAngle?: number; azimuthAngle?: number };
      if (pen && !tx && !ty && alt !== undefined && az !== undefined && alt < Math.PI / 2) { const lean = 90 - (alt * 180) / Math.PI; [tx, ty] = [lean * Math.cos(az), lean * Math.sin(az)]; }
      return [x, y, n && pen ? points[last + 2]! + (force - points[last + 2]!) * 0.5 : force, tx, ty, Math.max(0, e.timeStamp - start)];
    };
    const push = (p: number[]) => {
      if (n >= MAX_POINTS) return;
      if (n) {
        const last = (n - 1) * STRIDE;
        const d = Math.hypot(p[0]! - points[last]!, p[1]! - points[last + 1]!);
        if (d * this.z < 0.6) { points[last + 2] = Math.max(points[last + 2]!, p[2]!); return; }
        far += d;
      }
      if ((n + 1) * STRIDE > points.length) { const more = new Float32Array(points.length * 2); more.set(points); points = more; }
      points.set(p, n * STRIDE);
      n++;
    };
    push(read(first, this.el.getBoundingClientRect()));
    // The part of the curve that no later point can change is kept as a path; only its end is made again each frame.
    let path = new Path2D();
    let fixed = 0;
    let since = 0;
    let box: Box = [points[0]!, points[1]!, points[0]!, points[1]!];
    let guess: number[] = [];
    const wide = style.width * (tool === 'pencil' ? 7 : 1.7);
    const reach = (q: ArrayLike<number>, step: number) => { for (let i = 0; i < q.length; i += step) box = [Math.min(box[0], q[i]!), Math.min(box[1], q[i + 1]!), Math.max(box[2], q[i]!), Math.max(box[3], q[i + 1]!)]; };
    const fill = (ctx: CanvasRenderingContext2D, p: Path2D) => { ctx.globalAlpha = style.opacity; ctx.fillStyle = paint(ctx, { tool }, color); ctx.fill(p); };
    return {
      move: (e) => {
        const r = this.el.getBoundingClientRect();
        const all = e.getCoalescedEvents?.() ?? [];
        for (const c of all.length ? all : [e]) push(read(c, r));
        // Where the hand is about to be: shown a frame earlier, never kept.
        guess = pull ? [] : (e.getPredictedEvents?.() ?? []).slice(0, 2).flatMap((c) => read(c, r));
      },
      frame: () => {
        const got = points.subarray(0, n * STRIDE);
        if (n - 1 > Math.max(1, fixed)) {
          const q = samples({ ...like, points: got }, fixed > 1 ? fixed : 0).slice(0, -3);
          outline(path, q);
          reach(q, 3);
          since += n - 1 - fixed;
          fixed = n - 1;
        }
        const end = new Float32Array([...got.subarray(Math.max(0, n - 2) * STRIDE), ...guess]);
        // From the middle of the last two, where the kept part stops.
        if (n > 2) for (let i = 0; i < 5; i++) end[i] = (end[i]! + end[STRIDE + i]!) / 2;
        const q = samples({ ...like, points: end });
        const tail = new Path2D();
        outline(tail, q);
        const sure = box;
        reach(q, 3);
        this.light(grown(box, wide), (ctx) => { if (style.opacity < 1) { const both = new Path2D(path); both.addPath(tail); fill(ctx, both); } else { fill(ctx, path); fill(ctx, tail); } });
        // A very long line is set down on the lower canvas as it goes, so that a frame never costs more than the last.
        if (since > 500 && style.opacity === 1) { this.ctx.save(); this.place(this.ctx); fill(this.ctx, path); this.ctx.restore(); path = new Path2D(); since = 0; box = [q[0]!, q[1]!, q[0]!, q[1]!]; } else box = sure;
      },
      cancel: () => { this.redraw(); },
      end: (e) => {
        if (e) push(read(e, this.el.getBoundingClientRect(), true));
        // The click that woke the surface is not a dot.
        if (waking && first.pointerType === 'mouse' && far * this.z < 3) { this.redraw(); return; }
        this.add([this.stroke(tool, points.slice(0, n * STRIDE))]);
      },
    };
  }
  private shaping(from: Point): Omit<Action, 'type' | 'started' | 'from'> {
    const kind = tools().shape;
    let lines: Point[][] = [];
    const make = () => { const top = this.o.store.top(this.surface); return lines.map((l, i) => this.stroke('shape', flat(l), top + i)); };
    return {
      move: (e) => { const to = this.unit(e); lines = Math.hypot(to[0] - from[0], to[1] - from[1]) * this.z > 3 ? shape(kind, from, to, e.shiftKey) : []; },
      frame: () => { const list = make(); this.light(union(list.map(bounds)), (ctx) => { for (const s of list) drawStroke(ctx, s, this.color(s.color, s.tool)); }); },
      cancel() {},
      end: () => { if (lines.length) this.add(make()); },
    };
  }
  private erasing(from: Point): Omit<Action, 'type' | 'started' | 'from'> {
    const { part, size } = tools().eraser;
    const r = size / 2 / Math.min(1, this.size ? 1 : this.z);
    let last = from;
    const gone = new Map<string, Stroke>();
    const rub = (to: Point) => {
      const dirty: Box[] = [];
      for (const s of [...this.strokes(), ...this.extra]) {
        if (this.hidden.has(s.id)) continue;
        const left = part ? cut(s, last, to, r) : touches(s, last, to, r) ? [] : null;
        if (!left) continue;
        dirty.push(bounds(s));
        const own = this.extra.indexOf(s);
        if (own >= 0) this.extra.splice(own, 1); else { this.hidden.add(s.id); gone.set(s.id, s); }
        this.extra.push(...left);
      }
      last = to;
      const region = union(dirty);
      if (region) this.redraw(region);
      const d = this.dot;
      d.hidden = false;
      d.style.width = d.style.height = `${2 * r * this.z}px`;
      d.style.transform = `translate(${(to[0] - this.camera.x - r) * this.z}px, ${(to[1] - this.camera.y - r) * this.z}px)`;
    };
    rub(from);
    const over = () => { this.dot.hidden = true; const left = this.extra; this.hidden = new Set(); this.extra = []; return left; };
    return {
      move: (e) => { const box = this.el.getBoundingClientRect(); const all = e.getCoalescedEvents?.() ?? []; for (const c of all.length ? all : [e]) rub(this.unit(c, box)); },
      cancel: () => { over(); this.redraw(); },
      end: () => { const left = over(); if (gone.size) this.o.store.change(this.surface, [...gone.values()], left); },
    };
  }

  /* ---- Choosing, and what is done with the chosen. */
  private circling(from: Point): Omit<Action, 'type' | 'started' | 'from'> {
    const ring: Point[] = [from];
    this.choose([]);
    return {
      move: (e) => { ring.push(this.unit(e)); },
      frame: () => this.light([Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))], (ctx) => {
        ctx.beginPath();
        ring.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.setLineDash([5 / this.z, 4 / this.z]);
        ctx.lineWidth = 1.5 / this.z;
        ctx.strokeStyle = this.color('ink');
        ctx.stroke();
      }),
      cancel() {},
      end: () => {
        this.clear();
        const wide = Math.max(...ring.map((p) => distance(...p, ...from, ...from))) * this.z > 6;
        const list = this.strokes();
        const hit = wide ? list.filter((s) => circled(s, ring)) : list.filter((s) => touches(s, from, from, 10 / this.z)).slice(-1);
        this.choose(hit);
      },
    };
  }
  choose(list: readonly Stroke[]): void {
    if (!list.length && !this.chosen.length) return;
    this.chosen = [...list];
    this.frameEl?.remove();
    this.frameEl = null;
    if (!list.length) return;
    const turn = h('button', { type: 'button', class: 'ink-turn', 'aria-label': msg('view.girarASelecao') });
    const size = h('button', { type: 'button', class: 'ink-size', 'aria-label': msg('view.mudarOTamanhoDaSelecao') });
    const tool = (label: string, name: Parameters<typeof icon>[0], run: (b: HTMLButtonElement) => void) => { const b: HTMLButtonElement = h('button', { type: 'button', 'aria-label': label, title: label, onclick: () => run(b) }, icon(name)); return b; };
    const bar = h('div', { class: 'ink-actions', role: 'toolbar', 'aria-label': msg('view.selecao') },
      tool(msg('view.mudarACor'), 'pen', (b) => menu(INKS.map((c) => ({ label: INK_NAMES[c]!, run: () => this.replace((s) => ({ ...s, color: c })) })), { from: b, label: msg('pdf.cor') }).el.querySelectorAll('button').forEach((x, i) => { x.prepend(h('i', { class: 'ink-swatch', style: `--c:${swatch(INKS[i]!)}` })); })),
      tool(msg('document.duplicar'), 'plus', () => this.duplicate()), tool(msg('document.copiar'), 'copy', () => this.copy()), tool(msg('document.apagar'), 'trash', () => this.remove()));
    const el = h('div', { class: 'ink-sel', role: 'group', 'aria-label': msg('view.selected', { count: list.length }) }, turn, size, bar);
    this.frameEl = el;
    this.over.append(el);
    this.overlay();
    this.grab(el, 'move');
    this.grab(turn, 'turn');
    this.grab(size, 'size');
  }
  private grab(el: HTMLElement, how: 'move' | 'turn' | 'size'): void {
    el.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('.ink-actions')) { e.stopPropagation(); return; }
      if (e.target !== el || e.button || this.action) return;
      e.stopPropagation();
      e.preventDefault();
      this.el.focus({ preventScroll: true });
      if (e.pointerType === 'pen') this.lastPen = performance.now();
      const list = this.chosen;
      const box = union(list.map(bounds))!;
      const middle: Point = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
      const from = this.unit(e);
      let matrix: Matrix | null = null;
      const show = () => { if (matrix) this.preview(list, matrix); };
      el.setPointerCapture(e.pointerId);
      this.frameEl!.toggleAttribute('data-busy', true);
      this.hidden = new Set(list.map((s) => s.id));
      this.redraw(box);
      this.preview(list, [1, 0, 0, 1, 0, 0]);
      const move = (m: PointerEvent) => {
        const to = this.unit(m);
        if (how === 'move') matrix = [1, 0, 0, 1, to[0] - from[0], to[1] - from[1]];
        else if (how === 'size') { const at = Math.max(0.05, Math.hypot(to[0] - box[0], to[1] - box[1]) / Math.hypot(from[0] - box[0], from[1] - box[1])); matrix = around([box[0], box[1]], at, 0); }
        else { let a = Math.atan2(to[1] - middle[1], to[0] - middle[0]) - Math.atan2(from[1] - middle[1], from[0] - middle[0]); const near = Math.round(a / (Math.PI / 4)) * (Math.PI / 4); if (m.shiftKey ? true : Math.abs(a - near) < 0.05) a = m.shiftKey ? Math.round(a / (Math.PI / 12)) * (Math.PI / 12) : near; matrix = around(middle, 1, a); }
        requestAnimationFrame(show);
      };
      const end = (u: PointerEvent) => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', end);
        el.removeEventListener('pointercancel', end);
        this.hidden = new Set();
        const done = matrix;
        matrix = null;
        this.clear();
        this.chosen = [];
        if (done && u.type === 'pointerup') { const after = list.map((s) => moved(s, done)); this.o.store.change(this.surface, list, after); this.choose(after); } else { this.redraw(box); this.choose(list); }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    });
  }
  private preview(list: readonly Stroke[], m: Matrix): void {
    const box = union(list.map(bounds))!;
    const corners = ([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]] as Point[]).map(([x, y]): Point => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
    const to: Box = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
    this.light(to, (ctx) => { ctx.transform(...m); drawAll(ctx, list, [-1e9, -1e9, 1e9, 1e9], this.color); });
    if (this.frameEl) this.at(this.frameEl, to);
  }
  private at(el: HTMLElement, box: Box): void {
    const [l, t, r, b] = grown(box, 8 / this.z);
    el.style.width = `${(r - l) * this.z}px`;
    el.style.height = `${(b - t) * this.z}px`;
    el.style.transform = `translate(${(l - this.camera.x) * this.z}px, ${(t - this.camera.y) * this.z}px)`;
    el.toggleAttribute('data-high', (t - this.camera.y) * this.z < 64);
  }
  private overlay(): void {
    const box = this.frameEl && union(this.chosen.map(bounds));
    if (box) this.at(this.frameEl!, box);
    this.placeRuler();
  }
  private replace(change: (s: Stroke) => Stroke): void { const list = this.chosen; if (!list.length) return; const after = list.map(change); this.chosen = []; this.o.store.change(this.surface, list, after); this.choose(after); }
  remove(): void { const list = this.chosen; this.choose([]); this.o.store.change(this.surface, list, []); this.el.focus({ preventScroll: true }); }
  copy(): void { clipboard = this.chosen.map((s) => ({ ...s })); }
  private duplicate(): void { const list = fresh(this.chosen, this.surface, this.o.store.top(this.surface)).map((s) => moved(s, [1, 0, 0, 1, 16, 16])); this.o.store.change(this.surface, [], list); this.choose(list); }
  paste(): void {
    const box = union(clipboard.map(bounds));
    if (!box) return;
    const see = this.size ? [0, 0, this.size.width, this.size.height] as const : this.visible();
    // Where it was, a step aside; if that is out of sight, in the middle.
    const inside = box[0] < see[2] - 20 && box[1] < see[3] - 20 && box[2] > see[0] + 20 && box[3] > see[1] + 20;
    const [dx, dy] = inside ? [16, 16] : [(see[0] + see[2] - box[0] - box[2]) / 2, (see[1] + see[3] - box[1] - box[3]) / 2];
    const list = fresh(clipboard, this.surface, this.o.store.top(this.surface)).map((s) => moved(s, [1, 0, 0, 1, dx, dy]));
    this.o.store.change(this.surface, [], list);
    this.choose(list);
  }
  chooseAll(): void { this.choose(this.strokes()); }
  wipe(): void { this.choose([]); this.o.store.change(this.surface, [...this.strokes()], []); }
  private key(e: KeyboardEvent): void {
    if (e.target !== this.el && !(e.target as Element).closest('.ink-sel')) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    const some = this.chosen.length > 0;
    const step = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] } as Record<string, [number, number]>)[k];
    const done = (): true => { e.preventDefault(); e.stopPropagation(); return true; };
    if (step && some) { done(); const by = e.shiftKey ? 20 : 4; this.replace((s) => moved(s, [1, 0, 0, 1, step[0] * by, step[1] * by])); }
    else if (step && !this.size) { done(); this.go({ dx: -step[0] * 60, dy: -step[1] * 60, scale: 1, x: 0, y: 0 }); }
    else if ((k === 'delete' || k === 'backspace') && some) { done(); this.remove(); }
    else if (k === 'escape' && some) { done(); this.choose([]); }
    else if (k === ' ' && !this.size && e.target === this.el) { done(); this.space = true; }
    else if (mod && k === 'a' && this.awake) { done(); this.chooseAll(); }
    else if (mod && (k === 'c' || k === 'x') && some) { done(); this.copy(); if (k === 'x') this.remove(); }
    else if (mod && k === 'v' && hasClip()) { done(); this.paste(); }
    else if (mod && k === 'd' && some) { done(); this.duplicate(); }
  }

  /* ---- Letters among the ink. */
  private write(at: Point): void {
    const style = tools().styles.text;
    const old = this.strokes().filter((s) => s.tool === 'text' && touches(s, at, at, 4 / this.z)).at(-1) ?? null;
    const [size, color] = old ? [old.width, old.color] : [style.width, style.color];
    const [x, y] = old ? [old.points[0]!, old.points[1]!] : [at[0], at[1] + size * 0.35];
    const field = h('input', { class: 'ink-field', type: 'text', maxlength: '500', 'aria-label': msg('view.textoNaFolha'), enterkeyhint: 'done', style: `font-size:${size * this.z}px;color:${this.color(color)};left:${(x - this.camera.x) * this.z}px;top:${(y - this.camera.y - size) * this.z}px` });
    field.value = old?.text ?? '';
    const wide = () => { field.style.width = `${Math.max(60, textWidth(field.value, size) * this.z + size * this.z)}px`; };
    this.field = field;
    if (old) { this.hidden = new Set([old.id]); this.redraw(bounds(old)); }
    const close = (keep: boolean) => {
      if (this.field !== field) return;
      this.field = null;
      this.hidden = new Set();
      const text = field.value.trim();
      field.remove();
      if (!keep || text === (old?.text ?? '')) { this.redraw(); return; }
      const made: Stroke[] = text ? [{ ...(old ?? this.stroke('text', new Float32Array())), text, points: flat([[x, y], [x + textWidth(text, size), y]]) }] : [];
      this.o.store.change(this.surface, old ? [old] : [], made);
    };
    this.closeField = close;
    field.addEventListener('input', wide);
    field.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); close(true); this.el.focus({ preventScroll: true }); } else if (e.key === 'Escape') { e.preventDefault(); close(false); this.el.focus({ preventScroll: true }); } });
    field.addEventListener('blur', () => close(true));
    this.over.append(field);
    wide();
    field.focus({ preventScroll: true });
  }
  private closeField: (keep: boolean) => void = () => {};

  /* ---- The ruler. */
  private showRuler(): void {
    if (this.rulerEl) return;
    const [l, t, r, b] = this.visible();
    this.ruler = { x: (l + r) / 2, y: Math.min((t + b) / 2, t + 260 / this.z), angle: 0 };
    const said = h('output', {});
    const body = h('div', { class: 'ink-ruler-body', tabindex: '0', role: 'slider', 'aria-label': msg('view.reguaSetasMovemShiftE'), 'aria-valuemin': '0', 'aria-valuemax': '179' }, said);
    const ends = [0, 1].map((i) => h('span', { class: 'ink-ruler-end', 'data-end': String(i) }));
    const el = h('div', { class: 'ink-ruler' }, body, ...ends);
    this.rulerEl = el;
    const drag = (from: HTMLElement, turn: number | null) => from.addEventListener('pointerdown', (e) => {
      if (this.action || (e.pointerType === 'touch' && performance.now() - this.lastPen < 400)) return;
      e.stopPropagation(); e.preventDefault();
      from.setPointerCapture(e.pointerId);
      let last = this.unit(e);
      const move = (m: PointerEvent) => {
        const to = this.unit(m);
        const u = this.ruler;
        if (!u) return;
        if (turn === null) { u.x += to[0] - last[0]; u.y += to[1] - last[1]; } else { const a = Math.atan2(to[1] - u.y, to[0] - u.x) + (turn ? 0 : Math.PI); const near = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); u.angle = Math.abs(a - near) < 0.03 ? near : a; }
        last = to;
        this.placeRuler();
      };
      const end = () => { from.removeEventListener('pointermove', move); from.removeEventListener('pointerup', end); from.removeEventListener('pointercancel', end); };
      from.addEventListener('pointermove', move); from.addEventListener('pointerup', end); from.addEventListener('pointercancel', end);
    });
    drag(body, null);
    ends.forEach((x, i) => drag(x, i));
    body.addEventListener('keydown', (e) => {
      const s = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (!s || !this.ruler) return;
      e.preventDefault(); e.stopPropagation();
      if (e.shiftKey) this.ruler.angle += ((s[0] + s[1]) * Math.PI) / 180; else { this.ruler.x += s[0] * 8; this.ruler.y += s[1] * 8; }
      this.placeRuler();
    });
    this.over.append(el);
    this.placeRuler();
    appear(el);
  }
  private hideRuler(): void { this.rulerEl?.remove(); this.rulerEl = null; this.ruler = null; }
  private placeRuler(): void {
    const [u, el] = [this.ruler, this.rulerEl];
    if (!u || !el) return;
    el.style.width = `${RULER.length * this.z}px`;
    el.style.height = `${RULER.width * this.z}px`;
    el.style.setProperty('--u', `${this.z}px`);
    el.style.transform = `translate(${(u.x - this.camera.x - RULER.length / 2) * this.z}px, ${(u.y - this.camera.y - RULER.width / 2) * this.z}px) rotate(${u.angle}rad)`;
    const body = el.firstElementChild as HTMLElement;
    body.setAttribute('aria-valuenow', String(degrees(u.angle)));
    body.setAttribute('aria-valuetext', msg('view.degrees', { count: degrees(u.angle) }));
    body.firstElementChild!.textContent = `${degrees(u.angle)}°`;
  }
}
