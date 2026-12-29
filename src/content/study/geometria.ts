import { bank, type TopicContent } from './define.ts';

const q = bank('geometria');

export const geometria: TopicContent = {
  lesson: {
    id: 'geometria',
    title: 'Geometria plana e espacial',
    summary: 'Ângulos, o teorema de Pitágoras, áreas e volumes.',
    objectives: ['Usar a soma dos ângulos de um triângulo', 'Aplicar o teorema de Pitágoras', 'Calcular perímetros, áreas e volumes'],
    prerequisites: ['aritmetica', 'equacoes'],
    sections: [
      { title: 'Ângulos', blocks: [
        { p: 'A soma dos ângulos internos de um triângulo é 180°. Num polígono de n lados, a soma é (n − 2) × 180°.' },
      ] },
      { title: 'Pitágoras', blocks: [
        { p: 'Num triângulo retângulo, o quadrado da hipotenusa (o lado oposto ao ângulo reto) é igual à soma dos quadrados dos catetos.' },
        { formula: 'a² = b² + c²' },
      ] },
      { title: 'Perímetro, área e volume', blocks: [
        { p: 'Perímetro é o comprimento do contorno. Área mede superfície, em unidades quadradas. Volume mede espaço, em unidades cúbicas; 1 dm³ é 1 litro.' },
        { list: ['Retângulo: base × altura.', 'Triângulo: base × altura ÷ 2.', 'Trapézio: (base maior + base menor) × altura ÷ 2.', 'Círculo: área π × r², comprimento 2 × π × r.', 'Paralelepípedo: comprimento × largura × altura.', 'Cilindro: π × r² × altura.'] },
      ] },
    ],
    examples: [
      { statement: 'Uma escada de 5 m está apoiada numa parede, com o pé a 3 m dela. Que altura alcança?', steps: ['Parede e chão formam um ângulo reto.', '5² = 3² + h².', 'h² = 25 − 9 = 16.'], result: '4 m' },
      { statement: 'Uma caixa d’água mede 2 m × 1,5 m × 1 m. Quantos litros comporta?', steps: ['Volume: 2 × 1,5 × 1 = 3 m³.', '1 m³ = 1000 litros.'], result: '3000 litros' },
    ],
    recap: ['Triângulo: ângulos somam 180°.', 'Pitágoras só vale em triângulo retângulo.', 'Área em unidades quadradas, volume em cúbicas.'],
    materials: ['kultivi-math-enem'],
  },
  questions: [
    q.number(1, 'Dois ângulos de um triângulo medem 50° e 60°. Quanto mede o terceiro, em graus?', 70, '180 − 50 − 60 = 70.', { unit: 'graus' }),
    q.number(1, 'Qual é a área, em cm², de um retângulo de 8 cm por 5 cm?', 40, '8 × 5 = 40 cm².', { unit: 'cm²' }),
    q.boolean(1, 'Um triângulo de lados 6, 8 e 10 é retângulo.', true, '6² + 8² = 36 + 64 = 100 = 10².'),
    q.number(2, 'Um triângulo retângulo tem catetos 9 e 12. Qual é a medida da hipotenusa?', 15, '9² + 12² = 81 + 144 = 225, e √225 = 15.'),
    q.choice(2, 'Qual é a área de um círculo de raio 5 cm, usando π ≈ 3,14?', ['31,4 cm²', '78,5 cm²', '15,7 cm²', '314 cm²'], 1, 'π × r² ≈ 3,14 × 25 = 78,5 cm².'),
    q.number(2, 'Um terreno em forma de trapézio tem bases de 20 m e 12 m e altura de 10 m. Qual é a área em m²?', 160, '(20 + 12) × 10 ÷ 2 = 160 m².', { unit: 'm²' }),
    q.choice(3, 'Se o lado de um quadrado dobra, a sua área fica:', ['2 vezes maior', '4 vezes maior', '8 vezes maior', 'igual'], 1, '(2L)² = 4L²: a área é multiplicada por 4.'),
    q.number(3, 'Um aquário mede 60 cm × 30 cm × 40 cm. Qual é sua capacidade em litros?', 72, '60 × 30 × 40 = 72 000 cm³. Como 1 litro = 1000 cm³, são 72 litros.', { unit: 'litros' }),
  ],
};
