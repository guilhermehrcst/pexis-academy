// Seus dados: what is stored, and the way to delete all of it.
import { h, mount, store } from './app.ts';
import { notes } from '../notes/store.ts';

const root = document.querySelector<HTMLElement>('[data-records]')!;
let message = '';

function render(): void {
  const data = store.read();
  const pages = notes.list();
  const confirm = h('input', { type: 'checkbox' });
  const erase = h('button', { class: 'st-btn st-danger', type: 'button', disabled: true, onclick: () => {
    const erased = [store.erase(), notes.eraseAll()].every(Boolean);
    document.dispatchEvent(new CustomEvent('notes:changed'));
    message = erased ? 'Histórico e anotações apagados deste navegador.' : 'Não foi possível apagar. Use a opção de limpar dados do site no navegador.';
    render();
  } }, 'Apagar histórico e anotações');
  confirm.addEventListener('change', () => { erase.disabled = !confirm.checked; });
  const counts: [string, number][] = [
    ['Páginas de anotações', pages.notes.length + pages.unreadable],
    ['Respostas a questões', data.attempts.length], ['Sessões de foco', data.sessions.length], ['Simulados entregues', data.exams.length],
    ['Aulas abertas', Object.keys(data.lessons).length], ['Atividades no plano', data.plan?.tasks.length ?? 0],
  ];
  root.replaceChildren(
    message ? h('p', { class: 'st-notice', role: 'status' }, message) : h('span'),
    h('div', { class: 'st-panel' }, h('h2', {}, 'O que está guardado neste navegador'),
      h('ul', { class: 'st-list' }, counts.map(([label, n]) => h('li', {}, h('span', {}, label), h('strong', {}, n)))),
      store.hasBackup() ? h('p', { class: 'st-muted' }, 'Há também uma cópia de dados que não puderam ser lidos. Ela é apagada junto.') : null),
    h('div', { class: 'st-panel' }, h('h2', {}, 'Apagar'),
      h('label', { class: 'st-check' }, confirm, h('span', {}, 'Entendo que isso não pode ser desfeito e já exportei as páginas que quero guardar.')),
      h('div', { class: 'st-row' }, erase)),
  );
}

mount(render);
