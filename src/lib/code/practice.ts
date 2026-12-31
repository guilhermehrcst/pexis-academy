// Where a lesson leads to the PCode: the languages its title names, and the address that opens a project linked to it.
import type { LanguageId } from './languages.ts';

/** Names that are only a language. "Go", "C" and "Julia" are also words and people: only with "linguagem", or as Golang and C++. */
const NAMED: readonly (readonly [RegExp, LanguageId])[] = [
  [/\bpython\b/i, 'python'], [/\btypescript\b/i, 'typescript'], [/\bjava ?script\b/i, 'javascript'], [/\blua\b(?=.*(program|linguagem|roblox|código|script))|(program\S*|linguagem|código|scripts?)( em| de)? lua\b/i, 'lua'],
  [/\b(html5?|css3?)\b/i, 'web'], [/\b(sql|sqlite)\b/i, 'sql'], [/\brust\b(?=.*(program|linguagem))|(program\S*|linguagem)( em)? rust\b/i, 'rust'], [/\bgolang\b|linguagem go\b/i, 'go'], [/\bc\+\+/i, 'cpp'], [/\blinguagem c\b(?![+#])/i, 'c'],
  [/\b(programação|programar|algoritmos?|lógica de programação|programming|coding)\b/i, 'python'],
];
export const languageIn = (title: string): LanguageId | null => NAMED.find(([re]) => re.test(title))?.[1] ?? null;
/** After the #, as the page of a video has it: which lesson it is, no server is told. */
export const practiceAddress = (language: LanguageId, lesson: { path: string; title: string }): string =>
  `/code/#${new URLSearchParams({ linguagem: language, de: lesson.path, titulo: lesson.title.slice(0, 120) })}`;
