// The practice exam: choose, answer (navigating and marking), hand in, read the correction. The running exam
// is saved at every change, so closing the tab loses nothing; the clock is the deadline, not a counter.
import { QUESTIONS, TOPIC_LABEL } from '../../content/study/index.ts';
import { finishExam, isExpired, pickQuestions, scoreByTopic, startExam } from '../../lib/study/exam.ts';
import { TOPIC_IDS, type ActiveExam, type Answer, type ExamResult } from '../../lib/study/types.ts';
import { banner, dateTime, h, meter, saveWarning, store, url } from './app.ts';
import { answerInput, explanationBox } from './quiz.ts';

const root = document.querySelector<HTMLElement>('[data-exam]')!;
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
let exam: ActiveExam | null = null;
let clock = 0;
let confirming = false;

const persist = () => saveWarning(store.update((data) => { data.activeExam = exam; }));

function submit(): void {
  if (!exam) return;
  window.clearInterval(clock);
  const current = exam;
  const now = Date.now();
  const { result, attempts } = finishExam(current, QUESTIONS, now);
  // Idempotent: a second tab, or a second click, finds the result already there and adds nothing.
  saveWarning(store.update((data) => {
    data.activeExam = null;
    if (data.exams.some((e) => e.id === result.id)) return;
    data.exams.push(result);
    data.attempts.push(...attempts);
  }));
  exam = null;
  showResult(store.read().exams.find((e) => e.id === result.id) ?? result);
}

function showSetup(): void {
  const count = h('select', { name: 'count' }, [5, 10, 20, 30].map((n) => h('option', { value: String(n), selected: n === 10 }, `${n} questões`)));
  const time = h('select', { name: 'time' }, h('option', { value: '0' }, 'Sem cronômetro'), h('option', { value: '2' }, '2 min por questão'), h('option', { value: '3' }, '3 min por questão'));
  const boxes = TOPIC_IDS.map((t) => h('input', { type: 'checkbox', value: t, checked: true }));
  const error = h('p', { class: 'st-notice', role: 'alert', hidden: true }, 'Escolha ao menos um assunto.');
  const past = [...store.read().exams].reverse();
  root.replaceChildren(
    h('form', { class: 'st-panel', onsubmit: (e: Event) => {
      e.preventDefault();
      const topics = TOPIC_IDS.filter((_, i) => boxes[i]!.checked);
      error.hidden = topics.length > 0;
      if (!topics.length) return;
      const now = Date.now();
      const questions = pickQuestions(QUESTIONS, topics, Number(count.value), now % 2147483647);
      exam = startExam(questions, Number(time.value) * questions.length || null, now);
      persist();
      showRunning(true);
    } },
      h('h2', {}, 'Montar simulado de Matemática'),
      h('fieldset', {}, h('legend', {}, 'Assuntos'), h('div', { class: 'st-options' }, TOPIC_IDS.map((t, i) => h('label', { class: 'st-check' }, boxes[i]!, h('span', {}, TOPIC_LABEL[t]))))),
      h('div', { class: 'st-row' }, h('label', { class: 'st-field' }, h('span', {}, 'Tamanho'), count), h('label', { class: 'st-field' }, h('span', {}, 'Tempo'), time)),
      error,
      h('p', { class: 'st-muted st-small' }, 'Questões próprias da Paulex Edu. Não é uma prova oficial e não gera nota TRI: o resultado é o número de acertos.'),
      h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'submit' }, 'Começar'))),
    past.length ? h('section', { class: 'st-section' }, h('h2', {}, 'Simulados anteriores'), h('ul', { class: 'st-list' }, past.slice(0, 10).map((r) => h('li', {},
      h('a', { href: `${url('/provas/simulado/')}?r=${r.id}` }, `Simulado de ${dateTime(r.finishedAt)}`),
      h('span', {}, `${r.items.filter((i) => i.correct).length} de ${r.items.length} certas`))))) : h('span'),
  );
}

function showRunning(focus: boolean): void {
  if (!exam) return;
  const state = exam;
  const item = state.items[state.current]!;
  const question = byId.get(item.q)!;
  const go = (to: number) => { state.current = to; confirming = false; persist(); showRunning(true); };
  const numbers = h('div', { class: 'st-numbers', role: 'group', 'aria-label': 'Ir para a questão' });
  const drawNumbers = () => numbers.replaceChildren(...state.items.map((it, i) => h('button', {
    type: 'button', class: [it.answer !== null ? 'answered' : '', it.marked ? 'marked' : ''].join(' ').trim(), 'aria-current': i === state.current ? 'true' : undefined,
    'aria-label': `Questão ${i + 1}${it.answer !== null ? ', respondida' : ', em branco'}${it.marked ? ', marcada para revisão' : ''}`, onclick: () => go(i),
  }, i + 1)));
  const input = answerInput(question, `e-${question.id}`, item.answer, () => {
    item.answer = input.read() as Answer | null;
    persist();
    drawNumbers();
  });
  const timer = h('p', { class: 'st-tag', role: 'timer', 'aria-label': 'Tempo restante' });
  const tick = () => {
    if (!exam || exam.deadline === null) { timer.textContent = 'Sem cronômetro'; return; }
    if (isExpired(exam, Date.now())) { submit(); return; }
    const left = Math.ceil((exam.deadline - Date.now()) / 1000);
    timer.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} restantes`;
  };
  const blank = state.items.filter((i) => i.answer === null).length;
  const marked = state.items.filter((i) => i.marked).length;
  root.replaceChildren(
    h('div', { class: 'st-row st-between' }, h('strong', {}, `Questão ${state.current + 1} de ${state.items.length}`), timer),
    numbers,
    h('div', { class: 'st-panel' },
      h('p', { class: 'st-row' }, h('span', { class: 'st-tag' }, TOPIC_LABEL[question.topic])),
      h('h2', { tabindex: '-1' }, question.prompt),
      input.el,
      h('div', { class: 'st-row' },
        h('button', { class: 'st-btn', type: 'button', disabled: state.current === 0, onclick: () => go(state.current - 1) }, 'Anterior'),
        h('button', { class: 'st-btn', type: 'button', 'aria-pressed': String(item.marked), onclick: () => { item.marked = !item.marked; persist(); showRunning(false); } }, item.marked ? '★ Marcada' : '☆ Marcar para revisão'),
        h('button', { class: 'st-btn', type: 'button', disabled: state.current === state.items.length - 1, onclick: () => go(state.current + 1) }, 'Próxima'))),
    confirming
      ? h('div', { class: 'st-panel', role: 'alertdialog', 'aria-label': 'Confirmar entrega' },
          h('p', {}, `Entregar agora? ${blank} em branco, ${marked} marcada(s) para revisão.`),
          h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'button', 'data-confirm': true, onclick: submit }, 'Sim, entregar'), h('button', { class: 'st-btn', type: 'button', onclick: () => { confirming = false; showRunning(false); } }, 'Continuar respondendo')))
      : h('div', { class: 'st-row' }, h('button', { class: 'st-btn st-primary', type: 'button', onclick: () => { confirming = true; showRunning(false); root.querySelector<HTMLElement>('[data-confirm]')?.focus(); } }, 'Entregar prova')),
  );
  drawNumbers();
  window.clearInterval(clock);
  tick();
  if (exam) clock = window.setInterval(tick, 500);
  if (focus) root.querySelector<HTMLElement>('h2')?.focus();
}

function showResult(result: ExamResult): void {
  const correct = result.items.filter((i) => i.correct).length;
  root.replaceChildren(
    h('div', { class: 'st-panel' },
      h('h2', { tabindex: '-1' }, `Resultado: ${correct} de ${result.items.length} certas`),
      h('p', { class: 'st-muted' }, `Entregue em ${dateTime(result.finishedAt)}${result.timedOut ? ', ao fim do tempo' : ''}.`),
      h('div', { class: 'st-row' }, h('a', { class: 'st-btn st-primary', href: url('/provas/simulado/') }, 'Novo simulado'), h('a', { class: 'st-btn', href: url('/study/revisao/') }, 'Revisar erradas'))),
    h('section', { class: 'st-section' }, h('h2', {}, 'Desempenho por assunto'),
      h('ul', { class: 'st-list' }, scoreByTopic(result, QUESTIONS).map((t) => h('li', {}, h('span', { class: 'st-grow' }, TOPIC_LABEL[t.topic], meter(`Acertos em ${TOPIC_LABEL[t.topic]}`, t.correct, t.total)), h('span', {}, `${t.correct} de ${t.total}`))))),
    h('section', { class: 'st-section' }, h('h2', {}, 'Correção comentada'),
      ...result.items.map((item, i) => {
        const question = byId.get(item.q);
        if (!question) return h('p', { class: 'st-muted' }, `Questão ${i + 1}: não está mais no banco.`);
        const given = item.answer === null ? null : question.kind === 'choice' ? question.options[item.answer as number] : question.kind === 'boolean' ? (item.answer ? 'Verdadeiro' : 'Falso') : String(item.answer).replace('.', ',');
        return h('article', { class: 'st-panel' }, h('h3', {}, `${i + 1}. ${question.prompt}`), h('p', { class: 'st-muted' }, `Sua resposta: ${given ?? 'em branco'}`), explanationBox(question, item.correct, item.answer !== null));
      })),
  );
  root.querySelector<HTMLElement>('h2')?.focus();
}

function start(): void {
  banner();
  const asked = new URLSearchParams(location.search).get('r');
  const data = store.read();
  const result = asked ? data.exams.find((e) => e.id === asked) : undefined;
  if (result) { showResult(result); return; }
  exam = data.activeExam;
  // Questions removed from the bank since the exam began would leave it unanswerable: drop it.
  if (exam && exam.items.some((i) => !byId.has(i.q))) { exam = null; persist(); }
  if (!exam) showSetup();
  else if (isExpired(exam, Date.now())) submit();
  else showRunning(false);
}

// Handed in from another tab: stop showing a running exam that no longer exists.
window.addEventListener('storage', () => { if (exam && store.read().activeExam?.id !== exam.id) { window.clearInterval(clock); exam = null; start(); } });
start();
