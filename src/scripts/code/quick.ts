// The window of commands: files, projects, examples and what the keyboard can ask for, found by their words. All of it is in this
// page; nothing is asked of anyone.
import { find } from '../../lib/notes/find.ts';
import type { IconId } from '../../lib/notes/icons.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { icon } from '../notes/dom.ts';
import { fileIcon } from './icons.ts';

export interface Entry { title: string; kind: string; icon: IconId; run(): void; more?: string; keys?: string; /** Of a file: it has the icon of its language. */ file?: string; /** Text of a person or of a program, not of the interface. */ own?: boolean }
let dialog: HTMLDialogElement | null = null;
/** `first`: what is shown before a word is written. */
export function quick(label: string, entries: () => Promise<Entry[]>, first: readonly Entry[]): void {
  if (dialog?.open) { dialog.close(); return; }
  let all: readonly Entry[] = first;
  let shown: readonly Entry[] = [];
  let at = 0;
  const list = h('ul', { role: 'listbox', id: 'cl-quick', 'aria-label': msg('quick.results') });
  const none = h('p', { role: 'status' });
  const field = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cl-quick', 'aria-autocomplete': 'list', 'aria-label': label, placeholder: label, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
  const el = h('dialog', { class: 'nt-find cl-quick', 'aria-label': label }, h('div', { class: 'nt-find-field' }, icon('search'), field), list, none);
  const go = (entry: Entry | undefined): void => { if (!entry) return; el.close(); entry.run(); };
  const point = (i: number): void => {
    at = i;
    [...list.children].forEach((li, n) => { li.setAttribute('aria-selected', String(n === i)); if (n === i) li.scrollIntoView({ block: 'nearest' }); });
    if (shown[i]) field.setAttribute('aria-activedescendant', `cl-quick-${i}`); else field.removeAttribute('aria-activedescendant');
  };
  const draw = (): void => {
    const asked = field.value.trim();
    shown = asked ? find(all, asked, 12) : first.slice(0, 12);
    list.replaceChildren(...shown.map((e, i) => h('li', { role: 'option', id: `cl-quick-${i}`, 'aria-selected': 'false', onclick: () => go(e), onpointermove: () => { if (at !== i) point(i); } }, e.file ? fileIcon(e.file) : icon(e.icon), h('span', { translate: e.own ? 'no' : null, dir: 'auto' }, e.title), e.keys ? h('kbd', {}, e.keys) : h('small', {}, e.kind))));
    none.textContent = shown.length ? '' : msg('search.none');
    none.hidden = shown.length > 0;
    point(0);
  };
  field.addEventListener('input', draw);
  field.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && shown.length) { e.preventDefault(); point((at + step + shown.length) % shown.length); }
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(shown[at]); }
  });
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
  el.addEventListener('close', () => { el.remove(); dialog = null; });
  dialog = el;
  document.body.append(el);
  draw();
  void entries().then((more) => { all = more; if (el.open && field.value.trim()) draw(); });
  el.showModal();
  field.focus();
}
