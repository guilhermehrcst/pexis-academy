import { bank, type TopicContent } from './define.ts';

const q = bank('razao-proporcao');

export const razaoProporcao: TopicContent = {
  lesson: {
    id: 'razao-proporcao',
    title: 'Razão e proporção',
    summary: 'Comparar grandezas, resolver proporções e distinguir relação direta de inversa.',
    objectives: ['Escrever e interpretar razões', 'Resolver proporções', 'Identificar grandezas direta e inversamente proporcionais'],
    prerequisites: ['fracoes'],
    sections: [
      { title: 'Razão', blocks: [
        { p: 'A razão entre a e b é a divisão a/b. Ela compara: numa turma com 12 meninas e 18 meninos, a razão de meninas para meninos é 12/18 = 2/3, ou seja, 2 para cada 3.' },
        { p: 'As duas grandezas precisam estar na mesma unidade quando são do mesmo tipo. Escalas de mapa são razões: 1 : 100 000 quer dizer que 1 cm no mapa vale 100 000 cm, isto é, 1 km.' },
      ] },
      { title: 'Proporção', blocks: [
        { p: 'Uma proporção é uma igualdade entre razões. Nela, o produto dos meios é igual ao produto dos extremos.' },
        { formula: 'a/b = c/d  ⇔  a × d = b × c' },
      ] },
      { title: 'Direta e inversa', blocks: [
        { p: 'Duas grandezas são diretamente proporcionais quando dobrar uma dobra a outra: litros de combustível e preço pago. São inversamente proporcionais quando dobrar uma divide a outra por dois: velocidade e tempo para o mesmo percurso.' },
        { list: ['Direta: y/x é constante.', 'Inversa: x × y é constante.'] },
      ] },
    ],
    examples: [
      { statement: 'Uma receita para 6 pessoas usa 300 g de arroz. Quanto usar para 10 pessoas?', steps: ['Mais pessoas, mais arroz: grandezas diretas.', '300/6 = x/10.', '6x = 3000, então x = 500.'], result: '500 g' },
      { statement: '4 operários fazem um serviço em 15 dias. No mesmo ritmo, 6 operários levam quantos dias?', steps: ['Mais operários, menos dias: grandezas inversas.', '4 × 15 = 6 × x.', 'x = 60 ÷ 6 = 10.'], result: '10 dias' },
    ],
    recap: ['Razão é divisão com significado.', 'Antes de montar a proporção, decida se a relação é direta ou inversa.', 'Direta: quociente constante. Inversa: produto constante.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.choice(1, 'Numa caixa há 8 bolas azuis e 12 vermelhas. Qual é a razão de azuis para vermelhas, simplificada?', ['2/3', '3/2', '2/5', '8/20'], 0, '8/12 = 2/3.'),
    q.number(1, 'Resolva a proporção 3/4 = x/20.', 15, '4x = 60, então x = 15.'),
    q.boolean(1, 'Para o mesmo percurso, velocidade média e tempo de viagem são diretamente proporcionais.', false, 'São inversamente proporcionais: ao dobrar a velocidade, o tempo cai pela metade.'),
    q.number(2, 'Em um mapa de escala 1 : 50 000, duas cidades estão a 8 cm. Qual é a distância real em quilômetros?', 4, '8 cm × 50 000 = 400 000 cm = 4 000 m = 4 km.', { unit: 'km' }),
    q.number(2, 'Um carro percorre 240 km com 20 litros. No mesmo consumo, quantos litros gasta em 420 km?', 35, 'São grandezas diretas: faz 240/20 = 12 km por litro, e 420 ÷ 12 = 35 litros.', { unit: 'litros' }),
    q.choice(2, 'Três torneiras iguais enchem um tanque em 8 horas. Em quanto tempo 6 torneiras encheriam o mesmo tanque?', ['16 h', '4 h', '6 h', '2 h'], 1, 'Grandezas inversas: 3 × 8 = 6 × t, então t = 4 h.'),
    q.number(3, 'Divida R$ 600 entre duas pessoas na razão 2 : 3. Quanto recebe quem fica com a maior parte, em reais?', 360, 'São 2 + 3 = 5 partes de 120 reais. A maior parte são 3 × 120 = 360.', { unit: 'reais' }),
    q.number(3, '5 máquinas produzem 600 peças em 4 horas. Quantas peças 8 máquinas iguais produzem em 3 horas?', 720, 'Cada máquina produz 600 ÷ 5 ÷ 4 = 30 peças por hora. Então 8 × 3 × 30 = 720.', { unit: 'peças' }),
  ],
};
