// What can be done with a project of the list without opening it (src/scripts/code/start.ts). Asked for only when a menu is.
import { LIMITS } from '../../lib/code/project.ts';
import type { Summary } from '../../lib/code/shelf.ts';
import { JOURNAL } from '../../lib/code/journal.ts';
import { writeZip } from '../../lib/code/zip.ts';
import { msg } from '../../i18n/words/code.ts';
import { menu } from '../notes/editor/pop.ts';
import { confirm } from '../notes/manage.ts';
import { toast } from '../notes/store.ts';
import { askName } from './explorer.ts';
import { shelf } from './here.ts';
import { keepPlace } from './prefs.ts';
import { save } from './save.ts';

export const fileName = (name: string): string => name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'projeto';
export function manage(from: HTMLElement, s: Summary, changed: () => void): void {
  const failed = (): void => toast(msg('save.failed'));
  /** As it is now, and not as the list says it was. */
  const whole = async () => { const p = await shelf.get(s.id).catch(() => null); if (!p) { toast(msg('project.missing')); changed(); } return p; };
  menu([
    { label: msg('home.open'), icon: 'folder', run: () => { location.hash = s.id; } },
    { label: msg('project.rename'), icon: 'pencil', run: () => askName(from, msg('project.name'), s.name, msg('files.rename'), (name) => {
      if (!name) return 'empty';
      void whole().then(async (p) => { if (!p) return; if ((await shelf.keep({ ...p, name: name.slice(0, LIMITS.title) })).result !== 'kept') failed(); changed(); }).catch(failed);
      return null;
    }) },
    { label: msg('project.export'), icon: 'export', run: () => { void whole().then((p) => { if (p) save(`${fileName(p.name)}.zip`, writeZip(p.files, p.folders)); }).catch(failed); } },
    { label: msg('project.delete'), icon: 'trash', danger: true, line: true, run: () => confirm(from, `${msg('project.deleteAsk', { name: s.name })} ${msg('project.deleteText')}`, msg('project.delete'), () => {
      void shelf.remove(s.id).then(() => { try { localStorage.removeItem(`${JOURNAL}:${s.id}`); } catch { /* There was none. */ } keepPlace(s.id, null); toast(msg('project.deleted', { name: s.name })); changed(); }).catch(failed);
    }) },
  ], { from, label: msg('bar.name', { name: s.name }) });
}
