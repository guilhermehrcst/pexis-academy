// The page of a web project, open in a frame of an opaque origin (src/lib/code/frame.ts). The frame is made again each time: a page
// that stopped answering, or that changed itself, leaves with it.
import { PAGE_SANDBOX } from '../../lib/code/frame.ts';
import { LinkError } from '../../lib/code/link.ts';
import { MOST, read, weight, type Problem, type Said } from '../../lib/code/protocol.ts';
import { fileAt, type Project } from '../../lib/code/project.ts';
import { originalLine } from '../../lib/code/sourcemap.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { button } from '../notes/editor/pop.ts';
import type { Engine } from './engine.ts';
import { filesOf } from './files.ts';
import { assemble } from './page.ts';

export interface PreviewUses { project(): Project; engine: Engine; said(m: Said): void; began(): void; ended(ok: boolean, link: LinkError | null, problems: Problem[]): void; live(on: boolean): void; isLive: boolean }
export interface Preview { el: HTMLElement; show(at?: string): Promise<void>; test(probes: readonly string[], at: (i: number, got: string, failed: boolean) => void): Promise<boolean>; stop(): void }
const SIZES = { fit: 0, desktop: 1280, tablet: 820, phone: 390 } as const;

export function preview(uses: PreviewUses): Preview {
  const stage = h('div', { class: 'cl-stage' }, h('p', { class: 'cl-hollow' }, msg('preview.none')));
  const notes = h('p', { class: 'nt-muted nt-small cl-away', hidden: true });
  const address = h('span', { class: 'cl-address', translate: 'no' });
  let size: keyof typeof SIZES = 'fit';
  let frame: HTMLIFrameElement | null = null;
  let hear: ((m: Said) => void) | null = null;
  let maps = new Map<string, string>();
  let turn = 0;
  let budget = 0;
  let room = 0;
  let here = '';
  const fit = (): void => {
    const wide = SIZES[size];
    if (!frame) return;
    if (!wide) { frame.style.cssText = ''; return; }
    const { width, height } = stage.getBoundingClientRect();
    const scale = Math.min(1, width / wide);
    frame.style.cssText = `width:${wide}px;height:${height / scale}px;transform:scale(${scale});inset-inline-start:${Math.max(0, (width - wide * scale) / 2)}px`;
  };
  new ResizeObserver(fit).observe(stage);
  addEventListener('message', (e: MessageEvent) => {
    if (!frame || e.source !== frame.contentWindow) return;
    const m = read(e.data);
    // A page writes text and says what went wrong; a table or a chart is not among what it has.
    if (!m || m.is === 'table' || m.is === 'chart' || m.is === 'echo' || (m.is === 'out' && (budget -= m.parts.reduce((n, [, t]) => n + t.length, 0)) < 0) || (room -= weight(m)) < 0) return;
    if (m.is === 'go') { const path = m.path; if (fileAt(uses.project(), path) && /\.html?$/i.test(path)) void show(path); return; }
    if (m.is === 'fault' && m.error.path && m.error.line && maps.has(m.error.path)) m.error.line = originalLine(maps.get(m.error.path)!, m.error.line, m.error.column ?? 1) ?? m.error.line;
    hear?.(m);
  });
  const clear = (): void => { frame?.remove(); frame = null; };
  /** Made before the frame is touched, so what was on show stays until there is something to put in its place. */
  async function build(at: string, probes: readonly string[]): Promise<HTMLIFrameElement | null> {
    const mine = ++turn;
    const project = uses.project();
    const boot = new TextDecoder().decode((await filesOf('web'))['preview.js']);
    const typed = project.files.filter((f) => /\.ts$/.test(f.path)).map(({ path, text }) => ({ path, text }));
    const made = typed.length ? await uses.engine.page(typed) : null;
    maps = new Map(made?.files.map((f) => [f.path, f.mappings]));
    const page = await assemble(project, at, boot, { loop: msg('preview.loop'), outside: msg('preview.outside') }, new Map(made?.files.map((f) => [f.path, f.text])), probes);
    if (mine !== turn) return null;
    problems = made?.problems ?? [];
    notes.textContent = [page.outside.length ? msg('preview.outsideList', { names: page.outside.slice(0, 5).join(', ') }) : '', page.missing.length ? msg('preview.missing', { names: page.missing.slice(0, 5).join(', ') }) : ''].filter(Boolean).join(' ');
    notes.hidden = !notes.textContent;
    const next = h('iframe', { sandbox: PAGE_SANDBOX, title: msg('preview.frame'), referrerpolicy: 'no-referrer' });
    next.srcdoc = page.html;
    budget = 400_000;
    room = MOST.drawn;
    return next;
  }
  const none = (): HTMLElement => h('p', { class: 'cl-hollow' }, msg('preview.none'));
  let problems: Problem[] = [];
  async function show(at = uses.project().main): Promise<void> {
    uses.began();
    here = at;
    let next: HTMLIFrameElement | null;
    try { next = await build(at, []); } catch (e) { clear(); uses.ended(false, e instanceof LinkError ? e : null, []); if (!(e instanceof LinkError)) throw e; return; }
    if (!next) return;
    hear = uses.said;
    clear();
    frame = next;
    stage.replaceChildren(next);
    fit();
    address.textContent = at;
    uses.ended(true, null, problems);
  }
  const sizes = h('div', { class: 'nt-row cl-sizes', role: 'group', 'aria-label': msg('preview.width') }, ...(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((k) => h('button', { type: 'button', class: 'nt-btn nt-quiet', 'aria-pressed': String(k === size), onclick: (e: Event) => { size = k; for (const b of sizes.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fit(); } }, msg(`preview.${k}`))));
  const live = h('input', { type: 'checkbox', checked: uses.isLive, onchange: () => uses.live(live.checked) });
  const el = h('div', { class: 'cl-preview' }, h('div', { class: 'cl-preview-bar' }, button(msg('preview.refresh'), 'review', () => { void show(here || undefined); }), address, h('label', { class: 'nt-small' }, live, msg('preview.live'))), sizes, notes, stage);
  return {
    el, show,
    async test(probes, at) {
      const next = await build(uses.project().main, probes);
      if (!next) return false;
      return new Promise((done) => {
        // Laid out, always at the same size, and never seen: in a panel that is hidden, Firefox gives no style to what is in a frame.
        const bench = h('div', { class: 'cl-bench', inert: true, 'aria-hidden': 'true' }, next);
        const end = (ok: boolean): void => { clearTimeout(timer); hear = null; clear(); bench.remove(); done(ok); };
        const timer = setTimeout(() => end(false), 12_000);
        hear = (m) => { if (m.is === 'tested') at(m.at, m.got, m.failed); else if (m.is === 'end') end(true); };
        clear();
        stage.replaceChildren(none());
        frame = next;
        document.body.append(bench);
      });
    },
    stop() { turn++; clear(); stage.replaceChildren(none()); },
  };
}
