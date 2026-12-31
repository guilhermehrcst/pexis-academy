// Functions of x, as a student types them: 2x² − 3, sen(x), raiz(x), |x|, 0,5x. Read by a small parser into plain
// functions: nothing that is typed is ever run as code.
import { msg } from '../../i18n/words/editor.ts';
export class ExpressionError extends Error {}
type Fn = (x: number) => number;

const FUNCTIONS: Record<string, Fn> = {
  sen: Math.sin, sin: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan,
  arcsen: Math.asin, asin: Math.asin, arccos: Math.acos, acos: Math.acos, arctan: Math.atan, atan: Math.atan, arctg: Math.atan,
  ln: Math.log, log: Math.log10, exp: Math.exp, raiz: Math.sqrt, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, mod: Math.abs,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E };
const NAMES = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), 'x'].sort((a, b) => b.length - a.length);
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';

type Token = { t: 'n'; v: number } | { t: 'w'; v: string } | { t: 'o'; v: string };
function tokens(source: string): Token[] {
  const s = source.toLowerCase().replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=/, '').replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/[÷:]/g, '/').replace(/√/g, 'raiz').replace(/\*\*/g, '^').replace(/\[/g, '(').replace(/\]/g, ')');
  const out: Token[] = [];
  for (let i = 0; i < s.length;) {
    const c = s[i]!;
    if (/\s/.test(c)) { i++; continue; }
    const number = /^\d+(?:[.,]\d+)?/.exec(s.slice(i));
    if (number) { out.push({ t: 'n', v: Number(number[0].replace(',', '.')) }); i += number[0].length; continue; }
    if (SUPER.includes(c)) { let v = ''; while (i < s.length && SUPER.includes(s[i]!)) v += SUPER.indexOf(s[i++]!); out.push({ t: 'o', v: '^' }, { t: 'n', v: Number(v) }); continue; }
    const name = NAMES.find((w) => s.startsWith(w, i));
    if (name) { out.push({ t: 'w', v: name }); i += name.length; continue; }
    if ('+-*/^()|'.includes(c)) { out.push({ t: 'o', v: c }); i++; continue; }
    if (/\p{L}/u.test(c)) throw new ExpressionError(msg('expression.naoConhecoAVariavelE', { n: /^\p{L}+/u.exec(s.slice(i))![0] }));
    throw new ExpressionError(msg('expression.naoFazParteDeUma', { c }));
  }
  return out;
}

/** The function an expression says, or an ExpressionError that tells what is wrong with it. */
export function compile(source: string): Fn {
  const list = tokens(source.slice(0, 200));
  if (!list.length) throw new ExpressionError(msg('expression.escrevaUmaFuncaoDeX'));
  let at = 0;
  let deep = 0;
  let bars = 0;
  const is = (v: string) => list[at]?.t === 'o' && list[at]!.v === v;
  const take = (v: string) => { if (!is(v)) return false; at++; return true; };
  const close = (v: string) => { if (!take(v) && at < list.length) throw new ExpressionError(msg('expression.faltaUmSinalEntreAs')); }; // one left open at the end closes there
  const sum = (): Fn => {
    if (++deep > 60) throw new ExpressionError(msg('expression.haParentesesDemais'));
    let a = product();
    for (;;) {
      if (take('+')) { const [l, r] = [a, product()]; a = (x) => l(x) + r(x); } else if (take('-')) { const [l, r] = [a, product()]; a = (x) => l(x) - r(x); } else break;
    }
    deep--;
    return a;
  };
  // What is written side by side is multiplied: 2x, 3(x + 1), x sen x.
  const next = () => { const t = list[at]; return t !== undefined && (t.t !== 'o' || t.v === '(' || (t.v === '|' && !bars)); };
  const product = (): Fn => {
    let a = signed();
    for (;;) {
      if (take('*')) { const [l, r] = [a, signed()]; a = (x) => l(x) * r(x); } else if (take('/')) { const [l, r] = [a, signed()]; a = (x) => l(x) / r(x); } else if (next()) { const [l, r] = [a, power()]; a = (x) => l(x) * r(x); } else return a;
    }
  };
  const signed = (): Fn => { if (take('-')) { const v = signed(); return (x) => -v(x); } take('+'); return power(); };
  const power = (): Fn => {
    const base = atom();
    if (!take('^')) return base;
    const up = signed();
    return (x) => { const [b, e] = [base(x), up(x)]; const third = 1 / e; return b < 0 && Math.abs(third - Math.round(third)) < 1e-9 && Math.round(third) % 2 ? -((-b) ** e) : b ** e; };
  };
  const atom = (): Fn => {
    const t = list[at++];
    if (!t) throw new ExpressionError(msg('expression.aFuncaoEstaIncompleta'));
    if (t.t === 'n') return () => t.v;
    if (t.t === 'w') {
      if (t.v === 'x') return (x) => x;
      const f = FUNCTIONS[t.v];
      if (!f) { const v = CONSTANTS[t.v]!; return () => v; }
      // sen²(x): the power belongs to the result.
      const up = is('^') && list[at + 1]?.t === 'n' ? (at++, (list[at++] as { v: number }).v) : null;
      let inner: Fn;
      if (take('(')) { const saved = bars; bars = 0; inner = sum(); bars = saved; close(')'); } else inner = beside();
      return up === null ? (x) => f(inner(x)) : (x) => f(inner(x)) ** up;
    }
    if (t.v === '(') { const saved = bars; bars = 0; const v = sum(); bars = saved; close(')'); return v; }
    if (t.v === '|') { bars++; const v = sum(); bars--; close('|'); return (x) => Math.abs(v(x)); }
    throw new ExpressionError(msg('expression.missingBefore', { sign: t.v }));
  };
  // sen 2x is the sine of 2x.
  const beside = (): Fn => { if (is('-')) return signed(); let a = power(); while (list[at]?.t === 'n' || (list[at]?.t === 'w' && !FUNCTIONS[list[at]!.v as string])) { const [l, r] = [a, power()]; a = (x) => l(x) * r(x); } return a; };
  const f = sum();
  if (at < list.length) throw new ExpressionError(is(')') ? msg('expression.haUmParenteseAMais') : msg('expression.faltaUmSinalEntreAs'));
  return f;
}
