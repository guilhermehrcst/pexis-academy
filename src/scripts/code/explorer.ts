// The files of the project, and what can be done with them.
import { addFile, addFolder, fileAt, foldersOf, freePath, join, move, nameOf, parentOf, remove, within, type Bad, type Project } from '../../lib/code/project.ts';
import { extensionOf } from '../../lib/code/languages.ts';
import { asFile, ZIP_BYTES } from '../../lib/code/zip.ts';
import { msg } from '../../i18n/words/code.ts';
import { intl } from '../../i18n/core.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { fileIcon, glyph } from './icons.ts';
import { button, menu, pop, type Item } from '../notes/editor/pop.ts';
import { fold } from '../../lib/notes/find.ts';
import { confirm } from '../notes/manage.ts';
import { appear } from '../notes/motion.ts';
import { toast } from '../notes/store.ts';
import { save } from './save.ts';

export interface Uses {
  project(): Project;
  open(path: string): void;
  /** The files changed: what is drawn from them is drawn again, and they are kept. */
  changed(what?: { renamed?: [string, string]; removed?: string; /** What was deleted is here again. */ back?: true }): void;
  /** Something is about to be deleted. */
  before(): void;
}
/** Where a menu opens when it was asked for at a point; from the keyboard there is no point, and it opens beside the thing. */
export const pointBox = (e: MouseEvent, or: HTMLElement): (() => DOMRect) => (e.clientX || e.clientY ? () => new DOMRect(e.clientX, e.clientY - 6, 0, 0) : () => or.getBoundingClientRect());
export const sayBad = (bad: Bad): void => toast(msg(`bad.${bad}`));
/** A name, asked beside what opened the question; it stays open until the name can be used. */
export function askName(from: HTMLElement, label: string, value: string, yes: string, done: (name: string) => Bad | null): void {
  const field = h('input', { type: 'text', 'aria-label': label, placeholder: label, maxlength: '240', value, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  const wrong = h('p', { class: 'nt-danger nt-small', role: 'alert' });
  const keep = () => { const bad = done(field.value.trim()); if (bad) { wrong.textContent = msg(`bad.${bad}`); field.setAttribute('aria-invalid', 'true'); field.focus(); } else p.close(true); };
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); keep(); } });
  const p = pop([h('div', { class: 'nt-row' }, field, h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: keep }, yes)), wrong], { from, label });
  field.focus();
  const dot = value.lastIndexOf('.');
  field.setSelectionRange(value.lastIndexOf('/') + 1, dot > 0 ? dot : value.length);
}

export function explorer(uses: Uses): { el: HTMLElement; draw(): void; create(): void; /** Shows where a file is in the tree. */ reveal(path: string): void; bring(files: readonly File[], folder?: string): Promise<void> } {
  const shut = new Set<string>();
  const tree = h('ul', { class: 'cl-tree', role: 'list', 'aria-label': msg('files.tree') });
  const pick = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => { void bring([...pick.files!]); pick.value = ''; } });

  const newFile = button(msg('files.new'), 'plus', () => create(newFile, ''));
  const create = (from: HTMLElement, folder: string): void => askName(from, msg('files.name'), folder ? `${folder}/` : '', msg('files.create'), (name) => {
    const p = uses.project();
    const bad = addFile(p, { path: name.replace(/^\/+/, ''), text: '' });
    if (bad) return bad;
    shut.delete(parentOf(name));
    uses.changed();
    uses.open(name.replace(/^\/+/, ''));
    return null;
  });
  const createFolder = (from: HTMLElement, folder: string): void => askName(from, msg('files.folderName'), '', msg('files.create'), (name) => { const bad = addFolder(uses.project(), join(folder, name)); if (!bad) uses.changed(); return bad; });
  const rename = (from: HTMLElement, path: string): void => askName(from, msg('files.rename'), nameOf(path), msg('files.rename'), (name) => {
    if (name.includes('/')) return 'characters';
    const to = join(parentOf(path), name);
    const bad = move(uses.project(), path, to);
    if (!bad) uses.changed({ renamed: [path, to] });
    return bad;
  });
  const moveTo = (from: HTMLElement, path: string): void => {
    const places = ['', ...foldersOf(uses.project()).filter((f) => f !== path && !within(f, path))].filter((f) => f !== parentOf(path));
    menu(places.map((f): Item => ({ label: f || msg('files.root'), icon: 'folder', run: () => { const to = join(f, nameOf(path)); const bad = move(uses.project(), path, to); if (bad) sayBad(bad); else uses.changed({ renamed: [path, to] }); } })), { from, label: msg('files.moveTo', { name: nameOf(path) }) });
  };
  /** A file leaves at once and can be called back; a folder takes everything in it, and is asked about first. Either way the texts stay in the
   *  local history of the project. */
  const erase = (from: HTMLElement, path: string): void => {
    const p = uses.project();
    const inside = p.files.filter((f) => within(f.path, path));
    const go = (): void => {
      uses.before();
      const files = structuredClone(p.files.filter((f) => f.path === path || within(f.path, path)));
      const folders = p.folders.filter((f) => f === path || within(f, path));
      const { id, main } = p;
      remove(p, path);
      uses.changed({ removed: path });
      toast(msg('files.deleted', { name: nameOf(path) }), { label: msg('files.undo'), run: () => {
        const now = uses.project();
        if (now.id !== id) return;
        // Only what left comes back: what was written since, and a file that took the same name, stay as they are.
        for (const f of files) if (!fileAt(now, f.path)) now.files.push(f);
        for (const f of folders) if (!now.folders.includes(f)) now.folders.push(f);
        if (fileAt(now, main)) now.main = main;
        uses.changed({ back: true });
      } });
    };
    if (inside.length) confirm(from, msg('files.deleteFolder', { name: nameOf(path), count: inside.length }), msg('files.delete'), go); else go();
  };
  const download = (path: string): void => { const f = fileAt(uses.project(), path)!; save(nameOf(path), new Blob([f.bytes ?? f.text], { type: 'application/octet-stream' })); };
  const options = (from: HTMLElement, path: string, folder: boolean, box?: () => DOMRect): void => {
    const p = uses.project();
    menu([
      folder && { label: msg('files.new'), icon: 'file', run: () => create(from, path) },
      folder && { label: msg('files.newFolder'), icon: 'folder', run: () => createFolder(from, path) },
      !folder && path !== p.main && !fileAt(p, path)?.bytes && extensionOf(path) === extensionOf(p.main || path) && { label: msg('files.main'), icon: 'play', run: () => { p.main = path; uses.changed(); } },
      { label: msg('files.rename'), icon: 'pencil', line: folder, run: () => rename(from, path) },
      !folder && { label: msg('files.duplicate'), icon: 'copy', run: () => { const f = fileAt(p, path)!; const to = freePath(p, path); const bad = addFile(p, { ...f, path: to }); if (bad) { sayBad(bad); return; } uses.changed(); uses.open(to); } },
      { label: msg('files.move'), icon: 'folder', run: () => moveTo(from, path) },
      !folder && { label: msg('files.export'), icon: 'export', run: () => download(path) },
      { label: msg('files.delete'), icon: 'trash', danger: true, line: true, run: () => erase(from, path) },
    ], { from, ...(box ? { box } : {}), label: msg('files.more', { name: nameOf(path) }) });
  };
  /** What is asked for with the other button of the mouse, or with a finger that stays: a file, a folder, or the project itself. */
  tree.addEventListener('contextmenu', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('.cl-row');
    const head = row?.querySelector<HTMLElement>('.cl-file');
    e.preventDefault();
    const box = pointBox(e, head ?? tree);
    if (head) options(head, head.dataset['path']!, head.hasAttribute('aria-expanded'), box);
    else menu([{ label: msg('files.new'), icon: 'file', run: () => create(newFile, '') }, { label: msg('files.newFolder'), icon: 'folder', run: () => createFolder(newFile, '') }, { label: msg('files.import'), icon: 'export', run: () => pick.click() }], { from: newFile, box, label: msg('files.tree') });
  });
  tree.addEventListener('keydown', (e) => {
    const rows = [...tree.querySelectorAll<HTMLElement>('.cl-file')].filter((r) => !r.closest('[hidden]'));
    const now = (e.target as Element).closest<HTMLElement>('.cl-file');
    const at = now ? rows.indexOf(now) : -1;
    if (!now || at < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const path = now.dataset['path']!;
    const open = now.getAttribute('aria-expanded');
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const [into, out] = ['ArrowRight', 'ArrowLeft'];
    if (step) rows[at + step]?.focus();
    else if (e.key === 'Home') rows[0]!.focus();
    else if (e.key === 'End') rows.at(-1)!.focus();
    else if (e.key === into && open !== null) { if (open === 'false') now.click(); else rows[at + 1]?.focus(); }
    else if (e.key === out) { if (open === 'true') now.click(); else rows.find((r) => r.dataset['path'] === parentOf(path))?.focus(); }
    else if (e.key === 'F2') rename(now, path);
    else if (e.key === 'Delete') erase(now, path);
    else return;
    e.preventDefault();
  });

  async function bring(files: readonly File[], folder = ''): Promise<void> {
    const p = uses.project();
    let first = '';
    for (const file of files) {
      if (file.size > ZIP_BYTES) { sayBad('big'); continue; }
      const made = asFile(join(folder, file.name.normalize('NFC')), new Uint8Array(await file.arrayBuffer()));
      if (!made) { sayBad('kind'); continue; }
      made.path = freePath(p, made.path);
      const bad = addFile(p, made);
      if (bad) { sayBad(bad); continue; }
      first ||= made.path;
    }
    if (first) { uses.changed(); uses.open(first); }
  }

  /** Only the files whose name has what was asked, in their folders. */
  const asked = h('input', { type: 'search', hidden: true, 'aria-label': msg('files.filter'), placeholder: msg('files.filter'), oninput: () => draw() });
  const filter = button(msg('files.filter'), 'search', () => { asked.hidden = !asked.hidden; filter.setAttribute('aria-expanded', String(!asked.hidden)); if (asked.hidden) { asked.value = ''; draw(); } else asked.focus(); }, { 'aria-expanded': 'false' });
  asked.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); filter.click(); filter.focus(); } else if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); tree.querySelector<HTMLElement>('.cl-file:not([aria-expanded])')?.focus(); } });
  const level = (p: Project, at: string, depth: number): HTMLElement[] => {
    const words = fold(asked.value.trim());
    const fits = (path: string): boolean => !words || fold(path).includes(words);
    const here = foldersOf(p).filter((f) => parentOf(f) === at && (!words || p.files.some((x) => within(x.path, f) && fits(x.path)))).map((f) => {
      const open = Boolean(words) || !shut.has(f);
      const inside = h('ul', { role: 'list', style: `--in:${depth + 1}`, hidden: !open }, ...level(p, f, depth + 1));
      const head = h('button', { type: 'button', class: 'cl-file', 'data-path': f, style: `--deep:${depth}`, 'aria-expanded': String(open), onclick: () => { const now = shut.has(f); if (now) shut.delete(f); else shut.add(f); head.setAttribute('aria-expanded', String(now)); inside.hidden = !now; if (now) appear(inside); } }, icon('fold'), icon('folder'), h('span', { translate: 'no' }, nameOf(f)));
      return h('li', {}, h('div', { class: 'cl-row' }, head, button(msg('files.more', { name: nameOf(f) }), 'dots', (e) => options(e.currentTarget as HTMLElement, f, true))), inside);
    });
    const files = p.files.filter((f) => parentOf(f.path) === at && fits(f.path)).sort((a, b) => intl.compare(a.path, b.path)).map(({ path, bytes }) => h('li', {}, h('div', { class: 'cl-row', 'data-here': path === p.active ? '' : null },
      h('button', { type: 'button', class: 'cl-file', 'data-path': path, style: `--deep:${depth}`, 'aria-current': path === p.active ? 'true' : null, onclick: () => uses.open(path) }, fileIcon(path, Boolean(bytes)), h('span', { translate: 'no' }, nameOf(path)), path === p.main ? h('span', { class: 'cl-main', title: msg('files.isMain') }, icon('play'), h('span', { class: 'sr-only' }, msg('files.isMain'))) : null),
      button(msg('files.more', { name: nameOf(path) }), 'dots', (e) => options(e.currentTarget as HTMLElement, path, false)))));
    return [...here, ...files];
  };
  const newFolder = button(msg('files.newFolder'), 'folder', () => createFolder(newFolder, ''));
  newFile.replaceChildren(glyph('new-file')); newFolder.replaceChildren(glyph('new-folder'));
  const el = h('div', { class: 'cl-files' }, h('div', { class: 'cl-files-bar' },
    newFile, newFolder,
    button(msg('files.import'), 'export', () => pick.click(), { class: 'nt-btn nt-quiet nt-square cl-in' }), h('span', { class: 'cl-gap' }), filter), asked, tree, pick);
  function draw(): void {
    const p = uses.project();
    // Drawn again under the hand that is on it: the same file keeps the focus.
    const held = tree.contains(document.activeElement) ? (document.activeElement as HTMLElement).closest('.cl-row')?.querySelector<HTMLElement>('.cl-file')?.dataset['path'] : undefined;
    const rows = level(p, '', 0);
    tree.replaceChildren(...(rows.length ? rows : [h('li', { class: 'nt-muted' }, msg(asked.value.trim() ? 'search.none' : 'files.empty'))]));
    if (held !== undefined) (tree.querySelector<HTMLElement>(`[data-path="${CSS.escape(held)}"]`) ?? tree.querySelector<HTMLElement>('.cl-file'))?.focus({ preventScroll: true });
  }
  return {
    el, bring, create: () => create(newFile, ''), draw,
    reveal(path) {
      for (let f = parentOf(path); f; f = parentOf(f)) shut.delete(f);
      if (asked.value) { asked.value = ''; asked.hidden = true; filter.setAttribute('aria-expanded', 'false'); }
      draw();
      const row = tree.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
      row?.scrollIntoView({ block: 'nearest' }); row?.focus({ preventScroll: true });
    },
  };
}
