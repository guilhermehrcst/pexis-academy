// The files that are open, on the page: one group of tabs with its editor, or two. Where each file is belongs to src/lib/code/layout.ts; here it is
// drawn, and what the hand asks of it is understood. There are never more than two editors: a tab that is not in front keeps its text and what
// was undone in it, and has no editor of its own (editor.ts).
import { fileAt, foldersOf, nameOf, parentOf, type Project } from '../../lib/code/project.ts';
import { beside, carry, here, join, prune, readLayout, renamed, shareOf, show, shut, single, split, union, SHARE, type Group, type Layout, type Way } from '../../lib/code/layout.ts';
import { LANGUAGES, syntaxOf } from '../../lib/code/languages.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { button, menu, type Item } from '../notes/editor/pop.ts';
import { editors, type Hears, type Pane } from './editor.ts';
import { pointBox } from './explorer.ts';
import { fileIcon, glyph } from './icons.ts';
import { keepPlace, placeOf } from './prefs.ts';
import { save } from './save.ts';

export interface PartUses extends Omit<Hears, 'moved' | 'focused'> {
  project(): Project;
  /** One editor at a time, whatever is open. */
  narrow(): boolean;
  /** What is open, or in front, is another; the project already says so. `asked`: by a hand, and then it is kept. */
  turned(asked: boolean): void;
  moved(line: number, column: number): void;
  /** What can be done with the text of the file in front. */
  tools(): Item[];
  reveal(path: string): void;
  /** What is in the place of the editor while no file is open. */
  nothing: HTMLElement;
}
interface Part { group: Group; el: HTMLElement; tabs: HTMLElement; pane: Pane; picture: HTMLElement; crumbs: HTMLElement; where: HTMLElement; at: HTMLElement; splitter: HTMLButtonElement }
export type Parts = ReturnType<typeof parts>;
/** The name of what a file is written in. */
export const spokenIn = (path: string): string => { const s = syntaxOf(path); return s === null ? msg('editor.plain') : LANGUAGES.find((l) => l.id === s)?.name ?? { html: 'HTML', css: 'CSS', json: 'JSON', markdown: 'Markdown' }[s as 'html'] ?? s; };

export function parts(uses: PartUses, wrap: boolean, minimap: boolean) {
  let layout: Layout = single([], null);
  /** As it was before files were deleted, for when they come back. */
  let before: Layout | null = null;
  const drawn: Part[] = [];
  const el = h('div', { class: 'cl-panes' });
  const partOf = (pane: Pane): Part | undefined => drawn.find((p) => p.pane === pane);
  const editing = editors({
    ...uses,
    moved(pane, line, column) { const p = partOf(pane); if (!p) return; p.at.firstElementChild!.textContent = msg('editor.position', { line, column }); if (layout.groups[layout.at] === p.group) uses.moved(line, column); },
    focused(pane) { const at = layout.groups.indexOf(partOf(pane)?.group as Group); if (at < 0 || at === layout.at) return; layout.at = at; turned(false); },
  }, wrap, minimap);

  /* ---- Between the two. */
  const between = h('div', { class: 'cl-between', role: 'separator', tabindex: '0', 'aria-label': msg('editor.share'), 'aria-valuemin': String(SHARE.least * 100), 'aria-valuemax': String(SHARE.most * 100) });
  const give = (v: number): void => { layout.share = shareOf(v); el.style.setProperty('--first', `${Math.round(layout.share * 1000)}fr`); el.style.setProperty('--second', `${Math.round((1 - layout.share) * 1000)}fr`); between.setAttribute('aria-valuenow', String(Math.round(layout.share * 100))); };
  const across = (): boolean => el.dataset['split'] !== 'column';
  between.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    between.setPointerCapture(e.pointerId);
    el.closest('.cl')!.toggleAttribute('data-sizing', true);
    const moved = (m: PointerEvent): void => { const r = el.getBoundingClientRect(); give(across() ? (m.clientX - r.left) / r.width : (m.clientY - r.top) / r.height); };
    between.addEventListener('pointermove', moved);
    between.addEventListener('lostpointercapture', () => { between.removeEventListener('pointermove', moved); el.closest('.cl')!.removeAttribute('data-sizing'); remember(); }, { once: true });
  });
  between.addEventListener('dblclick', () => { give(SHARE.even); remember(); });
  between.addEventListener('keydown', (e) => { const by = (across() ? { ArrowLeft: -0.05, ArrowRight: 0.05 } : { ArrowUp: -0.05, ArrowDown: 0.05 } as Record<string, number>)[e.key as 'ArrowLeft']; if (by === undefined) return; e.preventDefault(); give(layout.share + by); remember(); });
  const remember = (): void => keepPlace(uses.project().id, layout.groups.length > 1 ? layout : null);

  /* ---- A group. */
  const make = (group: Group): Part => {
    const tabs = h('div', { class: 'cl-tabs', role: 'group', 'aria-label': msg('editor.tabs') });
    const crumbs = h('nav', { class: 'cl-crumbs', 'aria-label': msg('editor.path') });
    const at = h('span', { class: 'cl-at' }, h('span'), h('span', {}, 'UTF-8'), h('span', { translate: 'no' }));
    const where = h('div', { class: 'cl-where' }, crumbs, at);
    const room = h('div', { class: 'cl-pane' });
    const picture = h('figure', { class: 'cl-picture', hidden: true });
    const splitter = button(msg('editor.split'), 'split', () => { focus(part); if (layout.groups.length > 1) one(); else two('row'); });
    const tools = button(msg('editor.options'), 'dots', (e) => { focus(part); const { active } = part.group; const from = e.currentTarget as HTMLElement; menu([...uses.tools(), ...(active ? tabItems(active, layout.at, true) : [])], { from, label: msg('editor.options') }); });
    const part: Part = { group, tabs, crumbs, where, at, picture, splitter, pane: editing.add(room), el: h('section', { class: 'cl-part' }, h('div', { class: 'cl-tabs-bar' }, tabs, splitter, tools), room, picture, where) };
    tabs.addEventListener('keydown', (e) => {
      const all = [...tabs.querySelectorAll<HTMLElement>('.cl-tab > button:first-child')];
      const now = all.indexOf(document.activeElement as HTMLElement);
      if (now < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      const to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: all.length - 1 }[e.key];
      const tab = all[now]!.parentElement!;
      if (to !== undefined) all[(to + all.length) % all.length]!.focus();
      else if (e.key === 'Delete') close(tab.dataset['path']!, Number(tab.dataset['group']));
      else return;
      e.preventDefault();
    });
    // The wheel of a mouse goes along the tabs: there is nothing above or below them.
    tabs.addEventListener('wheel', (e) => { if (tabs.scrollWidth <= tabs.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); tabs.scrollLeft += e.deltaY; }, { passive: false });
    return part;
  };
  const focus = (p: Part): void => { const at = layout.groups.indexOf(p.group); if (at >= 0 && at !== layout.at) { layout.at = at; turned(false); } };
  /** Each group of the layout has its part on the page, and keeps it while it lives. */
  function match(): void {
    const free = drawn.filter((p) => !layout.groups.includes(p.group));
    const next = layout.groups.map((g) => { const own = drawn.find((p) => p.group === g) ?? free.shift(); if (own) { own.group = g; return own; } return make(g); });
    for (const p of free) { p.pane.close(); p.el.remove(); }
    drawn.splice(0, drawn.length, ...next);
    const nodes = drawn.length > 1 ? [drawn[0]!.el, between, drawn[1]!.el] : [drawn[0]!.el];
    // Moved only when it is not already there: an editor that leaves the page loses its place and the focus.
    if (nodes.some((n, i) => el.children[i] !== n) || el.children.length !== nodes.length) { between.remove(); for (const [i, n] of nodes.entries()) if (el.children[i] !== n) el.insertBefore(n, el.children[i] ?? null); }
  }

  /* ---- What is drawn of it. */
  const dot = (tab: HTMLElement): void => {
    const path = tab.dataset['path']!;
    const f = fileAt(uses.project(), path);
    const now = Boolean(f && !f.bytes && uses.before(path) !== f.text);
    tab.toggleAttribute('data-changed', now);
    (tab.firstElementChild as HTMLElement).title = now ? msg('editor.changed', { path }) : path;
  };
  const alone = (): boolean => el.hasAttribute('data-alone');
  const tabOf = (path: string, at: number, front: boolean): HTMLElement => h('div', { class: 'cl-tab', 'data-path': path, 'data-group': String(at), 'data-here': front ? '' : null },
    h('button', { type: 'button', 'aria-current': front ? 'true' : null, title: path, translate: 'no', onclick: () => { void open(path, at); uses.turned(true); }, onpointerdown: (e: PointerEvent) => grab(e, path, at), onauxclick: (e: MouseEvent) => { if (e.button === 1) close(path, at); }, oncontextmenu: (e: MouseEvent) => { e.preventDefault(); const from = e.currentTarget as HTMLElement; menu(tabItems(path, at), { from, box: pointBox(e, from), label: msg('files.more', { name: nameOf(path) }) }); } }, fileIcon(path, Boolean(fileAt(uses.project(), path)?.bytes)), nameOf(path), h('i', { class: 'cl-tab-changed', 'aria-hidden': 'true' })),
    h('button', { type: 'button', class: 'cl-tab-close', 'aria-label': msg('editor.closeTab', { name: nameOf(path) }), onclick: () => close(path, at) }, icon('close')));
  function draw(): void {
    const many = layout.groups.length > 1;
    for (const [i, p] of drawn.entries()) {
      const now = i === layout.at;
      const { active } = p.group;
      const held = p.tabs.contains(document.activeElement) ? document.activeElement!.closest<HTMLElement>('.cl-tab')?.dataset['path'] : undefined;
      // With one editor at a time, its tabs are the ones of both groups: no file is out of reach.
      const rest = alone() && many ? layout.groups.flatMap((g, k) => (k === i ? [] : g.files.filter((f) => !p.group.files.includes(f)).map((f) => tabOf(f, k, false)))) : [];
      const own = p.group.files.map((f) => tabOf(f, i, f === active));
      const at = p.tabs.scrollLeft;
      p.tabs.replaceChildren(...(i === 0 ? [...own, ...rest] : [...rest, ...own]));
      p.tabs.scrollLeft = at;
      for (const t of p.tabs.children) dot(t as HTMLElement);
      p.tabs.querySelector('[data-here]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (held !== undefined) (p.tabs.querySelector<HTMLElement>(`[data-path="${CSS.escape(held)}"] > button`) ?? p.tabs.querySelector<HTMLElement>('[data-here] > button'))?.focus({ preventScroll: true });
      p.el.toggleAttribute('data-now', now);
      // Alone, it is the editor its parent already names; of two, each has a name, and so has the way to its file.
      const name = msg('editor.group', { number: i + 1 });
      if (many) p.el.setAttribute('aria-label', name); else p.el.removeAttribute('aria-label');
      p.crumbs.setAttribute('aria-label', many ? `${msg('editor.path')}, ${name}` : msg('editor.path'));
      p.splitter.setAttribute('aria-pressed', String(many));
      const label = many ? msg('editor.join') : msg('editor.split');
      p.splitter.setAttribute('aria-label', label); p.splitter.title = label;
      p.splitter.disabled = active === null;
      p.at.lastElementChild!.textContent = active ? spokenIn(active) : '';
      p.where.hidden = active === null;
      p.crumbs.replaceChildren(...(active ? path(active) : []));
    }
  }
  /** The way to the file: each folder opens what is in it, and the file shows where it is among the others. */
  const path = (active: string): HTMLElement[] => {
    const names = active.split('/');
    const inside = (folder: string, from: HTMLElement): void => {
      const p = uses.project();
      const below = foldersOf(p).filter((f) => parentOf(f) === folder);
      const files = p.files.filter((f) => parentOf(f.path) === folder).sort((a, b) => intl.compare(a.path, b.path));
      menu([...below.map((f): Item => ({ label: nameOf(f), icon: 'folder', run: () => inside(f, from) })), ...files.map((f, i): Item => ({ label: nameOf(f.path), icon: 'file', pressed: f.path === active, line: i === 0 && below.length > 0, run: () => { void open(f.path); uses.turned(true); } }))], { from, label: msg('editor.inside', { name: folder || p.name }) });
    };
    return [
      h('button', { type: 'button', dir: 'auto', translate: 'no', 'aria-haspopup': 'menu', onclick: (e: Event) => inside('', e.currentTarget as HTMLElement) }, uses.project().name),
      ...names.map((name, i) => (i < names.length - 1 ? h('button', { type: 'button', translate: 'no', 'aria-haspopup': 'menu', onclick: (e: Event) => inside(names.slice(0, i + 1).join('/'), e.currentTarget as HTMLElement) }, name) : h('button', { type: 'button', translate: 'no', 'aria-current': 'true', title: msg('editor.reveal'), onclick: () => uses.reveal(active) }, name))),
    ];
  };
  /** Each part shows the file in front in its group. */
  async function fill(): Promise<void> {
    await Promise.all(drawn.map(async (p) => {
      const { active } = p.group;
      const f = active === null ? null : fileAt(uses.project(), active);
      const image = Boolean(f?.bytes);
      p.picture.hidden = !image;
      p.pane.parent.hidden = image || !f;
      if (!f) { p.pane.empty(); p.el.insertBefore(uses.nothing, p.where); return; }
      if (uses.nothing.parentElement === p.el) uses.nothing.remove();
      if (!image) { await p.pane.show(f.path, f.text); return; }
      p.pane.empty();
      const at = URL.createObjectURL(new Blob([f.bytes!]));
      p.picture.replaceChildren(h('img', { alt: '', src: at, onload: () => URL.revokeObjectURL(at) }), h('figcaption', { class: 'nt-muted' }, msg('editor.image', { path: f.path })));
    }));
  }
  /** After anything that changed the layout: the page, the project and what is kept follow it. */
  function turned(asked: boolean): Promise<void> {
    const p = uses.project();
    p.open = union(layout); p.active = here(layout).active;
    match(); fit(); draw(); give(layout.share);
    remember();
    const shown = fill();
    uses.turned(asked);
    return shown;
  }
  /** Two where there is room for two: side by side, or one over the other; otherwise the one that is being written. */
  function fit(): void {
    const many = layout.groups.length > 1;
    const { clientWidth: w, clientHeight: t } = el;
    const wide = w >= 480, tall = t >= 260;
    const way: Way | null = !many || uses.narrow() ? null : !w ? layout.way : layout.way === 'row' ? (wide ? 'row' : tall ? 'column' : null) : tall ? 'column' : wide ? 'row' : null;
    if (way) el.dataset['split'] = way; else delete el.dataset['split'];
    el.toggleAttribute('data-alone', way === null);
    between.setAttribute('aria-orientation', way === 'column' ? 'horizontal' : 'vertical');
  }
  new ResizeObserver(() => { const was = alone(); fit(); if (was !== alone()) { draw(); uses.turned(false); } }).observe(el);

  /* ---- What is asked of it. */
  function open(file: string, at?: number): Promise<void> {
    if (!fileAt(uses.project(), file)) return Promise.resolve();
    const other = 1 - layout.at;
    show(layout, file, at ?? (alone() && !here(layout).files.includes(file) && layout.groups[other]?.files.includes(file) ? other : layout.at));
    return turned(false);
  }
  function close(file: string, at = layout.at): void {
    shut(layout, file, at);
    if (alone()) for (const i of [1, 0]) shut(layout, file, i);
    void turned(true);
  }
  function two(way: Way, file?: string): void { if (!uses.narrow() && split(layout, way, file)) void turned(true).then(() => pane().focus()); }
  function one(): void { join(layout); void turned(true).then(() => pane().focus()); }
  function take(file: string, from: number, to: number, index?: number, way?: Way): void { if (way) layout.way = way; if (carry(layout, file, from, to, index)) void turned(true).then(() => pane().focus()); }
  const pane = (): Pane => drawn[layout.at]!.pane;
  const step = (by: number): void => { const to = beside(layout, by); if (to) { void open(to).then(() => pane().focus()); uses.turned(true); } };
  const shift = (by: number, file = here(layout).active, at = layout.at): void => { if (!file) return; const i = layout.groups[at]!.files.indexOf(file); if (i + by >= 0 && i + by < layout.groups[at]!.files.length) take(file, at, at, by > 0 ? i + 2 : i - 1); };
  const other = (): void => { if (layout.groups.length < 2) return; layout.at = 1 - layout.at; void turned(false).then(() => pane().focus()); };
  function tabItems(file: string, at: number, whole = false): (Item | false)[] {
    const { files } = layout.groups[at]!;
    const many = layout.groups.length > 1;
    const i = files.indexOf(file);
    return [
      { label: msg('editor.close'), icon: 'close', hint: 'Alt W', line: whole, run: () => close(file, at) },
      files.length > 1 && { label: msg('editor.closeOthers'), run: () => { for (const f of files.filter((x) => x !== file)) shut(layout, f, layout.groups.findIndex((g) => g.files === files)); void open(file, layout.groups.findIndex((g) => g.files === files)); uses.turned(true); } },
      { label: msg('editor.closeAll'), run: () => { const all = [...files]; const g = layout.groups[at]!; for (const f of all) { const now = layout.groups.indexOf(g); if (now >= 0) shut(layout, f, now); } void turned(true); } },
      i > 0 && { label: msg('editor.toLeft'), line: true, run: () => shift(-1, file, at) },
      i < files.length - 1 && { label: msg('editor.toRight'), line: i <= 0, run: () => shift(1, file, at) },
      uses.narrow() && !many ? false : many ? { label: msg('editor.toOther'), icon: 'split', line: true, run: () => take(file, at, 1 - at) } : { label: msg('editor.splitRight'), icon: 'split', line: true, hint: 'Ctrl \\', run: () => two('row', file) },
      !many && !uses.narrow() && { label: msg('editor.splitDown'), run: () => two('column', file) },
      many && !uses.narrow() && { label: layout.way === 'row' ? msg('editor.stack') : msg('editor.sideBySide'), run: () => { layout.way = layout.way === 'row' ? 'column' : 'row'; void turned(true); } },
      many && { label: msg('editor.join'), run: one },
      { label: msg('files.export'), icon: 'export', line: true, run: () => { const f = fileAt(uses.project(), file)!; save(nameOf(file), new Blob([f.bytes ?? f.text], { type: 'application/octet-stream' })); } },
    ];
  }

  /* ---- A tab carried by a mouse or a pen. A finger moves the tabs along instead: for it, the places are in the menu of the editor. */
  interface Aim { to: number; index?: number; way?: Way; mark: [HTMLElement, string] }
  function aimAt(x: number, y: number, file: string, from: number): Aim | null {
    for (const [i, p] of drawn.entries()) {
      const r = p.el.getBoundingClientRect();
      if (!r.width || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const strip = p.tabs.parentElement!.getBoundingClientRect();
      if (y <= strip.bottom) {
        const own = [...p.tabs.querySelectorAll<HTMLElement>(`[data-group="${i}"]`)];
        const index = own.findIndex((t) => { const b = t.getBoundingClientRect(); return x < b.left + b.width / 2; });
        return { to: i, index: index < 0 ? own.length : index, mark: index < 0 ? [own.at(-1)!, 'after'] : [own[index]!, 'before'] };
      }
      if (layout.groups.length > 1) return i === from ? null : { to: i, mark: [p.el, 'all'] };
      // The only file has no other group to go to, and one editor at a time has no second place.
      if (p.group.files.length < 2 || uses.narrow() || !p.group.files.includes(file)) return null;
      const [right, down] = [(x - r.left) / r.width, (y - r.top) / r.height];
      return right > 0.6 && right >= down ? { to: 1, way: 'row', mark: [p.el, 'right'] } : down > 0.6 ? { to: 1, way: 'column', mark: [p.el, 'down'] } : null;
    }
    return null;
  }
  function grab(e: PointerEvent, file: string, from: number): void {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const tab = e.currentTarget as HTMLElement;
    let ghost: HTMLElement | null = null;
    let aim: Aim | null = null;
    const paint = (to: Aim | null): void => { aim?.mark[0].removeAttribute('data-drop'); aim = to; if (to) to.mark[0].dataset['drop'] = to.mark[1]; };
    const moved = (m: PointerEvent): void => {
      if (!ghost) {
        if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
        tab.setPointerCapture(e.pointerId);
        ghost = h('div', { class: 'cl-ghost', 'aria-hidden': 'true', translate: 'no' }, fileIcon(file), nameOf(file));
        el.append(ghost); el.toggleAttribute('data-carry', true);
      }
      ghost.style.transform = `translate(${m.clientX + 10}px, ${m.clientY + 8}px)`;
      paint(aimAt(m.clientX, m.clientY, file, from));
    };
    const end = (done: boolean): void => {
      removeEventListener('pointermove', moved); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); removeEventListener('keydown', escape, true);
      if (!ghost) return;
      ghost.remove(); el.removeAttribute('data-carry');
      // What was carried was not pressed. Firefox and Safari say the click in a turn of its own, after this one: it is waited for a moment, or until
      // something else is pressed.
      const quiet = (c: Event): void => { c.stopPropagation(); c.preventDefault(); over(); };
      const over = (): void => { clearTimeout(wait); removeEventListener('click', quiet, true); removeEventListener('pointerdown', over, true); removeEventListener('keydown', over, true); };
      const wait = setTimeout(over, 300);
      addEventListener('click', quiet, true); addEventListener('pointerdown', over, true); addEventListener('keydown', over, true);
      const to = aim;
      paint(null);
      if (done && to) take(file, from, to.to, to.index, to.way);
    };
    const up = (): void => end(true);
    const off = (): void => end(false);
    const escape = (k: KeyboardEvent): void => { if (k.key === 'Escape' && ghost) { k.preventDefault(); k.stopPropagation(); end(false); } };
    addEventListener('pointermove', moved); addEventListener('pointerup', up); addEventListener('pointercancel', off); addEventListener('keydown', escape, true);
  }

  match();
  return {
    el, editing, pane, open, close, two, one, other, step, shift, glyph,
    get many() { return layout.groups.length > 1; },
    get alone() { return alone(); },
    get way() { return layout.way; },
    /** Where the phone puts what goes beside the way to the file. */
    get where() { return drawn[layout.at]!.where; },
    get active() { return here(layout).active; },
    /** Another project: nothing of the one before stays. */
    load(p: Project) { editing.clear(); before = null; layout = readLayout(placeOf(p.id), (f) => Boolean(fileAt(p, f)), p.open, p.active); return turned(false); },
    dots(file?: string) { for (const p of drawn) for (const t of p.tabs.children) if (file === undefined || (t as HTMLElement).dataset['path'] === file) dot(t as HTMLElement); },
    renamed(from: string, to: string) {
      const now = (f: string): string => (f === from ? to : f.startsWith(`${from}/`) ? to + f.slice(from.length) : f);
      for (const f of union(layout)) if (now(f) !== f) editing.renamed(f, now(f));
      renamed(layout, now);
      void turned(true);
    },
    removed() { before = structuredClone(layout); for (const f of union(layout)) if (!fileAt(uses.project(), f)) editing.forget(f); prune(layout, (f) => Boolean(fileAt(uses.project(), f))); void turned(true); },
    /** The files that were deleted are back, and so are their tabs. */
    back() { if (before) layout = before; before = null; prune(layout, (f) => Boolean(fileAt(uses.project(), f))); void turned(true); },
    /** The texts changed without being written here. */
    refresh() { return fill(); },
    /** The room changed. */
    fit() { const was = alone(); fit(); if (was !== alone()) draw(); },
    redraw: draw,
  };
}
