import { bank, type TopicContent } from './define.ts';

const q = bank('equacoes');

export const equacoes: TopicContent = {
  lesson: {
    id: 'equacoes',
    title: 'Equações e sistemas',
    summary: 'Equações do 1º e do 2º grau e sistemas de duas equações.',
    objectives: ['Isolar a incógnita em equações do 1º grau', 'Resolver equações do 2º grau', 'Resolver sistemas lineares com duas incógnitas'],
    prerequisites: ['aritmetica', 'fracoes'],
    sections: [
      { title: '1º grau: manter a balança equilibrada', blocks: [
        { p: 'Uma equação é uma igualdade com um valor desconhecido. Toda operação feita em um lado deve ser feita no outro. O objetivo é deixar a incógnita sozinha.' },
        { formula: '3x + 5 = 20  →  3x = 15  →  x = 5' },
      ] },
      { title: '2º grau', blocks: [
        { p: 'Na forma ax² + bx + c = 0, com a diferente de zero, as soluções vêm da fórmula de Bhaskara. O discriminante Δ diz quantas soluções reais existem: duas se Δ > 0, uma se Δ = 0, nenhuma se Δ < 0.' },
        { formula: 'Δ = b² − 4ac    x = (−b ± √Δ) / 2a' },
        { p: 'A soma das raízes é −b/a e o produto é c/a. Muitas vezes isso basta para descobri-las de cabeça.' },
      ] },
      { title: 'Sistemas', blocks: [
        { p: 'Duas incógnitas pedem duas equações. Some ou subtraia as equações para eliminar uma incógnita, ou isole uma delas e substitua na outra.' },
        { formula: 'x + y = 10 e x − y = 4  →  2x = 14  →  x = 7, y = 3' },
      ] },
    ],
    examples: [
      { statement: 'Resolva x² − 7x + 12 = 0.', steps: ['a = 1, b = −7, c = 12.', 'Δ = 49 − 48 = 1.', 'x = (7 ± 1) / 2.'], result: 'x = 3 ou x = 4' },
      { statement: 'Um ingresso inteiro e dois de meia custam R$ 60. Dois inteiros e um de meia custam R$ 75. Quanto custa o inteiro?', steps: ['i + 2m = 60 e 2i + m = 75.', 'Da segunda: m = 75 − 2i.', 'Substituindo: i + 150 − 4i = 60, então −3i = −90.'], result: 'R$ 30' },
    ],
    recap: ['O que se faz de um lado, faz-se do outro.', 'Δ indica o número de raízes reais.', 'Confira a solução substituindo na equação original.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Resolva 2x + 7 = 19. Qual é o valor de x?', 6, '2x = 12, então x = 6.'),
    q.number(1, 'Resolva 5x − 3 = 2x + 12.', 5, '5x − 2x = 12 + 3, logo 3x = 15 e x = 5.'),
    q.boolean(1, 'x = 4 é solução de x² − 16 = 0 e é a única solução real.', false, 'x² = 16 tem duas soluções: 4 e −4.'),
    q.choice(2, 'Quais são as raízes de x² − 5x + 6 = 0?', ['1 e 6', '2 e 3', '−2 e −3', '−1 e 6'], 1, 'Soma 5 e produto 6: as raízes são 2 e 3.'),
    q.number(2, 'Qual é o discriminante (Δ) de 2x² + 3x − 2 = 0?', 25, 'Δ = 3² − 4 × 2 × (−2) = 9 + 16 = 25.'),
    q.number(2, 'No sistema x + y = 15 e x − y = 3, qual é o valor de x?', 9, 'Somando as equações: 2x = 18, então x = 9.'),
    q.choice(3, 'A equação x² + 2x + 5 = 0 tem:', ['duas raízes reais distintas', 'uma raiz real', 'nenhuma raiz real', 'raízes 1 e 5'], 2, 'Δ = 4 − 20 = −16 < 0: não há raiz real.'),
    q.number(3, 'A soma de três números inteiros consecutivos é 72. Qual é o maior deles?', 25, 'x + (x + 1) + (x + 2) = 72, então 3x = 69 e x = 23. O maior é 25.'),
  ],
};
