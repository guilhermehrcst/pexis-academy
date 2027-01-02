// The settings of PCode: what the device prefers, what the project asks for, and where everything is kept.
import { LANGUAGES, type LanguageId } from '../../lib/code/languages.ts';
import type { Project } from '../../lib/code/project.ts';
import { intl } from '../../i18n/core.ts';
import { msg } from '../../i18n/words/code.ts';
import { h } from '../study/app.ts';
import { toast } from '../notes/store.ts';
import { takeProjects } from './data.ts';
import { orbit } from './orbit.ts';
import { keepPrefs, LINES, prefs, SIZES } from './prefs.ts';

export interface SettingUses { project(): Project; /** The look of the editor changed. */ dress(): void; /** Orbit comes or goes. */ orbit(): void; touched(): void; /** What was written is kept before it is taken away. */ keep(): Promise<void>; reset(): void; size(): number; speak(id: LanguageId): void }
/** `choices`: the theme, which is of the whole site. */
export function settingsView(el: HTMLElement, choices: HTMLElement, uses: SettingUses): void {
  const project = uses.project();
  const changed = (): void => { keepPrefs(); uses.dress(); };
  const check = (label: string, on: boolean, run: (on: boolean) => void): HTMLElement => { const box = h('input', { type: 'checkbox', checked: on, onchange: () => run(box.checked) }); return h('label', { class: 'cl-check' }, box, h('span', {}, label)); };
  const choose = (label: string, list: readonly number[], now: number, text: (n: number) => string, run: (n: number) => void): HTMLElement => { const s = h('select', { onchange: () => run(Number(s.value)) }, ...list.map((n) => h('option', { value: String(n), selected: n === now }, text(n)))); return h('label', { class: 'cl-choose' }, h('span', {}, label), s); };
  const part = (title: string, ...inside: (HTMLElement | null)[]): HTMLElement => h('section', {}, h('h3', {}, title), ...inside);
  const speaks = h('select', { translate: 'no', onchange: () => uses.speak(speaks.value as LanguageId) }, ...LANGUAGES.map((l) => h('option', { value: l.id, selected: l.id === project.language }, l.name)));
  const again = (): void => settingsView(el, choices, uses);
  choices.hidden = false;
  const robot = orbit(40);
  el.replaceChildren(
    part(msg('set.look'), choices, h('div', { class: 'cl-orbit' }, robot.el, h('div', {}, check(msg('set.orbit'), prefs.orbit, (on) => { prefs.orbit = on; keepPrefs(); uses.orbit(); robot.tell('greet'); }), h('p', { class: 'nt-muted nt-small' }, msg('set.orbitAbout'))))),
    part(msg('set.editor'),
      choose(msg('set.font'), SIZES, uses.size(), (n) => `${n} px`, (n) => { prefs.size = n; changed(); }),
      choose(msg('set.line'), LINES, prefs.line, (n) => intl.number(n, { maximumFractionDigits: 2 }), (n) => { prefs.line = n; changed(); }),
      check(msg('set.ligatures'), prefs.ligatures, (on) => { prefs.ligatures = on; changed(); }), check(msg('set.wrap'), prefs.wrap, (on) => { prefs.wrap = on; changed(); }), check(msg('set.minimap'), prefs.minimap, (on) => { prefs.minimap = on; changed(); })),
    part(msg('set.running'),
      h('label', { class: 'cl-choose' }, h('span', {}, msg('bar.language')), speaks),
      choose(msg('set.seconds'), [5, 10, 30, 60], project.settings.seconds, (count) => msg('set.secondsN', { count }), (n) => { project.settings.seconds = n; uses.touched(); }),
      project.language === 'sql' ? check(msg('set.keepDb'), project.settings.keepDb, (on) => { project.settings.keepDb = on; if (!on) project.db = null; uses.touched(); again(); }) : null,
      h('button', { type: 'button', class: 'nt-btn', onclick: () => { uses.reset(); toast(msg('set.resetDone')); } }, msg('set.reset')),
      project.db ? h('button', { type: 'button', class: 'nt-btn', onclick: () => { project.db = null; uses.touched(); again(); toast(msg('set.resetDbDone')); } }, msg('set.resetDb')) : null,
      h('p', { class: 'nt-muted nt-small' }, msg('set.safe'))),
    part(msg('set.kept'), h('p', { class: 'nt-small' }, msg('home.kept')), h('button', { type: 'button', class: 'nt-btn', onclick: () => { void uses.keep().then(() => takeProjects(`${msg('set.backupName')}.zip`)).then((ok) => { if (!ok) toast(msg('save.failed')); }, () => toast(msg('save.failed'))); } }, msg('set.backup')), h('p', { class: 'nt-muted nt-small' }, msg('set.backupAbout'))));
}
