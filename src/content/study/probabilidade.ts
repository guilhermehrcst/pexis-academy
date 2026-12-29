import { bank, type TopicContent } from './define.ts';

const q = bank('probabilidade');

export const probabilidade: TopicContent = {
  lesson: {
    id: 'probabilidade',
    title: 'Contagem e probabilidade',
    summary: 'O princípio multiplicativo e o cálculo de chances em espaços equiprováveis.',
    objectives: ['Contar possibilidades com o princípio multiplicativo', 'Calcular probabilidades simples', 'Combinar eventos independentes e complementares'],
    prerequisites: ['fracoes', 'porcentagem'],
    sections: [
      { title: 'Contar antes de calcular', blocks: [
        { p: 'Se uma escolha pode ser feita de m maneiras e, para cada uma, outra pode ser feita de n maneiras, há m × n combinações. Três camisetas e duas calças formam 6 conjuntos.' },
      ] },
      { title: 'Probabilidade', blocks: [
        { p: 'Quando todos os resultados têm a mesma chance, a probabilidade é a razão entre os casos favoráveis e os casos possíveis. Ela vai de 0 (impossível) a 1 (certo).' },
        { formula: 'P = casos favoráveis / casos possíveis' },
      ] },
      { title: 'Complementar e independentes', blocks: [
        { p: 'A probabilidade de algo não acontecer é 1 − P. Eventos são independentes quando um não muda a chance do outro; a probabilidade de ambos é o produto.' },
        { formula: 'P(não A) = 1 − P(A)    P(A e B) = P(A) × P(B)' },
        { p: 'Se uma bola retirada não volta para a caixa, a segunda retirada depende da primeira: recalcule os totais.' },
      ] },
    ],
    examples: [
      { statement: 'Ao lançar um dado comum, qual é a probabilidade de sair um número maior que 4?', steps: ['Possíveis: 1, 2, 3, 4, 5, 6.', 'Favoráveis: 5 e 6.', 'P = 2/6.'], result: '1/3' },
      { statement: 'Lançando duas moedas, qual é a probabilidade de sair ao menos uma cara?', steps: ['O contrário é não sair cara: coroa e coroa.', 'P(coroa, coroa) = 1/2 × 1/2 = 1/4.', '1 − 1/4 = 3/4.'], result: '3/4' },
    ],
    recap: ['Conte os casos possíveis antes de dividir.', '“Ao menos um” costuma ser mais fácil pelo complementar.', 'Sem reposição, os totais mudam.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Há 4 opções de entrada e 3 de prato principal. Quantos cardápios diferentes com uma entrada e um prato existem?', 12, '4 × 3 = 12.'),
    q.choice(1, 'Ao lançar um dado de seis faces, a probabilidade de sair um número par é:', ['1/6', '1/3', '1/2', '2/3'], 2, 'Pares: 2, 4 e 6. São 3 de 6 casos, ou 1/2.'),
    q.boolean(1, 'Uma probabilidade pode ser igual a 1,2.', false, 'Probabilidades vão de 0 a 1.'),
    q.number(2, 'Uma urna tem 3 bolas vermelhas e 7 azuis. Qual é a probabilidade de tirar uma vermelha? Responda como fração ou decimal.', 0.3, '3 favoráveis em 10 possíveis: 3/10 = 0,3.'),
    q.choice(2, 'Lançando três moedas, a probabilidade de sair três caras é:', ['1/3', '1/6', '1/8', '3/8'], 2, 'São eventos independentes: 1/2 × 1/2 × 1/2 = 1/8.'),
    q.number(2, 'A previsão dá 35% de chance de chuva. Qual é a chance, em %, de não chover?', 65, '100% − 35% = 65%.', { unit: '%' }),
    q.number(3, 'De uma caixa com 4 bolas verdes e 6 brancas, tiram-se duas sem reposição. Qual é a probabilidade de ambas serem verdes? Responda como fração.', 2 / 15, '4/10 × 3/9 = 12/90 = 2/15.', { tolerance: 0.001 }),
    q.number(3, 'Quantas senhas de 3 algarismos distintos se pode formar com os algarismos de 0 a 9?', 720, '10 × 9 × 8 = 720.'),
  ],
};
