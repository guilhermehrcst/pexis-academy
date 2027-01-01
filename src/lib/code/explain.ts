// What a message of a runtime usually means, in Portuguese. Each rule is a message the runtime writes in one exact way, so that the same error
// always has the same words; a message no rule knows has none, and none is guessed. The message itself is always shown, as it came. It says
// what the message means and where to look, never the program that would solve it. The words: `help.*` in src/locales/pt-BR/code.json.
import type { LanguageId } from './languages.ts';

export type Help =
  | 'name' | 'indent' | 'colon' | 'open' | 'quote' | 'index' | 'key' | 'zero' | 'joinText' | 'operands' | 'number' | 'module' | 'eof' | 'depth' | 'none' | 'arguments'
  | 'nilIndex' | 'nilCall' | 'nilMath' | 'nilJoin' | 'luaCompare' | 'luaEnd' | 'luaEquals'
  | 'notFunction' | 'undefinedRead' | 'constant'
  | 'table' | 'column' | 'unique' | 'ambiguous' | 'notNull' | 'sqlSyntax' | 'exists';
type Rule = readonly [RegExp, Help];
const WEB: readonly Rule[] = [
  // The three engines do not write the same: V8, SpiderMonkey, JavaScriptCore.
  [/^ReferenceError: (?:Can't find variable: )?([\p{L}\p{N}_$]+)(?: is not defined)?$/u, 'name'],
  [/^TypeError: Assignment to constant variable|^TypeError: invalid assignment to const|^TypeError: Attempted to assign to readonly property/, 'constant'],
  [/^TypeError: (?:Cannot read propert(?:y|ies) of (?:undefined|null)|can't access property .+ is (?:undefined|null)|(?:undefined|null) is not an object)/, 'undefinedRead'],
  [/^TypeError: (.+?) is not a function/, 'notFunction'],
];
const RULES: Partial<Record<LanguageId, readonly Rule[]>> = {
  python: [
    [/^NameError: name '([^']+)' is not defined/, 'name'], [/^(?:IndentationError|TabError): /, 'indent'], [/^SyntaxError: expected ':'/, 'colon'], [/^SyntaxError: '(.)' was never closed/, 'open'], [/^SyntaxError: unterminated (?:triple-quoted )?(?:f-)?string literal/, 'quote'],
    [/^IndexError: (?:list|string|tuple) index out of range/, 'index'], [/^KeyError: (.+)$/, 'key'], [/^ZeroDivisionError: /, 'zero'], [/^TypeError: can only concatenate str/, 'joinText'], [/^TypeError: unsupported operand type\(s\) for (\S+): '([^']+)' and '([^']+)'/, 'operands'],
    [/^ValueError: (?:invalid literal for int\(\) with base \d+|could not convert string to float): (.+)$/, 'number'], [/^ModuleNotFoundError: No module named '([^']+)'/, 'module'], [/^EOFError: /, 'eof'], [/^RecursionError: /, 'depth'], [/^(?:AttributeError|TypeError): 'NoneType' object/, 'none'],
    [/^TypeError: .+ (?:missing \d+ required positional argument|takes (?:from )?\d+ .*positional argument)/, 'arguments'],
  ],
  lua: [
    [/attempt to index a nil value(?: \((?:global|local|field|upvalue|method) '([^']+)'\))?/, 'nilIndex'], [/attempt to call a nil value(?: \((?:global|local|field|upvalue|method) '([^']+)'\))?/, 'nilCall'], [/attempt to perform arithmetic on a (?:nil|table|string|boolean|function) value/, 'nilMath'],
    [/attempt to concatenate a (?:nil|table|boolean|function) value/, 'nilJoin'], [/attempt to compare /, 'luaCompare'], [/'end' expected/, 'luaEnd'], [/'then' expected near '='/, 'luaEquals'],
  ],
  javascript: WEB, typescript: WEB, web: WEB,
  sql: [
    [/no such table: (\S+)/, 'table'], [/no such column: (\S+)/, 'column'], [/UNIQUE constraint failed: (\S+)/, 'unique'], [/ambiguous column name: (\S+)/, 'ambiguous'], [/NOT NULL constraint failed: (\S+)/, 'notNull'], [/near "([^"]*)": syntax error/, 'sqlSyntax'], [/table (\S+) already exists/, 'exists'],
  ],
};
/** `what`: the name the message is about, when it says one. */
export function explain(language: LanguageId, message: string): { id: Help; what: string } | null {
  for (const [rule, id] of RULES[language] ?? []) { const m = rule.exec(message); if (m) return { id, what: id === 'operands' ? `${m[2]} ${m[1]} ${m[3]}` : (m[1] ?? '').slice(0, 60) }; }
  return null;
}
