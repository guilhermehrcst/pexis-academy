// Evaluation, apart from content: a question says what is right, this module says whether an answer is.
import type { Answer, Question } from './types.ts';
import { msg } from '../../i18n/words/notes.ts';
import { intl } from '../../i18n/core.ts';

/** A number typed, read as the language of the interface writes it; in Portuguese: "0,5", "1.250", "1.250,5", "-3", "3/4". null when it is not a number:
 *  an unreadable answer is asked again, never marked wrong. */
export function parseNumber(input: string, decimal = intl.decimal): number | null {
  let text = input.trim().replace(/\s+/g, '').replace(/^−/, '-').replace(/%$/, '');
  if (decimal === '.') {
    // The questions are in Portuguese and the reader's language writes the tenths after a point: "1.250" and "1,250" could each
    // be a thousand or one and a quarter, so they are asked again.
    if (/^-?[1-9]\d{0,2}[.,]\d{3}$/.test(text)) return null;
    text = text.replace(/[.,]/g, (mark) => (mark === '.' ? ',' : '.'));
  }
  if (!text) return null;
  const fraction = /^(-?\d+)\/(\d+)$/.exec(text);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : Number(fraction[1]) / denominator;
  }
  let normal: string;
  if (/^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(text)) normal = text.replaceAll('.', '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(text)) normal = text.replaceAll('.', '');
  else if (/^-?\d+(\.\d+)?$/.test(text)) normal = text;
  else return null;
  const value = Number(normal);
  return Number.isFinite(value) ? value : null;
}

export function isCorrect(question: Question, answer: Answer | null): boolean {
  if (answer === null) return false;
  if (question.kind === 'choice' || question.kind === 'boolean') return answer === question.answer;
  return typeof answer === 'number' && Math.abs(answer - question.answer) <= (question.tolerance ?? 1e-9);
}

export const formatNumber = (value: number): string => intl.number(value, { maximumFractionDigits: 6 });

/** The right answer, in words. */
export function answerText(question: Question): string {
  if (question.kind === 'choice') return question.options[question.answer]!;
  if (question.kind === 'boolean') return question.answer ? msg('player.verdadeiro') : msg('player.falso');
  return formatNumber(question.answer) + (question.unit ? ` ${question.unit}` : '');
}
