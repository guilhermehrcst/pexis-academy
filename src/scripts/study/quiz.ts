// The parts of a question the mock exam uses: the input for its kind, and the correction with its explanation.
import { answerText, parseNumber } from '../../lib/study/grading.ts';
import type { Answer, Question } from '../../lib/study/types.ts';
import { h } from './app.ts';
import { msg } from '../../i18n/words/notes.ts';
import { intl } from '../../i18n/core.ts';

export const DIFFICULTY = ['', msg('quiz.facil'), msg('quiz.media'), msg('quiz.dificil')] as const;

/** The answer control. `read` gives null when there is nothing readable yet. */
export function answerInput(question: Question, name: string, current: Answer | null, onChange?: () => void): { el: HTMLElement; read: () => Answer | null } {
  if (question.kind === 'number') {
    const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', name, value: current === null ? '' : intl.typed(current as number), oninput: () => onChange?.() });
    return {
      el: h('label', { class: 'st-field' }, h('span', {}, msg('quiz.suaResposta', { n: question.unit ? ` (${question.unit})` : '' })), input),
      read: () => parseNumber(input.value),
    };
  }
  const options = question.kind === 'choice' ? question.options.map((text, i) => ({ text, value: i as Answer })) : [{ text: msg('player.verdadeiro'), value: true as Answer }, { text: msg('player.falso'), value: false as Answer }];
  const radios = options.map((o) => h('input', { type: 'radio', name, checked: current === o.value, onchange: () => onChange?.() }));
  return {
    el: h('fieldset', {}, h('legend', { class: 'sr-only' }, msg('player.alternativas')), ...options.map((o, i) => h('label', { class: 'st-check' }, radios[i]!, h('span', question.kind === 'choice' ? { lang: 'pt-BR' } : {}, o.text)))),
    read: () => options[radios.findIndex((r) => r.checked)]?.value ?? null,
  };
}

export function explanationBox(question: Question, correct: boolean, answered: boolean): HTMLElement {
  return h('div', { class: `st-feedback ${correct ? 'good' : 'bad'}` },
    h('strong', { class: 'verdict' }, !answered ? msg('quiz.emBranco') : correct ? msg('quiz.correto') : msg('quiz.aindaNao')),
    correct ? null : h('p', {}, msg('quiz.respostaCerta', { n: answerText(question) })),
    h('p', { lang: 'pt-BR' }, question.explanation));
}
