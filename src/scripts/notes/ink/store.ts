// The handwriting of an open page: what is on screen, what is still to be stored, and how it is undone. It knows
// nothing of drawing, and the text editor knows nothing of it.
import type { Library } from '../../../lib/notes/db.ts';
import { newId } from '../../../lib/notes/model.ts';
import type { Stroke } from '../../../lib/notes/ink/types.ts';
import type { Timeline } from '../editor/timeline.ts';
import { library } from '../store.ts';

/** What changed on a surface: strokes that went and strokes that came; undefined when all of it was read again. */
export type Changed = { gone: readonly Stroke[]; came: readonly Stroke[] } | undefined;
interface Surface { strokes: Stroke[]; ready: Promise<void>; loaded: boolean; views: Set<(what: Changed) => void> }

export class InkStore {
  private readonly surfaces = new Map<string, Surface>();
  private put = new Map<string, Stroke>();
  private gone = new Set<string>();
  private writing: Promise<void> | null = null;
  private readonly timeline: Timeline;
  private readonly touched: () => void;
  constructor(timeline: Timeline, touched: () => void) { this.timeline = timeline; this.touched = touched; }

  private at(id: string): Surface {
    let s = this.surfaces.get(id);
    if (!s) {
      s = { strokes: [], ready: Promise.resolve(), loaded: false, views: new Set() };
      this.surfaces.set(id, s);
      s.ready = this.read(id, s);
    }
    return s;
  }
  private async read(id: string, s: Surface): Promise<void> {
    const stored = await (await library).strokes(id);
    // What was drawn while this was being read, or is not stored yet, is newer.
    const mine = [...this.put.values()].filter((x) => x.surface === id);
    const names = new Set(mine.map((x) => x.id));
    s.strokes = [...stored.filter((x) => !names.has(x.id) && !this.gone.has(x.id)), ...mine].sort((a, b) => a.order - b.order);
    s.loaded = true;
    for (const tell of s.views) tell(undefined);
  }
  /** A surface that was just made: there is nothing to read, and a pen may already be on it. */
  start(surface: string): void { if (!this.surfaces.has(surface)) this.surfaces.set(surface, { strokes: [], ready: Promise.resolve(), loaded: true, views: new Set() }); }
  ready(surface: string): Promise<void> { return this.at(surface).ready; }
  isReady(surface: string): boolean { return this.at(surface).loaded; }
  strokes(surface: string): readonly Stroke[] { return this.at(surface).strokes; }
  /** The place above everything drawn so far. */
  top(surface: string): number { return (this.at(surface).strokes.at(-1)?.order ?? 0) + 1; }
  watch(surface: string, tell: (what: Changed) => void): () => void { const { views } = this.at(surface); views.add(tell); return () => views.delete(tell); }
  get any(): boolean { for (const s of this.surfaces.values()) if (s.strokes.length) return true; return this.put.size > 0; }

  /** Replaces some strokes by others, as one step that can be undone. */
  change(surface: string, before: readonly Stroke[], after: readonly Stroke[]): void {
    if (!before.length && !after.length) return;
    this.apply(surface, before, after);
    this.timeline.record({ undo: () => this.apply(surface, after, before), redo: () => this.apply(surface, before, after) });
  }
  private apply(surface: string, gone: readonly Stroke[], came: readonly Stroke[]): void {
    const s = this.at(surface);
    const names = new Set(gone.map((x) => x.id));
    s.strokes = [...s.strokes.filter((x) => !names.has(x.id)), ...came];
    if (came.some((x, i, all) => x.order < (all[i - 1]?.order ?? s.strokes.at(-came.length - 1)?.order ?? -Infinity))) s.strokes.sort((a, b) => a.order - b.order);
    for (const x of gone) { this.put.delete(x.id); this.gone.add(x.id); }
    for (const x of came) { this.gone.delete(x.id); this.put.set(x.id, x); }
    for (const tell of s.views) tell({ gone, came });
    this.touched();
    // Each stroke is stored as it is finished: a tab that dies loses none that was. Failing, the page says so when
    // it is saved, and tries again.
    void this.flush().catch(() => {});
  }

  /** What is not stored yet, for the journal of a page that is closing. */
  pending(): { put: Stroke[]; gone: string[] } { return { put: [...this.put.values()], gone: [...this.gone] }; }
  /** Rejects when it could not be stored; nothing is lost, and the next call tries again. */
  async flush(): Promise<void> {
    if (this.writing) await this.writing.catch(() => {});
    if (this.writing) return this.flush();
    if (!this.put.size && !this.gone.size) return;
    const [put, gone] = [this.put, this.gone];
    this.writing = (async () => { await (await library).change('strokes', [...put.values()], [...gone]); })();
    [this.put, this.gone] = [new Map(put), new Set(gone)];
    try {
      await this.writing;
      for (const [id, s] of put) if (this.put.get(id) === s) this.put.delete(id);
      for (const id of gone) this.gone.delete(id);
    } finally { this.writing = null; }
  }
  /** A block that was copied gets the same handwriting, as its own. */
  async copy(from: string, to: string): Promise<void> {
    await this.flush();
    await (await library).copySurface(from, to);
    if (this.surfaces.has(to)) await this.read(to, this.at(to));
  }
  /** Another tab wrote on the page, or the page became a copy with other surfaces. */
  async reload(): Promise<void> { await Promise.all([...this.surfaces].map(([id, s]) => this.read(id, s))); }
}
/** The same strokes as new ones, above everything there. */
export const fresh = (list: readonly Stroke[], surface: string, top: number): Stroke[] => list.map((s, i) => ({ ...s, id: newId(), surface, order: top + i, at: Date.now() }));
export type { Library };
