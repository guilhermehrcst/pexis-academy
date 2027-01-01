// How a run ended, in one word, for every language: what the page says of it, and the panel it opens, follow from this word alone. A
// run that failed never leaves the student before an empty panel: the message of the runtime is in the console, and the console opens.
import type { LanguageId } from './languages.ts';
import type { Fault, Problem } from './protocol.ts';

/**
 * `done`; `types`, the program ran to its end although the compiler found types that do not fit; `syntax`, the code could not be read;
 * `failed`, it ran and a mistake stopped it; `link`, a file asked for another that is not there; `time` and `output`, the two limits;
 * `stopped`, by the student; `unavailable`, what runs the language did not come, or stopped answering.
 */
export type Ending = 'done' | 'types' | 'syntax' | 'failed' | 'link' | 'time' | 'output' | 'stopped' | 'unavailable';
export interface Ended { state: 'done' | 'error' | 'limit' | 'stopped'; why: string | null; error: Fault | null; problems: readonly Problem[]; /** The grammar could not read the file (JavaScript says so without a place). */ unread: boolean }

/** SQLite has one kind of error, and says in its words when it could not read the command. */
const SQL_SYNTAX = /syntax error|incomplete input|unrecognized token/;
const unreadable = (language: LanguageId, e: Fault): boolean =>
  language === 'python' ? /^(?:SyntaxError|IndentationError|TabError)$/.test(e.name) : language === 'lua' ? e.name === 'Syntax' : language === 'sql' && SQL_SYNTAX.test(e.message);

export function endingOf(language: LanguageId, o: Ended): Ending {
  if (o.state === 'stopped') return 'stopped';
  if (o.state === 'limit') return o.why === 'output' ? 'output' : 'time';
  // A page is shown with what the compiler could make of it, even when it could not read it all.
  if (o.state === 'done') { const wrong = o.problems.filter((p) => p.error); return !wrong.length ? 'done' : wrong.some((p) => /^TS1\d{3}$/.test(p.code)) ? 'syntax' : 'types'; }
  if (o.why === 'compile') return 'syntax';
  if (o.why === 'link') return 'link';
  if (o.why) return 'unavailable';
  return o.unread || (o.error && unreadable(language, o.error)) ? 'syntax' : 'failed';
}
export const isFailure = (e: Ending): boolean => e !== 'done' && e !== 'types' && e !== 'stopped';

/** The panel to open when a run is over. `null`: the one the student is looking at has what there is to see. */
export const panelAfter = (e: Ending, now: string, outputEmpty: boolean): 'console' | null => (isFailure(e) || (now === 'output' && outputEmpty) ? 'console' : null);
/** A problem as a compiler writes it in a terminal: the place, which opens when pressed, its number and its words. */
export const diagnosis = (p: Problem): string => `${p.path ? `${p.path}${p.line ? `:${p.line}${p.column ? `:${p.column}` : ''}` : ''} ` : ''}${p.code ? `${p.code}: ` : ''}${p.message}`;
