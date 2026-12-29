import { bank, type TopicContent } from './define.ts';

const q = bank('fracoes');

export const fracoes: TopicContent = {
  lesson: {
    id: 'fracoes',
    title: 'Frações e números decimais',
    summary: 'Equivalência, simplificação e as quatro operações com frações.',
    objectives: ['Reconhecer e produzir frações equivalentes', 'Somar, subtrair, multiplicar e dividir frações', 'Converter entre fração e decimal'],
    prerequisites: ['aritmetica'],
    sections: [
      { title: 'O que uma fração diz', blocks: [
        { p: 'Na fração a/b, o denominador b diz em quantas partes iguais o todo foi dividido e o numerador a diz quantas partes foram tomadas. Multiplicar ou dividir os dois pelo mesmo número, diferente de zero, não muda o valor.' },
        { formula: '2/3 = 4/6 = 8/12' },
      ] },
      { title: 'Somar e subtrair', blocks: [
        { p: 'Só se somam partes do mesmo tamanho. Primeiro leve as frações ao mesmo denominador (o mmc é a escolha mais curta), depois some os numeradores.' },
        { formula: '1/4 + 1/6 = 3/12 + 2/12 = 5/12' },
      ] },
      { title: 'Multiplicar e dividir', blocks: [
        { p: 'Na multiplicação, multiplique numerador com numerador e denominador com denominador. Dividir por uma fração é multiplicar pelo seu inverso.' },
        { formula: '2/3 × 3/5 = 6/15 = 2/5    3/4 ÷ 1/8 = 3/4 × 8 = 6' },
      ] },
      { title: 'Fração e decimal', blocks: [
        { p: 'Toda fração é uma divisão. Para escrever 3/8 como decimal, divida 3 por 8: 0,375. No caminho contrário, 0,45 são 45 centésimos: 45/100 = 9/20.' },
      ] },
    ],
    examples: [
      { statement: 'Ana leu 2/5 de um livro na segunda e 1/3 na terça. Que fração ainda falta?', steps: ['Lido: 2/5 + 1/3 = 6/15 + 5/15 = 11/15.', 'O livro inteiro é 15/15.', 'Falta 15/15 − 11/15 = 4/15.'], result: '4/15 do livro' },
      { statement: 'Quantos copos de 1/4 de litro cabem em 3/2 de litro?', steps: ['É uma divisão: 3/2 ÷ 1/4.', 'Multiplique pelo inverso: 3/2 × 4 = 12/2.', '12/2 = 6.'], result: '6 copos' },
    ],
    recap: ['Equivalentes: mesmo valor, outro tamanho de parte.', 'Para somar, iguale os denominadores.', 'Para dividir, multiplique pelo inverso.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.choice(1, 'Qual fração é equivalente a 3/5?', ['6/8', '9/15', '5/3', '3/10'], 1, 'Multiplicando numerador e denominador de 3/5 por 3 obtém-se 9/15.'),
    q.number(1, 'Escreva 3/4 como número decimal.', 0.75, '3 ÷ 4 = 0,75.'),
    q.boolean(1, '1/2 + 1/3 é igual a 2/5.', false, 'Não se somam denominadores: 1/2 + 1/3 = 3/6 + 2/6 = 5/6.'),
    q.number(2, 'Calcule 5/6 − 1/4. Responda como fração (ex.: 1/2).', 7 / 12, 'Com denominador 12: 10/12 − 3/12 = 7/12.', { tolerance: 0.001 }),
    q.choice(2, 'Quanto é 3/8 de 240?', ['30', '80', '90', '640'], 2, '240 ÷ 8 = 30 e 30 × 3 = 90.'),
    q.number(2, 'Calcule 2/3 ÷ 4/9. Responda como fração ou decimal.', 1.5, '2/3 × 9/4 = 18/12 = 3/2 = 1,5.'),
    q.boolean(2, '5/7 é maior que 7/10.', true, 'Com denominador 70: 5/7 = 50/70 e 7/10 = 49/70. Portanto 5/7 é maior.'),
    q.number(3, 'Um tanque está com 1/3 da capacidade. Depois de receber 40 litros, fica com 3/5. Qual é a capacidade total, em litros?', 150, 'Os 40 L correspondem a 3/5 − 1/3 = 9/15 − 5/15 = 4/15 do tanque. Então 1/15 são 10 L e o total é 150 L.', { unit: 'litros' }),
  ],
};
