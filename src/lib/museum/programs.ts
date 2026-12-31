// The same program in four languages, line by line, with the step each line is. All four were run and write 55 (tests/museum/programs.test.ts runs
// the one Node can; the others were run with gcc, Python 3 and the Lua of PCode).
export type Step = 'start' | 'repeat' | 'add' | 'show';
export interface Program { id: 'c' | 'lua' | 'python' | 'javascript'; name: string; year: string; lines: readonly (readonly [Step | null, string])[] }
export const PROGRAMS: readonly Program[] = [
  { id: 'c', name: 'C', year: '1972', lines: [[null, '#include <stdio.h>'], [null, ''], [null, 'int main(void) {'], ['start', '    int soma = 0;'], ['repeat', '    for (int n = 1; n <= 10; n++) {'], ['add', '        soma = soma + n;'], [null, '    }'], ['show', '    printf("%d\\n", soma);'], [null, '    return 0;'], [null, '}']] },
  { id: 'python', name: 'Python', year: '1990', lines: [['start', 'soma = 0'], ['repeat', 'for n in range(1, 11):'], ['add', '    soma = soma + n'], ['show', 'print(soma)']] },
  { id: 'lua', name: 'Lua', year: '1993', lines: [['start', 'local soma = 0'], ['repeat', 'for n = 1, 10 do'], ['add', '    soma = soma + n'], [null, 'end'], ['show', 'print(soma)']] },
  { id: 'javascript', name: 'JavaScript', year: '1995', lines: [['start', 'let soma = 0;'], ['repeat', 'for (let n = 1; n <= 10; n++) {'], ['add', '    soma = soma + n;'], [null, '}'], ['show', 'console.log(soma);']] },
];
export const RESULT = '55';
export const codeOf = (p: Program): string => p.lines.map(([, text]) => text).join('\n');
