// The tools of the hand, on the screen: what to hold, its colour, its width. The one in use, touched again, opens
// its settings.
import { SHAPES, type Shape } from '../../../lib/notes/ink/geometry.ts';
import type { InkTool } from '../../../lib/notes/ink/types.ts';
import type { IconId } from '../../../lib/notes/icons.ts';
import { PAPERS, SPACING, type Paper } from '../../../lib/notes/model.ts';
import { h } from '../../study/app.ts';
import { icon } from '../dom.ts';
import { menu, pop, type Pop } from '../editor/pop.ts';
import { drawingTool, INK_NAMES, INKS, onTools, penSeen, setStyle, setTools, swatch, tools, WIDTHS, type Finger, type Held } from './tools.ts';
import type { InkView, Look, Tone } from './view.ts';
import { msg } from '../../../i18n/words/editor.ts';
import { intl } from '../../../i18n/core.ts';

const HELD: Record<Exclude<Held, 'hand'>, [string, IconId]> = { pen: [msg('bar.caneta'), 'pen'], pencil: [msg('bar.lapis'), 'pencil'], fine: [msg('bar.canetaFina'), 'fine'], marker: [msg('document.marcaTexto'), 'marker'], eraser: [msg('bar.borracha'), 'eraser'], lasso: [msg('bar.laco'), 'lasso'], shape: [msg('bar.formas'), 'shapes'], text: [msg('bar.texto'), 'text'] };
const FINGERS: Record<Finger, string> = { auto: msg('bar.automaticoODedoEscreveAte'), on: msg('bar.oDedoSempreEscreve'), off: msg('bar.oDedoSoMoveA') };
export const PAPER_NAMES: Record<Paper, string> = { plain: msg('bar.branco'), ruled: msg('bar.pautado'), grid: msg('bar.quadriculado'), dots: msg('bar.pontilhado') };
const TONE_NAMES: Record<Tone, string> = { auto: msg('bar.comoOTema'), light: msg('bar.sempreClaro'), dark: msg('bar.sempreEscuro') };

const slider = (label: string, min: number, max: number, step: number, value: number, set: (n: number) => void, show: (n: number) => string): HTMLElement => {
  const out = h('output', {}, show(value));
  const field = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
  field.addEventListener('input', () => { set(Number(field.value)); out.textContent = show(Number(field.value)); });
  return h('label', { class: 'ink-slider' }, h('span', {}, label), field, out);
};
const number = (n: number) => intl.number(n, { maximumFractionDigits: 1 });
const choices = <T extends string>(label: string, names: Readonly<Record<T, string>>, now: () => T, set: (v: T) => void): HTMLElement => {
  const list = (Object.keys(names) as T[]).map((k) => h('button', { type: 'button', role: 'radio', onclick: () => { set(k); mark(); } }, names[k]));
  const mark = () => list.forEach((b, i) => b.setAttribute('aria-checked', String((Object.keys(names) as T[])[i] === now())));
  mark();
  return h('div', { class: 'ink-choices', role: 'radiogroup', 'aria-label': label }, ...list);
};

function settings(from: HTMLElement): Pop | null {
  const { held } = tools();
  if (held === 'eraser') return pop([
    choices(msg('bar.oQueApagar'), { whole: msg('bar.oTracoInteiro'), part: msg('bar.soOndePassar') }, () => (tools().eraser.part ? 'part' : 'whole'), (v) => setTools({ eraser: { ...tools().eraser, part: v === 'part' } })),
    slider(msg('bar.tamanho'), 4, 60, 2, tools().eraser.size, (size) => setTools({ eraser: { ...tools().eraser, size } }), number)], { from, label: msg('bar.borracha'), class: 'ink-pop' });
  if (!drawingTool(held)) return null;
  const tool: InkTool = held;
  const style = () => tools().styles[tool];
  const custom = h('input', { type: 'color', 'aria-label': msg('bar.outraCor'), value: style().color.startsWith('#') ? style().color : null });
  const colors = INKS.map((c) => h('button', { type: 'button', role: 'radio', 'aria-label': INK_NAMES[c], title: INK_NAMES[c], style: `--c:${swatch(c, tool)}`, onclick: () => { setStyle(tool, { color: c }); mark(); } }));
  const other = h('label', { class: 'ink-custom', title: msg('bar.outraCor') }, custom);
  const mark = () => { colors.forEach((b, i) => b.setAttribute('aria-checked', String(INKS[i] === style().color))); other.toggleAttribute('data-on', style().color.startsWith('#')); };
  custom.addEventListener('input', () => { setStyle(tool, { color: custom.value.toLowerCase() }); mark(); });
  mark();
  const [min, max] = WIDTHS[tool];
  return pop([
    tool === 'shape' ? choices(msg('bar.forma'), SHAPES, () => tools().shape, (shape: Shape) => setTools({ shape })) : null,
    h('div', { class: 'ink-colors', role: 'radiogroup', 'aria-label': msg('pdf.cor') }, ...colors, other),
    slider(tool === 'text' ? msg('bar.tamanho') : msg('bar.espessura'), min, max, max > 20 ? 1 : 0.5, style().width, (width) => setStyle(tool, { width }), number),
    slider(msg('bar.opacidade'), 10, 100, 5, Math.round(style().opacity * 100), (n) => setStyle(tool, { opacity: n / 100 }), (n) => `${n}%`),
  ], { from, label: HELD[tool][0], class: 'ink-pop' });
}

/** What a sheet looks like: its lines, how far apart, and whether it follows the theme. */
export function askLook(from: HTMLElement, look: () => Look, set: (look: Look) => void, more: (HTMLElement | null)[] = []): void {
  pop([
    choices(msg('bar.papel'), PAPER_NAMES, () => look().paper, (paper) => set({ ...look(), paper })),
    slider(msg('bar.distanciaDasLinhas'), SPACING.min, SPACING.max, 2, look().spacing, (spacing) => set({ ...look(), spacing }), number),
    choices(msg('bar.tomDoPapel'), TONE_NAMES, () => look().tone, (tone) => set({ ...look(), tone })), ...more], { from, label: msg('bar.papel'), class: 'ink-pop' });
}
export const isPaper = (v: unknown): v is Paper => (PAPERS as readonly unknown[]).includes(v);

export interface BarHost {
  view(): InkView | null;
  look(from: HTMLElement): void;
  more?(from: HTMLElement): void;
}
export function inkBar(host: BarHost): { el: HTMLElement; destroy(): void } {
  const buttons = new Map<Held, HTMLButtonElement>();
  for (const [k, [name, sign]] of Object.entries(HELD) as [Exclude<Held, 'hand'>, [string, IconId]][]) {
    const b: HTMLButtonElement = h('button', { type: 'button', 'aria-label': name, title: name, onclick: () => { if (tools().held === k) settings(b); else setTools({ held: k }); } }, icon(sign));
    buttons.set(k, b);
  }
  const dot = h('i', { class: 'ink-swatch' });
  const style: HTMLButtonElement = h('button', { type: 'button', class: 'ink-style', 'aria-haspopup': 'dialog', onclick: () => settings(style) }, dot);
  const ruler = h('button', { type: 'button', 'aria-label': msg('bar.regua'), title: msg('bar.regua'), onclick: () => setTools({ ruler: !tools().ruler }) }, icon('ruler'));
  const hand: HTMLButtonElement = h('button', { type: 'button', 'aria-label': msg('bar.moverAPagina'), title: msg('bar.moverAPagina'), onclick: () => setTools({ held: tools().held === 'hand' ? 'pen' : 'hand' }) }, icon('hand'));
  const paper: HTMLButtonElement = h('button', { type: 'button', 'aria-label': msg('bar.papel'), title: msg('bar.papel'), 'aria-haspopup': 'dialog', onclick: () => host.look(paper) }, icon('table'));
  const more: HTMLButtonElement = h('button', { type: 'button', 'aria-label': msg('bar.maisDaEscritaAMao'), title: msg('bar.mais'), 'aria-haspopup': 'menu', onclick: () => {
    const v = host.view();
    menu([
      { label: msg('bar.colar'), icon: 'copy', hint: 'Ctrl V', run: () => v?.paste() },
      { label: msg('bar.selecionarTudo'), icon: 'lasso', hint: 'Ctrl A', run: () => { setTools({ held: 'lasso' }); v?.chooseAll(); } },
      { label: msg('bar.apagarTodosOsTracos'), icon: 'trash', run: () => v?.wipe() },
      ...(Object.keys(FINGERS) as Finger[]).map((f, i) => ({ label: FINGERS[f], line: i === 0, pressed: tools().finger === f, run: () => setTools({ finger: f }) })),
    ], { from: more, label: msg('open.escritaAMao') });
  } }, icon('dots'));
  const el = h('div', { class: 'ink-bar', role: 'toolbar', 'aria-label': msg('open.escritaAMao') }, ...buttons.values(), style, ruler, hand, paper, more);
  el.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const list = [...el.querySelectorAll('button')];
    e.preventDefault();
    list[(list.indexOf(document.activeElement as HTMLButtonElement) + step + list.length) % list.length]?.focus();
  });
  const show = () => {
    const t = tools();
    for (const [k, b] of buttons) b.setAttribute('aria-pressed', String(t.held === k));
    ruler.setAttribute('aria-pressed', String(t.ruler));
    hand.setAttribute('aria-pressed', String(t.held === 'hand'));
    const s = drawingTool(t.held) ? t.styles[t.held] : null;
    style.disabled = t.held === 'lasso' || t.held === 'hand';
    dot.style.setProperty('--c', s ? swatch(s.color, t.held as InkTool) : 'transparent');
    dot.style.setProperty('--s', `${s ? Math.max(6, Math.min(24, (s.width / WIDTHS[t.held as InkTool][1]) * 24)) : 14}px`);
    dot.style.opacity = String(s ? Math.max(0.35, s.opacity) : 1);
    style.setAttribute('aria-label', s ? msg('bar.style', { tool: HELD[t.held as InkTool][0], color: INK_NAMES[s.color] ?? msg('bar.ownColor'), width: number(s.width) }) : msg('bar.ajustesDaFerramenta'));
    more.toggleAttribute('data-pen', penSeen());
  };
  show();
  return { el, destroy: onTools(show) };
}
