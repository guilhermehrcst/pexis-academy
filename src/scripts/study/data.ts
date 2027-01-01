// Seus dados: what is stored, and the way to delete all of it.
import { h, mount, store } from './app.ts';
import { changed, eraseEverything, library, migration, onChange } from '../notes/store.ts';
import { readBackup, restore } from '../../lib/notes/backup.ts';
import { sanitize } from '../../lib/study/validate.ts';
import { msg } from '../../i18n/words/settings.ts';
import { intl } from '../../i18n/core.ts';
import { countProjects, eraseProjects, takeProjects } from '../code/data.ts';

const root = document.querySelector<HTMLElement>('[data-records]')!;
let message = '';
let pages = 0;
let items = 0;
let cards = 0;
let projects = 0;
let used = '';
let busy = false;
const megabytes = (n: number) => `${intl.number(n / 1024 ** 2, { maximumFractionDigits: n < 10 * 1024 ** 2 ? 1 : 0 })} MB`;
const count = async () => {
  pages = (await (await library).pages()).length + migration.unreadable;
  items = (await (await library).items()).length;
  cards = (await (await library).cards()).length;
  projects = await countProjects().catch(() => 0);
  const space = await navigator.storage?.estimate?.().catch(() => null);
  const kept = await navigator.storage?.persisted?.().catch(() => false);
  used = space?.usage === undefined ? '' : `${msg('data.takes', { size: megabytes(space.usage) })} ${kept ? msg('data.persisted') : msg('data.notPersisted')}`;
  render();
};
const files = h('input', { type: 'checkbox', checked: true });
const practice = h('input', { type: 'checkbox' });
async function work(run: () => Promise<string>): Promise<void> {
  busy = true; message = msg('data.umMomento'); render();
  try { message = await run(); } catch { message = msg('data.naoFoiPossivelTerminarNada'); }
  busy = false; render();
  root.querySelector('.st-notice')?.scrollIntoView({ block: 'center' });
  void count().catch(() => {});
}
const make = () => work(async () => {
  const { saveCopy } = await import('../notes/export.ts');
  const name = `notes-plus-${new Date().toLocaleDateString('sv')}`;
  return await saveCopy(null, store.read(), name, files.checked) ? msg('data.aCopiaJsonFoiEntregue', { name }) : msg('data.aCopiaNaoFoiFeita');
});
const bring = (file: File) => work(async () => {
  const read = readBackup(await file.text());
  if (read === 'newer') return msg('data.estaCopiaEDeUma');
  if (read === 'not-a-backup') return msg('data.naoEUmaCopiaDo', { name: file.name });
  const done = await restore(await library, read);
  const parts = ([['data.brought', done.added], ['data.videos', done.videos], ['data.cardsBrought', done.cards], ['data.beside', done.beside], ['data.same', done.same], ['data.leftOut', done.unreadable + read.damaged]] as const).flatMap(([key, count]) => (count ? [msg(key, { count })] : []));
  // A record with nothing in it is not a history: it would only empty the one that is here.
  const study = read.study as { version?: unknown; attempts?: unknown } | null;
  const history = typeof study === 'object' && study?.version === 1 && Array.isArray(study.attempts) ? sanitize(read.study as Record<string, unknown>).data : null;
  if (history && practice.checked) parts.push(store.update((d) => { Object.assign(d, history); }) ? msg('data.historicoDeEstudoSubstituidoPelo') : msg('data.oHistoricoDeEstudoNao'));
  changed();
  return `${(parts.join('; ') || msg('data.aCopiaNaoTinhaPaginas'))}.`.replace(/^./, (c) => c.toUpperCase());
});
const chooser = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
chooser.addEventListener('change', () => { const f = chooser.files?.[0]; chooser.value = ''; if (f) void bring(f); });

function render(): void {
  const data = store.read();
  const confirm = h('input', { type: 'checkbox' });
  const erase = h('button', { class: 'st-btn st-danger', type: 'button', disabled: true, onclick: async () => {
    const erased = [store.erase(), await eraseEverything(), await eraseProjects()].every(Boolean);
    [pages, items, cards, projects] = erased ? [0, 0, 0, 0] : [pages, items, cards, projects];
    message = erased ? msg('data.historicoEAnotacoesApagadosDeste') : msg('data.naoFoiPossivelApagarUse');
    render();
  } }, msg('data.apagarHistoricoEAnotacoes'));
  confirm.addEventListener('change', () => { erase.disabled = !confirm.checked; });
  const counts: [string, number][] = [
    [msg('data.paginasDeAnotacoes'), pages], [msg('data.cursosEVideos'), items], [msg('data.cards'), cards], [msg('data.projetosDeCodigo'), projects],
    [msg('data.respostasAQuestoes'), data.attempts.length], [msg('data.sessoesDeFoco'), data.sessions.length], [msg('data.simuladosEntregues'), data.exams.length],
    [msg('data.aulasAbertas'), Object.keys(data.lessons).length], [msg('data.atividadesNoPlano'), data.plan?.tasks.length ?? 0],
  ];
  root.replaceChildren(
    message ? h('p', { class: 'st-notice', role: 'status' }, message) : h('span'),
    h('div', { class: 'st-panel' }, h('h2', {}, msg('data.oQueEstaGuardadoNeste')),
      h('ul', { class: 'st-list' }, counts.map(([label, n]) => h('li', {}, h('span', {}, label), h('strong', {}, n)))),
      used ? h('p', { class: 'st-muted' }, used) : null,
      store.hasBackup() ? h('p', { class: 'st-muted' }, msg('data.haTambemUmaCopiaDe')) : null),
    h('div', { class: 'st-panel' }, h('h2', {}, msg('data.copiaDeSeguranca')),
      h('p', {}, msg('data.oQueFicaSoNeste')),
      h('label', { class: 'st-check' }, files, h('span', {}, msg('data.incluirImagensPdfsEOutros'))),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: busy, onclick: () => void make() }, msg('data.baixarUmaCopiaDeTudo'))),
      projects ? h('p', {}, msg('data.projetosAParte')) : null,
      projects ? h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: busy, onclick: () => void work(async () => { const name = `pcode-${new Date().toLocaleDateString('sv')}.zip`; return await takeProjects(name) ? msg('data.projetosEntregues', { name }) : msg('data.aCopiaNaoFoiFeita'); }) }, msg('data.baixarProjetos'))) : null,
      h('h3', {}, msg('data.trazerDeVolta')),
      h('p', {}, msg('data.nenhumaPaginaDaquiESubstituida')),
      h('label', { class: 'st-check' }, practice, h('span', {}, msg('data.trocarTambemOHistoricoDe'))),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: busy, onclick: () => chooser.click() }, msg('data.escolherUmaCopia')), chooser)),
    h('div', { class: 'st-panel' }, h('h2', {}, msg('data.apagar')),
      h('label', { class: 'st-check' }, confirm, h('span', {}, msg('data.entendoQueIssoNaoPode'))),
      projects ? h('p', { class: 'st-muted' }, msg('data.projetosJunto')) : null,
      h('div', { class: 'st-row' }, erase)),
  );
}

mount(render);
const recount = () => { count().catch(() => {}); };
recount();
onChange(recount);
