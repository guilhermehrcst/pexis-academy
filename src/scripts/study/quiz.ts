// One question at a time: the input for its kind, then the verdict, the right answer and the explanation.
import { answerText, isCorrect, parseNumber } from '../../lib/study/grading.ts';
import type { Answer, AttemptSource, Question } from '../../lib/study/types.ts';
import { h, saveWarning, store } from './app.ts';

export const DIFFICULTY = ['', 'Fácil', 'Média', 'Difícil'] as const;

/** The answer control. `read` gives null when there is nothing readable yet. */
export function answerInput(question: Question, name: string, current: Answer | null, onChange?: () => void): { el: HTMLElement; read: () => Answer | null } {
  if (question.kind === 'number') {
    const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', name, value: current === null ? '' : String(current).replace('.', ','), oninput: () => onChange?.() });
    return {
      el: h('label', { class: 'st-field' }, h('span', {}, `Sua resposta${question.unit ? ` (${question.unit})` : ''}`), input),
      read: () => parseNumber(input.value),
    };
  }
  const options = question.kind === 'choice' ? question.options.map((text, i) => ({ text, value: i as Answer })) : [{ text: 'Verdadeiro', value: true as Answer }, { text: 'Falso', value: false as Answer }];
  const radios = options.map((o) => h('input', { type: 'radio', name, checked: current === o.value, onchange: () => onChange?.() }));
  return {
    el: h('fieldset', {}, h('legend', { class: 'sr-only' }, 'Alternativas'), ...options.map((o, i) => h('label', { class: 'st-check' }, radios[i]!, h('span', {}, o.text)))),
    read: () => options[radios.findIndex((r) => r.checked)]?.value ?? null,
  };
}

export function explanationBox(question: Question, correct: boolean, answered: boolean): HTMLElement {
  return h('div', { class: `st-feedback ${correct ? 'good' : 'bad'}` },
    h('strong', { class: 'verdict' }, !answered ? 'Em branco' : correct ? '✓ Correto' : '✗ Ainda não'),
    correct ? null : h('p', {}, `Resposta certa: ${answerText(question)}`),
    h('p', {}, question.explanation));
}

/** A run through `questions`, recording each answer once. */
export function quiz(root: HTMLElement, questions: readonly Question[], source: AttemptSource, label: (q: Question) => string): void {
  let index = 0;
  let right = 0;
  const show = (focus: boolean) => {
    const question = questions[index];
    if (!question) {
      root.replaceChildren(h('div', { class: 'st-panel', role: 'status' },
        h('p', {}, questions.length ? `Você terminou: ${right} de ${questions.length} certas.` : 'Não há questões para este filtro.'),
        questions.length ? h('button', { class: 'st-btn', type: 'button', onclick: () => { index = 0; right = 0; show(true); } }, 'Fazer de novo') : null));
      return;
    }
    const input = answerInput(question, `q-${question.id}`, null);
    const feedback = h('div', { 'aria-live': 'polite' });
    const next = h('button', { class: 'st-btn st-primary', type: 'button', hidden: true, onclick: () => { index++; show(true); } }, index + 1 < questions.length ? 'Próxima questão' : 'Ver resultado');
    const submit = h('button', { class: 'st-btn st-primary', type: 'submit' }, 'Responder');
    const form = h('form', {
      class: 'st-panel', novalidate: true,
      onsubmit: (event: Event) => {
        event.preventDefault();
        if (!next.hidden) return;
        const answer = input.read();
        if (answer === null) {
          feedback.replaceChildren(h('p', { class: 'st-notice' }, question.kind === 'number' ? 'Digite um número, como 12, 0,5 ou 3/4.' : 'Escolha uma alternativa.'));
          return;
        }
        const correct = isCorrect(question, answer);
        right += correct ? 1 : 0;
        saveWarning(store.update((data) => { data.attempts.push({ q: question.id, at: Date.now(), correct, source }); }));
        feedback.replaceChildren(explanationBox(question, correct, true));
        input.el.querySelectorAll('input').forEach((el) => { el.disabled = true; });
        submit.hidden = true;
        next.hidden = false;
        next.focus();
      },
    },
      h('p', { class: 'st-row st-muted st-small' }, h('span', {}, `Questão ${index + 1} de ${questions.length}`), h('span', { class: 'st-tag' }, label(question)), h('span', { class: 'st-tag' }, DIFFICULTY[question.difficulty])),
      h('h3', { tabindex: '-1' }, question.prompt),
      input.el, feedback, h('div', { class: 'st-row' }, submit, next));
    root.replaceChildren(form);
    if (focus) form.querySelector<HTMLElement>('h3')?.focus();
  };
  show(false);
}
