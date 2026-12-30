// Seus dados: what is stored, and the way to delete all of it.
import { h, mount, store } from './app.ts';
import { changed, eraseEverything, library, migration, onChange } from '../notes/store.ts';
import { readBackup, restore } from '../../lib/notes/backup.ts';
import { sanitize } from '../../lib/study/validate.ts';

const root = document.querySelector<HTMLElement>('[data-records]')!;
let message = '';
let pages = 0;
let used = '';
let busy = false;
const megabytes = (n: number) => `${(n / 1024 ** 2).toLocaleString('pt-BR', { maximumFractionDigits: n < 10 * 1024 ** 2 ? 1 : 0 })} MB`;
const count = async () => {
  pages = (await (await library).pages()).length + migration.unreadable;
  const space = await navigator.storage?.estimate?.().catch(() => null);
  const kept = await navigator.storage?.persisted?.().catch(() => false);
  used = space?.usage === undefined ? '' : `Tudo isso ocupa cerca de ${megabytes(space.usage)}. ${kept ? 'O navegador se comprometeu a não apagar por falta de espaço.' : 'O navegador ainda pode apagar se faltar espaço.'}`;
  render();
};
const files = h('input', { type: 'checkbox', checked: true });
const practice = h('input', { type: 'checkbox' });
async function work(run: () => Promise<string>): Promise<void> {
  busy = true; message = 'Um momento…'; render();
  try { message = await run(); } catch { message = 'Não foi possível terminar. Nada foi mudado.'; }
  busy = false; render();
  root.querySelector('.st-notice')?.scrollIntoView({ block: 'center' });
  void count().catch(() => {});
}
const make = () => work(async () => {
  const { saveCopy } = await import('../notes/export.ts');
  const name = `notes-plus-${new Date().toLocaleDateString('sv')}`;
  return await saveCopy(null, store.read(), name, files.checked) ? `A cópia ${name}.json foi entregue ao navegador para baixar. Confira se ela chegou e guarde-a fora deste aparelho.` : 'A cópia não foi feita.';
});
const bring = (file: File) => work(async () => {
  const read = readBackup(await file.text());
  if (read === 'newer') return 'Esta cópia é de uma versão mais nova do Notes+. Recarregue a página e tente de novo.';
  if (read === 'not-a-backup') return `“${file.name}” não é uma cópia do Notes+, ou está incompleta. Nada foi mudado.`;
  const done = await restore(await library, read);
  const say = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
  const parts = [...say(done.added, 'página trazida', 'páginas trazidas'), ...say(done.beside, 'veio como cópia ao lado da que está aqui', 'vieram como cópias ao lado das que estão aqui'), ...say(done.same, 'já estava igual', 'já estavam iguais'), ...say(done.unreadable + read.damaged, 'registro não pôde ser lido e ficou de fora', 'registros não puderam ser lidos e ficaram de fora')];
  const history = typeof read.study === 'object' && read.study !== null && (read.study as { version?: unknown }).version === 1 ? sanitize(read.study as Record<string, unknown>).data : null;
  if (history && practice.checked) parts.push(store.update((d) => { Object.assign(d, history); }) ? 'histórico de estudo substituído pelo da cópia' : 'o histórico de estudo não pôde ser gravado');
  changed();
  return `${(parts.join('; ') || 'a cópia não tinha páginas')}.`.replace(/^./, (c) => c.toUpperCase());
});
const chooser = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
chooser.addEventListener('change', () => { const f = chooser.files?.[0]; chooser.value = ''; if (f) void bring(f); });

function render(): void {
  const data = store.read();
  const confirm = h('input', { type: 'checkbox' });
  const erase = h('button', { class: 'st-btn st-danger', type: 'button', disabled: true, onclick: async () => {
    const erased = [store.erase(), await eraseEverything()].every(Boolean);
    pages = erased ? 0 : pages;
    message = erased ? 'Histórico e anotações apagados deste navegador.' : 'Não foi possível apagar. Use a opção de limpar dados do site no navegador.';
    render();
  } }, 'Apagar histórico e anotações');
  confirm.addEventListener('change', () => { erase.disabled = !confirm.checked; });
  const counts: [string, number][] = [
    ['Páginas de anotações', pages],
    ['Respostas a questões', data.attempts.length], ['Sessões de foco', data.sessions.length], ['Simulados entregues', data.exams.length],
    ['Aulas abertas', Object.keys(data.lessons).length], ['Atividades no plano', data.plan?.tasks.length ?? 0],
  ];
  root.replaceChildren(
    message ? h('p', { class: 'st-notice', role: 'status' }, message) : h('span'),
    h('div', { class: 'st-panel' }, h('h2', {}, 'O que está guardado neste navegador'),
      h('ul', { class: 'st-list' }, counts.map(([label, n]) => h('li', {}, h('span', {}, label), h('strong', {}, n)))),
      used ? h('p', { class: 'st-muted' }, used) : null,
      store.hasBackup() ? h('p', { class: 'st-muted' }, 'Há também uma cópia de dados que não puderam ser lidos. Ela é apagada junto.') : null),
    h('div', { class: 'st-panel' }, h('h2', {}, 'Cópia de segurança'),
      h('p', {}, 'O que fica só neste navegador não é uma cópia de segurança. Baixe uma de vez em quando e guarde em outro lugar: é o único jeito de recuperar tudo, ou de levar para outro aparelho.'),
      h('label', { class: 'st-check' }, files, h('span', {}, 'Incluir imagens, PDFs e outros arquivos')),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: busy, onclick: () => void make() }, 'Baixar uma cópia de tudo')),
      h('h3', {}, 'Trazer de volta'),
      h('p', {}, 'Nenhuma página daqui é substituída. A que for diferente vem como uma cópia, ao lado.'),
      h('label', { class: 'st-check' }, practice, h('span', {}, 'Trocar também o histórico de estudo deste navegador (respostas, plano, simulados) pelo da cópia')),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn', type: 'button', disabled: busy, onclick: () => chooser.click() }, 'Escolher uma cópia…'), chooser)),
    h('div', { class: 'st-panel' }, h('h2', {}, 'Apagar'),
      h('label', { class: 'st-check' }, confirm, h('span', {}, 'Entendo que isso não pode ser desfeito e já exportei as páginas que quero guardar.')),
      h('div', { class: 'st-row' }, erase)),
  );
}

mount(render);
const recount = () => { count().catch(() => {}); };
recount();
onChange(recount);
