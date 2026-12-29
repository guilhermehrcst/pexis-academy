import { bank, type TopicContent } from './define.ts';

const q = bank('aritmetica');

export const aritmetica: TopicContent = {
  lesson: {
    id: 'aritmetica',
    title: 'Aritmética: operações e ordem',
    summary: 'A ordem das operações, os números negativos, potências e o mínimo múltiplo comum.',
    objectives: ['Calcular expressões respeitando a ordem das operações', 'Operar com números negativos', 'Encontrar o mmc e o mdc de dois números'],
    prerequisites: [],
    sections: [
      { title: 'A ordem das operações', blocks: [
        { p: 'Numa expressão com várias operações, a ordem não é a da leitura. Resolva primeiro o que está entre parênteses, depois potências e raízes, depois multiplicações e divisões (da esquerda para a direita) e, por último, somas e subtrações (também da esquerda para a direita).' },
        { formula: 'parênteses → potências → × e ÷ → + e −' },
      ] },
      { title: 'Números negativos', blocks: [
        { p: 'Somar um número negativo é o mesmo que subtrair o seu oposto. Na multiplicação e na divisão, sinais iguais dão resultado positivo e sinais diferentes dão resultado negativo.' },
        { list: ['(−3) × (−4) = 12', '(−3) × 4 = −12', '5 − (−2) = 7'] },
        { p: 'Atenção: −3² vale −9, porque a potência é feita antes do sinal. Já (−3)² vale 9.' },
      ] },
      { title: 'Múltiplos e divisores', blocks: [
        { p: 'O mínimo múltiplo comum (mmc) é o menor número positivo que é múltiplo de ambos. O máximo divisor comum (mdc) é o maior número que divide ambos. Decompor em fatores primos resolve os dois.' },
        { formula: '12 = 2² × 3    18 = 2 × 3²    mmc = 2² × 3² = 36    mdc = 2 × 3 = 6' },
      ] },
    ],
    examples: [
      { statement: 'Calcule 8 + 2 × (7 − 3)².', steps: ['Parênteses: 7 − 3 = 4.', 'Potência: 4² = 16.', 'Multiplicação: 2 × 16 = 32.', 'Soma: 8 + 32 = 40.'], result: '40' },
      { statement: 'Dois ônibus saem juntos do terminal. Um sai a cada 12 minutos e o outro a cada 18. Depois de quanto tempo saem juntos de novo?', steps: ['Os horários de cada um são os múltiplos de 12 e de 18.', 'A primeira coincidência é o mmc(12, 18).', 'mmc = 2² × 3² = 36.'], result: '36 minutos' },
    ],
    recap: ['Parênteses, potências, multiplicação e divisão, soma e subtração, nesta ordem.', 'Sinais iguais: positivo. Sinais diferentes: negativo.', 'mmc serve para encontros que se repetem; mdc, para repartir em partes iguais.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Calcule 5 + 3 × 4.', 17, 'A multiplicação vem antes da soma: 3 × 4 = 12, e 5 + 12 = 17.'),
    q.choice(1, 'Qual é o valor de 20 − 12 ÷ 4 × 2?', ['4', '14', '18,5', '1'], 1, 'Divisão e multiplicação da esquerda para a direita: 12 ÷ 4 = 3 e 3 × 2 = 6. Depois, 20 − 6 = 14.'),
    q.boolean(1, '(−5) × (−2) é igual a −10.', false, 'Dois fatores negativos dão produto positivo: (−5) × (−2) = 10.'),
    q.number(2, 'Calcule −4² + (−4)².', 0, '−4² = −16 (a potência vem antes do sinal) e (−4)² = 16. A soma é 0.'),
    q.number(2, 'Qual é o mmc de 8 e 12?', 24, '8 = 2³ e 12 = 2² × 3. O mmc usa cada fator no maior expoente: 2³ × 3 = 24.'),
    q.choice(2, 'Uma fita de 48 cm e outra de 60 cm serão cortadas em pedaços iguais, do maior tamanho possível, sem sobras. Qual é o tamanho de cada pedaço?', ['6 cm', '12 cm', '24 cm', '4 cm'], 1, 'É o mdc(48, 60). 48 = 2⁴ × 3 e 60 = 2² × 3 × 5, então o mdc é 2² × 3 = 12 cm.'),
    q.number(3, 'Calcule [30 − 2 × (3 + 2²)] ÷ 4.', 4, 'Dentro dos parênteses: 3 + 4 = 7. Depois 2 × 7 = 14 e 30 − 14 = 16. Por fim, 16 ÷ 4 = 4.'),
    q.boolean(2, 'Todo número primo é ímpar.', false, '2 é primo (só tem os divisores 1 e 2) e é par.'),
  ],
};
