// The parts of a question the mock exam uses: the input for its kind, and the correction with its explanation.
import { answerText, parseNumber } from '../../lib/study/grading.ts';
import type { Answer, Question } from '../../lib/study/types.ts';
import { h } from './app.ts';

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
