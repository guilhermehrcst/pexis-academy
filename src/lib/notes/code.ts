// Colours for code: a small reader of comments, texts, numbers and words of each language. It marks ranges and
// changes nothing; code is never run.
import { msg } from '../../i18n/words/editor.ts';
interface Lang { name: string; words: string; line?: string; block?: [string, string]; quotes?: string; fold?: boolean }
const C = 'if else for while do switch case default break continue return true false null new this class public private protected static void int float double char long short bool boolean string const';
export const LANGS: Readonly<Record<string, Lang>> = {
  '': { name: msg('code.semDestaque'), words: '' },
  python: { name: 'Python', words: 'def return if elif else for while in not and or is None True False import from as class with try except finally raise lambda pass break continue yield global nonlocal async await print range len self', line: '#', quotes: `'"` },
  javascript: { name: 'JavaScript', words: `${C} let var function async await import export from of in typeof instanceof throw try catch finally undefined extends super yield delete`, line: '//', block: ['/*', '*/'], quotes: '\'"`' },
  typescript: { name: 'TypeScript', words: `${C} let var function async await import export from of in typeof instanceof throw try catch finally undefined extends implements interface type enum readonly keyof number any unknown never as satisfies`, line: '//', block: ['/*', '*/'], quotes: '\'"`' },
  c: { name: 'C e C++', words: `${C} struct union enum typedef sizeof unsigned signed include define using namespace std auto template typename virtual cout cin endl printf scanf nullptr`, line: '//', block: ['/*', '*/'], quotes: `'"` },
  java: { name: 'Java', words: `${C} String System extends implements interface import package final abstract try catch finally throw throws super instanceof var`, line: '//', block: ['/*', '*/'], quotes: `'"` },
  html: { name: 'HTML', words: '', block: ['<!--', '-->'], quotes: `'"` },
  css: { name: 'CSS', words: 'var calc important none auto flex grid block inline absolute relative fixed sticky solid', block: ['/*', '*/'], quotes: `'"` },
  json: { name: 'JSON', words: 'true false null', quotes: '"' },
  sql: { name: 'SQL', words: 'select from where and or not in is null as join left right inner outer on group by order having limit insert into values update set delete create table primary key foreign references distinct count sum avg min max between like union all case when then else end', line: '--', block: ['/*', '*/'], quotes: `'"`, fold: true },
  bash: { name: 'Terminal', words: 'if then else elif fi for while do done case esac in function return echo exit export local cd ls cat grep sudo', line: '#', quotes: `'"` },
  portugol: { name: 'Portugol', words: 'algoritmo inicio fim var se entao senao fimse para de ate passo faca fimpara enquanto fimenquanto repita leia escreva escreval inteiro real caractere logico verdadeiro falso e ou nao mod div funcao retorne procedimento', line: '//', quotes: '"', fold: true },
};
const ALIAS: Readonly<Record<string, string>> = { py: 'python', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', cpp: 'c', 'c++': 'c', h: 'c', cs: 'java', sh: 'bash', shell: 'bash', zsh: 'bash', xml: 'html', svg: 'html', visualg: 'portugol' };
export const langOf = (name: string): string => { const v = name.toLowerCase(); return v in LANGS ? v : ALIAS[v] ?? ''; };

export type Tone = 'comment' | 'text' | 'number' | 'word' | 'name';
export interface Range { from: number; to: number; tone: Tone }
export function highlight(source: string, name: string): Range[] {
  const id = langOf(name);
  const lang = LANGS[id]!;
  if (!id || source.length > 50_000) return [];
  const words = new Set(lang.words.split(' '));
  const out: Range[] = [];
  const add = (from: number, to: number, tone: Tone) => { out.push({ from, to, tone }); return to; };
  for (let i = 0; i < source.length;) {
    const c = source[i]!;
    if (lang.line && source.startsWith(lang.line, i)) { const end = source.indexOf('\n', i); i = add(i, end < 0 ? source.length : end, 'comment'); continue; }
    if (lang.block && source.startsWith(lang.block[0], i)) { const end = source.indexOf(lang.block[1], i + lang.block[0].length); i = add(i, end < 0 ? source.length : end + lang.block[1].length, 'comment'); continue; }
    if (lang.quotes?.includes(c)) {
      const long = id === 'python' && source.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
      let end = i + long.length;
      while (end < source.length && !source.startsWith(long, end) && (long.length > 1 || c === '`' || source[end] !== '\n')) end += source[end] === '\\' ? 2 : 1;
      i = add(i, Math.min(source.length, source.startsWith(long, end) ? end + long.length : end), 'text');
      continue;
    }
    if (id === 'html' && c === '<') { const tag = /^<\/?[\w-]+/.exec(source.slice(i, i + 60)); if (tag) { i = add(i, i + tag[0].length, 'word'); continue; } }
    if (/[\d]/.test(c)) { const n = /^(0x[\da-f]+|\d[\d_]*(\.\d+)?(e[+-]?\d+)?)/i.exec(source.slice(i, i + 60))!; i = add(i, i + n[0].length, 'number'); continue; }
    const word = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(source.slice(i, i + 200));
    if (word) {
      const w = word[0];
      if (words.has(lang.fold ? w.toLowerCase() : w)) add(i, i + w.length, 'word');
      else if (source[i + w.length] === '(') add(i, i + w.length, 'name');
      i += w.length;
      continue;
    }
    i++;
  }
  return out;
}
