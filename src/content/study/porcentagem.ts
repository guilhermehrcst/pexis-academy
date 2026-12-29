import { bank, type TopicContent } from './define.ts';

const q = bank('porcentagem');

export const porcentagem: TopicContent = {
  lesson: {
    id: 'porcentagem',
    title: 'Porcentagem',
    summary: 'Calcular percentuais, aumentos, descontos e variações sucessivas.',
    objectives: ['Converter entre porcentagem, fração e decimal', 'Aplicar aumentos e descontos com um fator multiplicativo', 'Calcular variações sucessivas'],
    prerequisites: ['fracoes', 'razao-proporcao'],
    sections: [
      { title: 'Por cento', blocks: [
        { p: 'x% significa x em cada 100. Calcular x% de um valor é multiplicá-lo por x/100.' },
        { formula: '18% = 18/100 = 0,18    18% de 250 = 0,18 × 250 = 45' },
      ] },
      { title: 'Fator de aumento e de desconto', blocks: [
        { p: 'Um aumento de 20% deixa o valor em 120% do original: multiplique por 1,20. Um desconto de 20% deixa 80%: multiplique por 0,80.' },
        { formula: 'novo valor = valor × (1 ± taxa)' },
      ] },
      { title: 'Variações sucessivas', blocks: [
        { p: 'Percentuais aplicados em sequência não se somam, porque cada um age sobre um valor diferente. Multiplique os fatores. Subir 10% e depois descer 10% resulta em 1,10 × 0,90 = 0,99: uma queda de 1%.' },
        { p: 'Para saber a variação percentual, compare a diferença com o valor inicial.' },
        { formula: 'variação = (final − inicial) ÷ inicial × 100%' },
      ] },
    ],
    examples: [
      { statement: 'Uma mochila de R$ 80 está com 15% de desconto. Quanto custa?', steps: ['Desconto de 15% deixa 85% do preço.', '80 × 0,85 = 68.'], result: 'R$ 68' },
      { statement: 'Um preço passou de R$ 40 para R$ 50. Qual foi o aumento percentual?', steps: ['Diferença: 50 − 40 = 10.', 'Em relação ao inicial: 10 ÷ 40 = 0,25.'], result: '25%' },
    ],
    recap: ['x% é x/100.', 'Aumento: fator maior que 1. Desconto: fator menor que 1.', 'Variações sucessivas se multiplicam, não se somam.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Quanto é 25% de 360?', 90, '25% é a quarta parte: 360 ÷ 4 = 90.'),
    q.choice(1, 'Qual decimal representa 7%?', ['0,7', '0,07', '7,0', '0,007'], 1, '7% = 7/100 = 0,07.'),
    q.number(1, 'Um produto de R$ 200 recebe 10% de desconto. Qual é o novo preço, em reais?', 180, '200 × 0,90 = 180.', { unit: 'reais' }),
    q.boolean(2, 'Um aumento de 10% seguido de um desconto de 10% devolve o preço original.', false, '1,10 × 0,90 = 0,99: o preço final é 1% menor que o original.'),
    q.number(2, 'Em uma prova de 40 questões, um estudante acertou 34. Qual foi a porcentagem de acertos?', 85, '34 ÷ 40 = 0,85 = 85%.', { unit: '%' }),
    q.choice(2, 'Dois aumentos sucessivos de 20% equivalem a um aumento único de:', ['40%', '44%', '24%', '42%'], 1, '1,20 × 1,20 = 1,44: aumento de 44%.'),
    q.number(3, 'Depois de um desconto de 30%, um tênis custa R$ 210. Qual era o preço original, em reais?', 300, 'O preço pago é 70% do original: x × 0,70 = 210, então x = 300.', { unit: 'reais' }),
    q.number(3, 'A população de uma cidade passou de 80 000 para 92 000. Qual foi o crescimento percentual?', 15, '(92 000 − 80 000) ÷ 80 000 = 12 000 ÷ 80 000 = 0,15 = 15%.', { unit: '%' }),
  ],
};
