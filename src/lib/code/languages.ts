// The languages of the PCode, and what can truly be done with each. `runs` is only true for those whose tests pass in the three
// browsers (tests/e2e/code.mjs); the others are for reading and writing, and the page says so.
export type LanguageId = 'python' | 'lua' | 'javascript' | 'typescript' | 'web' | 'sql' | 'rust' | 'go' | 'c' | 'cpp' | 'julia';
export type RuntimeId = 'python' | 'lua' | 'javascript' | 'typescript' | 'sql' | 'browser' | 'web';
export interface Language {
  id: LanguageId;
  /** A name of its own, the same in every language of the interface. */
  name: string;
  extension: string;
  /** Of a new project. */
  main: string;
  runs: boolean;
  /** What must have been downloaded before the first run, in order. */
  runtimes: readonly RuntimeId[];
  hue: 'royal' | 'carmine' | 'emerald' | 'solar' | 'violet' | 'tropical' | 'celeste';
  /** The program reads what was written in Entrada. */
  input: boolean;
  start: string;
  /** The first line everybody writes, on the start screen. */
  hello: string;
}
export const LANGUAGES: readonly Language[] = [
  { id: 'python', name: 'Python', extension: 'py', main: 'principal.py', runs: true, runtimes: ['python'], hue: 'royal', input: true, hello: 'print("Olá, mundo!")', start: 'def saudacao(nome):\n    return f"Olá, {nome}!"\n\n\nprint(saudacao("Paulex Edu"))\n' },
  { id: 'lua', name: 'Lua', extension: 'lua', main: 'principal.lua', runs: true, runtimes: ['lua'], hue: 'emerald', input: true, hello: 'print("Olá, mundo!")', start: 'local function saudacao(nome)\n  return "Olá, " .. nome .. "!"\nend\n\nprint(saudacao("Paulex Edu"))\n' },
  { id: 'javascript', name: 'JavaScript', extension: 'js', main: 'principal.js', runs: true, runtimes: ['javascript'], hue: 'solar', input: true, hello: 'console.log(\'Olá, mundo!\');', start: 'function saudacao(nome) {\n  return `Olá, ${nome}!`;\n}\n\nconsole.log(saudacao("Paulex Edu"));\n' },
  { id: 'typescript', name: 'TypeScript', extension: 'ts', main: 'principal.ts', runs: true, runtimes: ['typescript', 'javascript'], hue: 'celeste', input: true, hello: 'const ola: string = \'Olá, mundo!\';', start: 'function saudacao(nome: string): string {\n  return `Olá, ${nome}!`;\n}\n\nconsole.log(saudacao("Paulex Edu"));\n' },
  { id: 'web', name: 'HTML + CSS + JavaScript', extension: 'html', main: 'index.html', runs: true, runtimes: ['web'], hue: 'tropical', input: false, hello: '<h1>Olá, mundo!</h1>', start: '<!doctype html>\n<html lang="pt-BR">\n  <head>\n    <meta charset="utf-8">\n    <title>Minha página</title>\n    <link rel="stylesheet" href="estilo.css">\n  </head>\n  <body>\n    <h1>Olá, Paulex Edu!</h1>\n    <button id="contar">Contar</button>\n    <p id="total">0</p>\n    <script src="pagina.js"></script>\n  </body>\n</html>\n' },
  { id: 'sql', name: 'SQL', extension: 'sql', main: 'principal.sql', runs: true, runtimes: ['sql'], hue: 'violet', input: false, hello: 'select \'Olá, mundo!\';', start: "create table livros (id integer primary key, titulo text not null, paginas integer);\n\ninsert into livros (titulo, paginas) values\n  ('Contos do rio', 180),\n  ('Mapa das estrelas', 240),\n  ('O jardim de vidro', 96);\n\nselect titulo, paginas from livros where paginas > 100 order by paginas desc;\n" },
  { id: 'rust', name: 'Rust', extension: 'rs', main: 'principal.rs', runs: false, runtimes: [], hue: 'tropical', input: false, hello: 'println!("Olá, mundo!");', start: 'fn saudacao(nome: &str) -> String {\n    format!("Olá, {nome}!")\n}\n\nfn main() {\n    println!("{}", saudacao("Paulex Edu"));\n}\n' },
  { id: 'go', name: 'Go', extension: 'go', main: 'principal.go', runs: false, runtimes: [], hue: 'celeste', input: false, hello: 'fmt.Println("Olá, mundo!")', start: 'package main\n\nimport "fmt"\n\nfunc saudacao(nome string) string {\n\treturn "Olá, " + nome + "!"\n}\n\nfunc main() {\n\tfmt.Println(saudacao("Paulex Edu"))\n}\n' },
  { id: 'c', name: 'C', extension: 'c', main: 'principal.c', runs: false, runtimes: [], hue: 'royal', input: false, hello: 'printf("Olá, mundo!\\n");', start: '#include <stdio.h>\n\nvoid saudacao(const char *nome) {\n    printf("Olá, %s!\\n", nome);\n}\n\nint main(void) {\n    saudacao("Paulex Edu");\n    return 0;\n}\n' },
  { id: 'cpp', name: 'C++', extension: 'cpp', main: 'principal.cpp', runs: false, runtimes: [], hue: 'violet', input: false, hello: 'std::cout << "Olá, mundo!\\n";', start: '#include <iostream>\n#include <string>\n\nstd::string saudacao(const std::string& nome) {\n    return "Olá, " + nome + "!";\n}\n\nint main() {\n    std::cout << saudacao("Paulex Edu") << "\\n";\n}\n' },
  { id: 'julia', name: 'Julia', extension: 'jl', main: 'principal.jl', runs: false, runtimes: [], hue: 'carmine', input: false, hello: 'println("Olá, mundo!")', start: 'saudacao(nome) = "Olá, $(nome)!"\n\nprintln(saudacao("Paulex Edu"))\n' },
];
export const languageOf = (id: string): Language => LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0]!;
/** What can be done with each here, as the start screen tells them apart. */
export const KINDS = ['runs', 'preview', 'edit'] as const;
export const kindOf = (l: Language): (typeof KINDS)[number] => (!l.runs ? 'edit' : l.id === 'web' ? 'preview' : 'runs');
/** The language a file is written in, for the editor. Null: plain text. */
export type Syntax = Exclude<LanguageId, 'web'> | 'html' | 'css' | 'json' | 'markdown';
const BY_EXTENSION: Readonly<Record<string, Syntax>> = { py: 'python', lua: 'lua', js: 'javascript', mjs: 'javascript', ts: 'typescript', html: 'html', htm: 'html', svg: 'html', css: 'css', sql: 'sql', rs: 'rust', go: 'go', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', hpp: 'cpp', jl: 'julia', json: 'json', md: 'markdown' };
export const extensionOf = (path: string): string => /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? '';
export const syntaxOf = (path: string): Syntax | null => BY_EXTENSION[extensionOf(path)] ?? null;
/** The files of a web project beside its page. */
export const WEB_START: readonly [string, string][] = [
  ['estilo.css', 'body {\n  font-family: system-ui, sans-serif;\n  margin: 2rem;\n}\n\nbutton {\n  padding: 0.6rem 1.2rem;\n  font: inherit;\n}\n'],
  ['pagina.js', "const total = document.querySelector('#total');\nlet cliques = 0;\n\ndocument.querySelector('#contar').addEventListener('click', () => {\n  cliques += 1;\n  total.textContent = cliques;\n  console.log('cliques:', cliques);\n});\n"],
];
