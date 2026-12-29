import { bank, type TopicContent } from './define.ts';

const q = bank('funcoes');

export const funcoes: TopicContent = {
  lesson: {
    id: 'funcoes',
    title: 'Funções do 1º e do 2º grau',
    summary: 'O que é uma função e como ler retas e parábolas.',
    objectives: ['Calcular o valor de uma função', 'Interpretar coeficiente angular e linear', 'Encontrar o vértice de uma parábola'],
    prerequisites: ['equacoes'],
    sections: [
      { title: 'A ideia de função', blocks: [
        { p: 'Uma função associa a cada entrada x exatamente uma saída f(x). Calcular f(3) é trocar x por 3 na lei da função.' },
        { formula: 'f(x) = 2x + 1  →  f(3) = 7' },
      ] },
      { title: 'Função afim', blocks: [
        { p: 'Em f(x) = ax + b, o gráfico é uma reta. O coeficiente a (angular) diz quanto f muda quando x aumenta 1; o coeficiente b (linear) é o valor em x = 0. A raiz é o x em que f(x) = 0.' },
        { list: ['a > 0: a função cresce.', 'a < 0: a função decresce.', 'Raiz: x = −b/a.'] },
      ] },
      { title: 'Função quadrática', blocks: [
        { p: 'Em f(x) = ax² + bx + c, o gráfico é uma parábola, com concavidade para cima se a > 0 e para baixo se a < 0. O vértice é o ponto de mínimo ou de máximo.' },
        { formula: 'xᵥ = −b / 2a    yᵥ = f(xᵥ)' },
      ] },
    ],
    examples: [
      { statement: 'Um táxi cobra R$ 6 de bandeirada e R$ 4 por quilômetro. Quanto custa uma corrida de 9 km?', steps: ['O preço é f(x) = 4x + 6.', 'f(9) = 4 × 9 + 6 = 42.'], result: 'R$ 42' },
      { statement: 'A altura de uma bola é h(t) = −5t² + 20t, em metros, com t em segundos. Qual é a altura máxima?', steps: ['a = −5 < 0: o vértice é um máximo.', 'tᵥ = −20 / (2 × −5) = 2 s.', 'h(2) = −20 + 40 = 20.'], result: '20 metros' },
    ],
    recap: ['f(x) é a saída para a entrada x.', 'Na reta, a é a inclinação e b é o ponto de partida.', 'Na parábola, o vértice é o máximo ou o mínimo.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Se f(x) = 3x − 4, quanto vale f(5)?', 11, 'f(5) = 3 × 5 − 4 = 11.'),
    q.boolean(1, 'A função f(x) = −2x + 8 é crescente.', false, 'O coeficiente angular é −2, negativo: a função decresce.'),
    q.number(1, 'Qual é a raiz da função f(x) = 4x − 12?', 3, '4x − 12 = 0, então x = 3.'),
    q.choice(2, 'O gráfico de uma função afim passa por (0, 2) e (3, 11). Qual é a sua lei?', ['f(x) = 3x + 2', 'f(x) = 2x + 3', 'f(x) = 9x + 2', 'f(x) = 3x − 2'], 0, 'b = f(0) = 2 e a = (11 − 2) / (3 − 0) = 3.'),
    q.choice(2, 'A parábola de f(x) = x² − 6x + 5 tem vértice em:', ['(3, −4)', '(−3, 32)', '(3, 4)', '(6, 5)'], 0, 'xᵥ = 6/2 = 3 e f(3) = 9 − 18 + 5 = −4.'),
    q.number(2, 'Um plano de internet custa R$ 50 fixos mais R$ 3 por gigabyte excedente. A conta foi de R$ 71. Quantos gigabytes excederam?', 7, '50 + 3g = 71, então g = 7.', { unit: 'GB' }),
    q.number(3, 'Qual é o valor máximo de f(x) = −x² + 8x − 7?', 9, 'xᵥ = −8 / (2 × −1) = 4 e f(4) = −16 + 32 − 7 = 9.'),
    q.boolean(3, 'A função f(x) = x² + 4 não tem raiz real.', true, 'x² ≥ 0, então x² + 4 ≥ 4 e nunca é zero.'),
  ],
};
