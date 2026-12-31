// The challenge player: one question, two hints that go from nudge to method, and as many tries as wanted.
// Only the first answer of each presentation is recorded, so trying again never inflates the results.
import { HINTS } from '../../content/study/hints.ts';
import { answerText, isCorrect, parseNumber } from '../../lib/study/grading.ts';
import type { Answer, AttemptSource, Question } from '../../lib/study/types.ts';
import { dateTime, h, saveWarning, store } from '../study/app.ts';
import { DIFFICULTY } from '../study/quiz.ts';
import { icon, s } from './dom.ts';
import { appear, reduced } from './motion.ts';
import { msg } from '../../i18n/words/notes.ts';

/** The stroke a teacher makes: under what is right, through what is not. */
const ink = () => s('svg', { class: 'pl-ink', viewBox: '0 0 200 9', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: 'M2 5C30 2 52 7 84 4s70 3 114-1', 'vector-effect': 'non-scaling-stroke' }));

export interface PlayerOptions {
  source: AttemptSource;
  label?: (q: Question) => string;
  /** Position text, e.g. "2 de 8". */
  place?: () => string;
  next?: { label: string; run: () => void } | null;
  /** After an answer was recorded. */
  recorded?: (correct: boolean) => void;
}

export function player(root: HTMLElement, question: Question, o: PlayerOptions, focus = false): void {
  let recorded = false;
  let used = 0;
  let over = false;
  const past = store.read().attempts.filter((a) => a.q === question.id).slice(-8).reverse();
  const hints = HINTS[question.id] ?? [];
  const options = question.kind === 'choice' ? question.options.map((text, i) => ({ text, value: i as Answer })) : question.kind === 'boolean' ? [{ text: msg('player.verdadeiro'), value: true as Answer }, { text: msg('player.falso'), value: false as Answer }] : [];
  const radios = options.map(() => h('input', { type: 'radio', name: `q-${question.id}`, onchange: () => { clear(); submit.disabled = false; } }));
  const rows = options.map((opt, i) => h('label', { class: 'pl-option' }, radios[i]!, h('span', question.kind === 'choice' ? { lang: 'pt-BR' } : {}, opt.text)));
  const field = question.kind === 'number' ? h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', name: `q-${question.id}`, placeholder: '0', oninput: () => { clear(); submit.disabled = !field!.value.trim(); } }) : null;
  const read = (): Answer | null => (field ? parseNumber(field.value) : options[radios.findIndex((r) => r.checked)]?.value ?? null);

  const list = h('ol', { class: 'pl-hints' });
  const live = h('div', { 'aria-live': 'polite' });
  const hint = h('button', { class: 'nt-btn nt-quiet', type: 'button', hidden: !hints.length, onclick: () => {
    const item = h('li', { tabindex: '-1', lang: 'pt-BR' }, hints[used]!);
    used++;
    list.append(item);
    appear(item);
    item.focus({ preventScroll: true });
    if (used === hints.length) hint.hidden = true;
    else hint.lastChild!.textContent = msg('player.outraDica');
  } }, icon('hint'), h('span', {}, msg('player.umaDica')));
  const submit = h('button', { class: 'nt-btn nt-solid', type: 'submit', disabled: true }, msg('player.responder'));
  const next = o.next ? h('button', { class: 'nt-btn nt-solid', type: 'button', hidden: true, onclick: () => o.next!.run() }, o.next.label) : null;
  const again = h('button', { class: 'nt-btn', type: 'button', hidden: true, onclick: () => { clear(); if (field) { field.select(); field.focus(); } else { radios.forEach((r) => { r.checked = false; }); radios[0]!.focus(); } submit.disabled = true; } }, msg('player.tentarDeNovo'));
  const solve = h('button', { class: 'nt-btn', type: 'button', hidden: true, onclick: () => finish(false) }, msg('player.verResolucao'));

  const unmark = () => { for (const r of rows) { r.removeAttribute('data-mark'); r.querySelector('.pl-ink')?.remove(); } };
  function clear(): void { if (over) return; unmark(); live.replaceChildren(); again.hidden = solve.hidden = true; submit.hidden = false; }
  const note = (i: number, how: 'right' | 'wrong') => { rows[i]!.setAttribute('data-mark', how); rows[i]!.append(ink()); };

  /** The commented solution. */
  function finish(correct: boolean): void {
    over = true;
    unmark();
    const right = options.findIndex((opt) => opt.value === question.answer);
    if (right >= 0) note(right, 'right');
    for (const el of [...radios, ...(field ? [field] : [])]) el.disabled = true;
    const box = h('div', { class: 'pl-verdict', 'data-ok': String(correct), tabindex: '-1' },
      h('strong', {}, correct ? (recorded && used === 0 ? msg('player.certo') : msg('player.certoVoceChegouLa')) : msg('player.aResolucao')),
      correct ? null : h('p', {}, msg('player.resposta', { n: answerText(question) })), h('p', { lang: 'pt-BR' }, question.explanation));
    live.replaceChildren(box);
    appear(box);
    hint.hidden = submit.hidden = again.hidden = solve.hidden = true;
    if (next) { next.hidden = false; next.focus({ preventScroll: true }); } else box.focus({ preventScroll: true });
  }

  const form = h('form', { class: 'pl', novalidate: true, onsubmit: (event: Event) => {
    event.preventDefault();
    if (over) return;
    const answer = read();
    if (answer === null) { live.replaceChildren(h('p', { class: 'st-notice' }, field ? msg('player.digiteUmNumeroComo12') : msg('player.escolhaUmaAlternativa'))); return; }
    const correct = isCorrect(question, answer);
    if (!recorded) {
      recorded = true;
      saveWarning(store.update((data) => { data.attempts.push({ q: question.id, at: Date.now(), correct, source: o.source }); }));
      o.recorded?.(correct);
    }
    // With two options, a second try would be no try at all.
    if (correct || question.kind === 'boolean') { finish(correct); return; }
    if (!field) note(radios.findIndex((r) => r.checked), 'wrong');
    else if (!reduced()) field.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260, easing: 'ease-out' });
    const box = h('div', { class: 'pl-verdict', 'data-ok': 'false' }, h('strong', {}, msg('player.aindaNao')), h('p', {}, used < hints.length ? msg('player.tenteDeNovoComUma') : msg('player.tenteDeNovoOuVeja')));
    live.replaceChildren(box);
    appear(box);
    submit.hidden = true;
    again.hidden = solve.hidden = false;
    again.focus({ preventScroll: true });
  } },
    h('div', { class: 'pl-meta' }, h('span', { 'data-hue': 'matematica' }, [o.label?.(question), o.place?.()].filter(Boolean).join(', ')),
      h('span', { class: 'pl-level' }, DIFFICULTY[question.difficulty], ...[1, 2, 3].map((d) => h('i', { 'data-on': d <= question.difficulty })))),
    h('h3', { class: 'pl-prompt', tabindex: '-1', lang: 'pt-BR' }, question.prompt),
    field ? h('label', { class: 'pl-number' }, h('span', { class: 'nt-muted' }, question.kind === 'number' && question.unit ? msg('player.answerIn', { unit: question.unit }) : msg('player.answer')), field) : h('fieldset', { class: 'pl-options' }, h('legend', { class: 'sr-only' }, msg('player.alternativas')), rows),
    list, live,
    h('div', { class: 'nt-row' }, submit, again, next, hint, solve),
    past.length ? h('details', { class: 'pl-past' }, h('summary', {}, msg('player.past', { count: past.length })), h('ul', {}, past.map((a) => h('li', {}, msg(a.correct ? 'player.wasRight' : 'player.wasWrong', { when: dateTime(a.at) }))))) : null);
  root.replaceChildren(form);
  if (focus) form.querySelector<HTMLElement>('.pl-prompt')!.focus({ preventScroll: false });
}

/** A run through several questions. */
export function run(root: HTMLElement, questions: readonly Question[], o: Omit<PlayerOptions, 'next' | 'place' | 'recorded'>): void {
  let right = 0;
  const show = (i: number, focus: boolean) => {
    const question = questions[i];
    if (question) {
      player(root, question, { ...o, place: () => msg('labs.of', { n: i + 1, total: questions.length }), recorded: (ok) => { right += ok ? 1 : 0; }, next: { label: i + 1 < questions.length ? msg('player.proximo') : msg('player.verComoFui'), run: () => show(i + 1, true) } }, focus);
      return;
    }
    const end = h('div', { class: 'ws-say', tabindex: '-1' }, h('h3', {}, msg('player.deCertasNaPrimeiraTentativa', { right, count: questions.length })), h('p', { class: 'nt-muted' }, msg('player.oQueVoceErrouVolta')), h('button', { class: 'nt-btn', type: 'button', onclick: () => { right = 0; show(0, true); } }, msg('player.fazerDeNovo')));
    root.replaceChildren(end);
    if (focus) end.focus({ preventScroll: true });
  };
  show(0, false);
}
