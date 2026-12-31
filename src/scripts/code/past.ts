// The versions of a project that this browser kept by itself, and what is different between one of them and the project as it is.
import { around, diff, type Version } from '../../lib/code/history.ts';
import { addFile, fileAt, type Project } from '../../lib/code/project.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';

export const when = (at: number): string => intl.date(at, new Date(at).toDateString() === new Date().toDateString() ? { timeStyle: 'medium' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' });
export function versionList(el: HTMLElement, versions: readonly Version[], open: (v: Version) => void): void {
  el.replaceChildren(...(versions.length ? versions.map((v) => h('li', {}, h('button', { type: 'button', class: 'cl-file', onclick: () => open(v) }, icon('history'), h('span', {}, when(v.at)), h('small', {}, msg(`past.${v.why}`))))) : [h('li', { class: 'nt-muted nt-small' }, msg('past.none'))]));
}
/** The texts go back to what they were; a file made since stays where it is. */
export function restore(project: Project, version: Version, only?: string): void {
  for (const f of version.files) {
    if (only && f.path !== only) continue;
    const now = fileAt(project, f.path);
    if (now && !now.bytes) now.text = f.text; else if (!now) addFile(project, { ...f });
  }
}
export function versionView(el: HTMLElement, project: Project, version: Version, back: (only?: string) => void): void {
  const changed = version.files.map((f) => ({ ...f, now: fileAt(project, f.path)?.text ?? null })).filter((f) => f.now !== f.text);
  const later = project.files.filter((f) => !f.bytes && !version.files.some((v) => v.path === f.path));
  el.replaceChildren(h('article', { class: 'cl-past' },
    h('h2', {}, msg('past.of', { when: when(version.at) })), h('p', { class: 'nt-muted nt-small' }, msg('past.about')),
    changed.length ? h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: () => back() }, icon('undo'), h('span', {}, msg('past.restore'))) : h('p', {}, msg('past.same')),
    ...changed.map((f) => h('section', {}, h('h3', {}, h('span', { translate: 'no' }, f.path), h('button', { type: 'button', class: 'nt-btn nt-quiet', onclick: () => back(f.path) }, msg('past.restoreFile'))),
      h('pre', { class: 'cl-diff', translate: 'no', tabindex: '0' }, ...around(diff(f.now ?? '', f.text)).map((c) => (c ? h(c.kind === 'in' ? 'ins' : c.kind === 'out' ? 'del' : 'span', {}, `${c.kind === 'in' ? '+' : c.kind === 'out' ? '-' : ' '} ${c.text}\n`) : h('i', {}, '…\n')))))),
    later.length ? h('p', { class: 'nt-muted nt-small' }, msg('past.later', { names: later.map((f) => f.path).slice(0, 5).join(', ') })) : null));
}
