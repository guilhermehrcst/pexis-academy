// Formulas: LaTeX by KaTeX, asked for only when a page has one, and the short notation of the lessons (math.ts).
import { parseMath } from '../../../lib/notes/math.ts';
import { syntaxOf } from '../../../lib/notes/schema.ts';
import { h } from '../../study/app.ts';
import { mathElement } from '../dom.ts';
import { pop } from './pop.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { language } from '../../../i18n/core.ts';

let katex: Promise<typeof import('./katex.ts')> | null = null;
/** Draws into the element. Never throws: what cannot be read says so. */
export async function drawFormula(el: HTMLElement, tex: string, syntax: string, display: boolean): Promise<boolean> {
  el.dataset['tex'] = tex;
  if (!tex.trim()) { el.replaceChildren(h('span', { class: 'ed-hint' }, display ? msg('formula.formulaVaziaToqueParaEscrever') : msg('formula.formula'))); return false; }
  if (syntax === 'simple') {
    try { const m = mathElement(parseMath(tex)); m.setAttribute('display', display ? 'block' : 'inline'); el.replaceChildren(m); return true; } catch { /* perhaps it is LaTeX after all */ }
  }
  try {
    const { render } = await (katex ??= import('./katex.ts'));
    if (el.dataset['tex'] === tex) render(tex, el, display);
    return true;
  } catch (e) {
    if (!(e instanceof Error) || e.name !== 'ParseError') katex = null; // it was not loaded: the next one asks again
    if (el.dataset['tex'] === tex) el.replaceChildren(h('code', {}, tex), h('span', { class: 'ed-hint' }, ` ${msg('formula.faltaAlgumaParteDestaFormula')}`));
    return false;
  }
}

const SAMPLES: readonly [string, string][] = [
  [msg('formula.fracao'), '\\frac{a}{b}'], [msg('formula.potencia'), 'x^{2}'], [msg('formula.raiz'), '\\sqrt{x}'], [msg('formula.integral'), '\\int_{a}^{b} f(x)\\,dx'], [msg('formula.derivada'), '\\frac{dy}{dx}'], [msg('formula.limite'), '\\lim_{x \\to 0}'], [msg('formula.soma'), '\\sum_{i=1}^{n} i'],
  [msg('formula.matriz'), '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'], [msg('formula.sistema'), '\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}'], [msg('formula.vetor'), '\\vec{v}'], [msg('formula.quimica'), '\\ce{2H2 + O2 -> 2H2O}'], [msg('formula.unidade'), '9{,}8\\ \\mathrm{m/s^2}'], [msg('formula.notacaoCientifica'), '6{,}02 \\times 10^{23}'],
];
/** Writes a formula beside where it will be, drawing it at each letter. */
export function askFormula(box: () => DOMRect, tex: string, display: boolean, done: (tex: string, syntax: string) => void, leave: () => void): void {
  const preview = h('div', { class: 'ed-math', 'aria-live': 'polite' });
  const field = h('textarea', { rows: display ? 3 : 1, 'aria-label': msg('document.formula'), placeholder: `3/4, x^2, ${language === 'pt-BR' ? 'raiz' : 'sqrt'}(16), \\frac{3}{4}`, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', maxlength: display ? '5000' : '2000' });
  field.value = tex;
  let kept = false;
  const draw = () => void drawFormula(preview, field.value, syntaxOf(field.value), display);
  const keep = () => { kept = true; done(field.value.trim(), syntaxOf(field.value)); self.close(); };
  field.addEventListener('input', draw);
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); keep(); } });
  const self = pop([
    preview, field,
    h('div', { class: 'ed-samples', role: 'group', 'aria-label': msg('formula.modelos') }, SAMPLES.map(([name, t]) => h('button', { type: 'button', onclick: () => { field.setRangeText(t, field.selectionStart, field.selectionEnd, 'end'); field.focus(); draw(); } }, name))),
    h('div', { class: 'nt-row' }, h('button', { type: 'button', class: 'nt-btn nt-solid', onclick: keep }, msg('formula.pronto')), h('span', { class: 'nt-muted nt-small' }, msg('formula.enterConcluiEscapeCancela'))),
  ], { label: msg('formula.escreverFormula'), class: 'ed-formula', box, onclose: () => { if (!kept) leave(); } });
  draw();
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
}
