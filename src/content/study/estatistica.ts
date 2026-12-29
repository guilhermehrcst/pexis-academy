import { bank, type TopicContent } from './define.ts';

const q = bank('estatistica');

export const estatistica: TopicContent = {
  lesson: {
    id: 'estatistica',
    title: 'Estatística: resumir dados',
    summary: 'Média, mediana, moda, amplitude e leitura de gráficos.',
    objectives: ['Calcular média, mediana e moda', 'Calcular uma média ponderada', 'Escolher a medida que melhor representa um conjunto'],
    prerequisites: ['aritmetica', 'porcentagem'],
    sections: [
      { title: 'Medidas de centro', blocks: [
        { list: ['Média: soma dos valores dividida pela quantidade.', 'Mediana: o valor do meio com os dados em ordem; com quantidade par, a média dos dois do meio.', 'Moda: o valor que mais aparece.'] },
        { p: 'A média é sensível a valores extremos; a mediana, pouco. Numa lista de salários com um muito alto, a mediana costuma representar melhor o grupo.' },
      ] },
      { title: 'Média ponderada', blocks: [
        { p: 'Quando os valores têm importâncias diferentes, cada um é multiplicado pelo seu peso e a soma é dividida pela soma dos pesos.' },
        { formula: 'média = (v₁p₁ + v₂p₂ + …) / (p₁ + p₂ + …)' },
      ] },
      { title: 'Dispersão e gráficos', blocks: [
        { p: 'A amplitude é a diferença entre o maior e o menor valor. Antes de ler um gráfico de barras, confira o que cada eixo mede e se o eixo vertical começa em zero.' },
      ] },
    ],
    examples: [
      { statement: 'Notas: 6, 8, 5, 8, 8. Calcule média, mediana e moda.', steps: ['Soma 35, dividida por 5: média 7.', 'Em ordem: 5, 6, 8, 8, 8. O do meio é 8.', 'O valor mais frequente é 8.'], result: 'média 7, mediana 8, moda 8' },
      { statement: 'Uma prova com nota 6 tem peso 2 e outra com nota 9 tem peso 3. Qual é a média?', steps: ['6 × 2 + 9 × 3 = 39.', 'Soma dos pesos: 5.', '39 ÷ 5 = 7,8.'], result: '7,8' },
    ],
    recap: ['Ordene os dados antes de procurar a mediana.', 'Extremos puxam a média.', 'Na média ponderada, divida pela soma dos pesos.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Qual é a média de 4, 7, 9 e 12?', 8, '(4 + 7 + 9 + 12) ÷ 4 = 32 ÷ 4 = 8.'),
    q.number(1, 'Qual é a mediana de 3, 9, 1, 7 e 5?', 5, 'Em ordem: 1, 3, 5, 7, 9. O valor do meio é 5.'),
    q.choice(1, 'Qual é a moda de 2, 3, 3, 5, 7, 3, 5?', ['2', '3', '5', '7'], 1, 'O 3 aparece três vezes, mais que qualquer outro.'),
    q.number(2, 'Qual é a mediana de 10, 4, 8 e 6?', 7, 'Em ordem: 4, 6, 8, 10. A mediana é (6 + 8) ÷ 2 = 7.'),
    q.boolean(2, 'Acrescentar um valor muito alto a um conjunto altera mais a mediana do que a média.', false, 'É o contrário: a média soma o valor extremo inteiro; a mediana só se desloca uma posição.'),
    q.number(2, 'Um estudante tirou 7 (peso 1), 5 (peso 2) e 9 (peso 2). Qual é a média ponderada?', 7, '(7 × 1 + 5 × 2 + 9 × 2) ÷ 5 = 35 ÷ 5 = 7.'),
    q.number(3, 'A média de 5 números é 14. Quatro deles são 10, 12, 15 e 18. Qual é o quinto?', 15, 'A soma dos cinco é 5 × 14 = 70. Os quatro somam 55; o quinto é 15.'),
    q.choice(3, 'Salários de um grupo, em reais: 2000, 2000, 2200, 2300 e 21500. Que medida representa melhor o salário típico?', ['a média (6000)', 'a mediana (2200)', 'a amplitude (19500)', 'o maior valor'], 1, 'O valor extremo eleva a média para 6000, longe da maioria; a mediana, 2200, fica onde está o grupo.'),
  ],
};
