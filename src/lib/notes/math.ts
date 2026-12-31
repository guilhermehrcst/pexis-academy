// Written mathematics to MathML, which every current browser draws by itself: no library, no web font, and a
// screen reader can read it. One small grammar serves the lessons and the student's notes. The result is a
// tree, never markup: whoever renders it escapes or builds nodes, so typed text cannot become HTML.
import { msg } from '../../i18n/words/editor.ts';

export interface MathNode { tag: 'math' | 'mrow' | 'mi' | 'mn' | 'mo' | 'mtext' | 'mfrac' | 'msup' | 'msub' | 'msubsup' | 'msqrt' | 'mspace'; text?: string; attrs?: Record<string, string>; children?: MathNode[] }

type Token = { k: 'num' | 'id' | 'word' | 'op' | 'sup' | 'sub' | 'open' | 'close' | 'root' | 'end'; v: string; gap: boolean };

const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', 'ⁿ': 'n', '⁻': '−' };
const SUB: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ᵥ': 'v' };
const NAMES: Record<string, string> = { pi: 'π', alfa: 'α', beta: 'β', delta: 'Δ', theta: 'θ', teta: 'θ', infinito: '∞', soma: '∑' };
const TWO: Record<string, string> = { '<=': '≤', '>=': '≥', '!=': '≠', '+-': '±', '->': '→' };
const ONE: Record<string, string> = { '*': '×', '-': '−', '·': '·' };
const RELATIONS = '=≠<>≤≥≈→⇔⇒;,:|';
const ADDITIVE = '+−±';
const PRODUCTS = msg('math.x');
const FUNCTIONS = new Set(['sen', 'cos', 'tan', 'log', 'ln', 'mmc', 'mdc']);

export class MathError extends Error {}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let gap = false;
  const push = (k: Token['k'], v: string) => { tokens.push({ k, v, gap }); gap = false; };
  const run = (table: Record<string, string>) => { let v = ''; while (i < source.length && table[source[i]!] !== undefined) v += table[source[i++]!]; return v; };
  while (i < source.length) {
    const c = source[i]!;
    if (/\s/.test(c)) { gap = true; i++; continue; }
    const number = /^\d{1,3}(?: \d{3})+(?!\d)|^\d+(?:[.,]\d+)?/.exec(source.slice(i));
    if (number) { push('num', number[0]); i += number[0].length; continue; }
    if (SUP[c] !== undefined) { push('sup', run(SUP)); continue; }
    if (SUB[c] !== undefined) { push('sub', run(SUB)); continue; }
    const word = /^\p{L}+/u.exec(source.slice(i));
    if (word) {
      // Subscript letters are letters to Unicode: they end the word.
      const w = [...word[0]].reduce((acc, ch) => (acc.stop || SUB[ch] !== undefined || SUP[ch] !== undefined ? { ...acc, stop: true } : { text: acc.text + ch, stop: false }), { text: '', stop: false }).text;
      i += w.length;
      const alone = (gap || !tokens.length) && /^\s/.test(source.slice(i));
      if (w === 'sqrt' || w === 'raiz') push('root', '√');
      else if (NAMES[w]) push('id', NAMES[w]!);
      else if (w.length > 2 || FUNCTIONS.has(w) || (w === 'e' && alone && tokens.length > 0) || (w.length === 2 && alone)) push('word', w);
      else for (const letter of w) push('id', letter);
      continue;
    }
    const two = TWO[source.slice(i, i + 2)];
    if (two) { push('op', two); i += 2; continue; }
    i++;
    if (c === '√') push('root', c);
    else if (c === '^') push('sup', '');
    else if (c === '_') push('sub', '');
    else if ('([{'.includes(c)) push('open', c);
    else if (')]}'.includes(c)) push('close', c);
    else if (c === '%' || c === '…' || c === '°' || c === '!') push('id', c);
    else if (c === '/' || (RELATIONS + ADDITIVE + PRODUCTS).includes(c) || ONE[c]) push('op', ONE[c] ?? c);
    else throw new MathError(msg('math.naoSeiLer', { c }));
  }
  tokens.push({ k: 'end', v: '', gap });
  return tokens;
}

const row = (children: MathNode[]): MathNode => (children.length === 1 ? children[0]! : { tag: 'mrow', children });
const mo = (text: string, attrs?: Record<string, string>): MathNode => ({ tag: 'mo', text, ...(attrs ? { attrs } : {}) });

/** A variable is set in the reading face's own italic (.v in notes.css), not in the mathematical italic of
 *  whatever font the device falls back to. */
const letter = (text: string): MathNode => ({ tag: 'mi', text, attrs: { mathvariant: 'normal', ...(/[a-z]/i.test(text) ? { class: 'v' } : {}) } });

/** One statement. Throws MathError when it cannot be read. */
export function parseMath(source: string): MathNode {
  const tokens = tokenize(source);
  let at = 0;
  let depth = 0;
  const peek = () => tokens[at]!;
  const next = () => tokens[at++]!;
  const isOp = (set: string) => peek().k === 'op' && set.includes(peek().v);

  const script = (token: Token): MathNode => {
    if (token.v) return row([...token.v].map((c) => (/\d/.test(c) ? { tag: 'mn', text: c } : c === '−' ? mo(c) : letter(c))));
    if (isOp('−')) { next(); return row([mo('−'), bare(primary(false))]); }
    return bare(primary(false));
  };
  /** A group used as a whole (a fraction's part, an exponent) does not need its parentheses. */
  const bare = (node: MathNode): MathNode => (node.attrs?.['data-group'] ? row(node.children!.slice(1, -1)) : node);

  /** An index or an exponent takes one item: in x_1^2 the exponent belongs to x, not to the 1. */
  function primary(scripts = true): MathNode {
    if (++depth > 60) throw new MathError(msg('math.aExpressaoTemNiveisDemais'));
    const t = next();
    let node: MathNode;
    if (t.k === 'num') node = { tag: 'mn', text: t.v };
    else if (t.k === 'id') node = '%…°!'.includes(t.v) ? mo(t.v, { form: 'postfix', lspace: '0' }) : letter(t.v);
    else if (t.k === 'word') {
      let text = t.v;
      while (peek().k === 'word' && peek().gap) text += ` ${next().v}`;
      node = text === 'e' || text === 'ou' ? { tag: 'mtext', text: `\u2003${text}\u2003` } : { tag: 'mtext', text };
    } else if (t.k === 'root') node = { tag: 'msqrt', children: [bare(primary())] };
    else if (t.k === 'open') {
      const inner = peek().k === 'close' ? [] : [expression()];
      if (next().k !== 'close') throw new MathError(msg('math.faltaFecharUmParentese'));
      const close = tokens[at - 1]!.v;
      node = { tag: 'mrow', attrs: { 'data-group': '1' }, children: [mo(t.v), ...inner, mo(close)] };
    } else if (t.k === 'end') throw new MathError(msg('math.aExpressaoEstaIncompleta'));
    else throw new MathError(msg('math.estaForaDoLugar', { n: t.v || '^' }));
    let sub: MathNode | null = null;
    let sup: MathNode | null = null;
    while (scripts && (peek().k === 'sup' || peek().k === 'sub')) {
      const s = next();
      if (s.k === 'sup') { if (sup) throw new MathError(msg('math.doisExpoentesSeguidos')); sup = script(s); }
      else { if (sub) throw new MathError(msg('math.doisIndicesSeguidos')); sub = script(s); }
    }
    depth--;
    return sub && sup ? { tag: 'msubsup', children: [node, sub, sup] } : sup ? { tag: 'msup', children: [node, sup] } : sub ? { tag: 'msub', children: [node, sub] } : node;
  }
  const starts = () => ['num', 'id', 'word', 'root', 'open'].includes(peek().k);
  /** Side by side is a product and binds before the bar: b² − 4ac / 2a divides by 2a. */
  function product(): MathNode {
    const parts = [primary()];
    while (starts()) parts.push(primary());
    return row(parts);
  }
  function fraction(): MathNode {
    let node = product();
    while (isOp('/')) { next(); const under = product(); node = { tag: 'mfrac', children: [bare(node), bare(under)] }; }
    return node;
  }
  function term(): MathNode[] {
    const parts = [fraction()];
    while (isOp(PRODUCTS)) parts.push(mo(next().v), fraction());
    return parts;
  }
  function expression(): MathNode {
    const parts: MathNode[] = [];
    if (isOp(ADDITIVE)) parts.push(mo(next().v, { form: 'prefix' }));
    parts.push(...term());
    while (isOp(ADDITIVE) || isOp(RELATIONS)) {
      const operator = next().v;
      parts.push(mo(operator));
      if (isOp(ADDITIVE)) parts.push(mo(next().v, { form: 'prefix' }));
      parts.push(...term());
    }
    return row(parts);
  }
  const tree = expression();
  if (peek().k !== 'end') throw new MathError(msg('math.estaForaDoLugar2', { v: peek().v }));
  return { tag: 'math', attrs: { display: 'block' }, children: [tree] };
}

/** The statements of a line of the lessons, which are told apart by a wide gap. */
export const statements = (source: string): string[] => source.split(/\s{3,}/).filter(Boolean);

const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function mathMarkup(node: MathNode): string {
  const attrs = Object.entries(node.attrs ?? {}).filter(([k]) => k !== 'data-group').map(([k, v]) => ` ${k}="${escape(v)}"`).join('');
  return `<${node.tag}${attrs}>${node.text !== undefined ? escape(node.text) : (node.children ?? []).map(mathMarkup).join('')}</${node.tag}>`;
}
