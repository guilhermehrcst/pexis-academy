// The museum: what each exhibition says, shows and leads to. Everything here was read at its source on the date in `checked`, and each part
// names where it comes from. The titles and the interface are translated (src/locales/<code>/museum.json); the texts were written in
// Portuguese and the page says so. An object is published only with a source, a licence that allows it here, and a credit.
//   No institution named here is a partner of Paulex Edu: they are where the thing was read or taken from.
import type { AreaId } from '../taxonomy.ts';
import type { ExhibitionId } from './state.ts';

export const DEPARTMENTS = ['humanidade', 'ciencia', 'astronomia', 'tecnologia', 'natural', 'arte', 'brasil'] as const;
export type DepartmentId = (typeof DEPARTMENTS)[number];
const CHECKED = '2026-12-31';

/* ---- Where it was read. */
const stax = (book: string, page: string, part: string) => ({ name: `OpenStax, ${book}, ${part}`, url: `https://openstax.org/books/${page}` });
const nasa = (path: string, name: string) => ({ name: `NASA, ${name}`, url: `https://science.nasa.gov/${path}` });
const doaj = (id: string, name: string) => ({ name, url: `https://doaj.org/article/${id}` });
export const SOURCES = {
  planets: stax('Astronomy 2e', 'astronomy-2e/pages/f-physical-and-orbital-data-for-the-planets', 'apêndice F'),
  sun: nasa('sun/facts/', 'Sun: Facts'),
  mercury: nasa('mercury/facts/', 'Mercury: Facts'), venus: nasa('venus/venus-facts/', 'Venus: Facts'), earth: nasa('earth/facts/', 'Facts About Earth'), mars: nasa('mars/facts/', 'Mars: Facts'),
  jupiter: nasa('jupiter/jupiter-facts/', 'Jupiter: Facts'), saturn: nasa('saturn/facts/', 'Saturn: Facts'), uranus: nasa('uranus/facts/', 'Uranus: Facts'), neptune: nasa('neptune/neptune-facts/', 'Neptune: Facts'),
  computing: stax('Introduction to Computer Science', 'introduction-computer-science/pages/1-1-computer-science', 'seção 1.1'),
  langC: stax('Introduction to Computer Science', 'introduction-computer-science/pages/4-2-building-c-programs', 'seção 4.2'),
  langHigh: stax('Introduction to Computer Science', 'introduction-computer-science/pages/7-1-programming-language-foundations', 'seção 7.1'),
  babbage: { name: 'Charles Babbage, Passages from the Life of a Philosopher, 1864', url: 'https://www.gutenberg.org/ebooks/57532' },
  ibm704: { name: 'NASA, imagem LRC-1957-B701_P-05391', url: 'https://images.nasa.gov/details/LRC-1957-B701_P-05391' },
  johnson: { name: 'NASA, imagem LRC-1962-B701_P-09381', url: 'https://images.nasa.gov/details/LRC-1962-B701_P-09381' },
  lua: { name: 'R. Ierusalimschy, L. H. de Figueiredo e W. Celes, The evolution of an extension language: a history of Lua, 2001', url: 'https://www.lua.org/history.html' },
  python: { name: 'Python Software Foundation, História e licença', url: 'https://docs.python.org/pt-br/3/license.html' },
  js: { name: 'MDN, JavaScript', url: 'https://developer.mozilla.org/en-US/docs/Glossary/JavaScript' },
  airships: { name: 'Alberto Santos-Dumont, My Airships, 1904', url: 'https://www.gutenberg.org/ebooks/42344' },
  bis: doaj('b8b724b8b5f6425cb2453ad90eee131c', 'A CFD-based analysis of the 14-Bis aircraft aerodynamics and stability, Journal of Aerospace Technology and Management, 2011'),
  pioneer: doaj('ea0b42ea9ee541dbac5d9f95b2a10c69', 'Alberto Santos-Dumont: pioneiro da aviação, Exacta, 2008'),
  reptiles: stax('Biology 2e', 'biology-2e/pages/29-4-reptiles', 'seção 29.4'),
  crisis: stax('Biology 2e', 'biology-2e/pages/47-1-the-biodiversity-crisis', 'seção 47.1'),
  matthew: { name: 'W. D. Matthew, Dinosaurs, 1915', url: 'https://www.gutenberg.org/ebooks/19302' },
  atom22: stax('Chemistry 2e', 'chemistry-2e/pages/2-2-evolution-of-atomic-theory', 'seção 2.2'),
  atom23: stax('Chemistry 2e', 'chemistry-2e/pages/2-3-atomic-structure-and-symbolism', 'seção 2.3'),
  atom62: stax('Chemistry 2e', 'chemistry-2e/pages/6-2-the-bohr-model', 'seção 6.2'),
  atom63: stax('Chemistry 2e', 'chemistry-2e/pages/6-3-development-of-quantum-theory', 'seção 6.3'),
  lattes: doaj('34643866d01749609e75305423ba9de7', 'César Lattes: um dos descobridores do então Méson Pi, Caderno Brasileiro de Ensino de Física, 1990'),
  lattesHow: doaj('4704f70c0241452dac1aab9cffb85d0c', 'O conhecimento não verbal na história das ciências: o saber-fazer de César Lattes, Estudos Avançados, 2023'),
} as const satisfies Record<string, { name: string; url: string }>;
export type SourceId = keyof typeof SOURCES;

/* ---- Objects. */
export type ImageLicence = 'nasa' | 'pd';
export interface MuseumObject {
  id: string; title: string; author: string; date: string;
  /** Who keeps or published it. */ institution: string;
  source: string; licence: ImageLicence; credit: string; text: string; alt: string; checked: string;
  image: { src: string; w: number; h: number };
}
const image = (id: string, w: number, h: number) => ({ src: `/museum/${id}.webp`, w, h });
const sky = (id: string, code: string, title: string, date: string, credit: string, w: number, h: number, alt: string, text: string): MuseumObject => ({
  id, title, author: credit, date, institution: 'NASA', source: `https://images.nasa.gov/details/${code}`, licence: 'nasa', credit, alt, text, checked: CHECKED, image: image(id, w, h),
});
const book = (n: 42344 | 19302 | 57532, id: string, title: string, author: string, date: string, credit: string, w: number, h: number, alt: string, text: string): MuseumObject => ({
  id, title, author, date, institution: 'Project Gutenberg', source: `https://www.gutenberg.org/ebooks/${n}`, licence: 'pd', credit, alt, text, checked: CHECKED, image: image(id, w, h),
});
const AIR = 'Fotografia publicada em My Airships, de Alberto Santos-Dumont, 1904';
const DINO = 'Publicado em Dinosaurs, de W. D. Matthew, American Museum of Natural History, 1915';
const [unsigned, mounted] = ['Fotografia sem autoria indicada no livro', 'American Museum of Natural History'];
export const OBJECTS: readonly MuseumObject[] = [
  sky('mercurio', 'PIA16853', 'Mercúrio, em cores realçadas', '2013', 'NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington', 1000, 563, 'Mercúrio inteiro sobre fundo preto, com manchas azuladas e amareladas e crateras de raios claros.', 'As cores foram realçadas para separar tipos de rocha: a olho nu, o planeta é cinzento.'),
  sky('venus', 'PIA00104', 'Vênus sem as nuvens', '1996', 'NASA/JPL', 1000, 1000, 'O globo de Vênus em tons de laranja, com relevo claro cortado por linhas.', 'Não é uma fotografia: é a superfície medida por radar pela sonda Magellan, por baixo das nuvens. A cor foi acrescentada.'),
  sky('terra', 'as17-148-22727', 'A Terra vista da Apollo 17', '1972', 'NASA', 1000, 1000, 'A Terra inteira, com a África, a Península Arábica e a Antártida coberta de gelo.', 'Fotografada pela tripulação a caminho da Lua, em 7 de dezembro de 1972.'),
  sky('marte', 'PIA00407', 'Marte', '1998', 'NASA/JPL/USGS', 1000, 1000, 'O globo alaranjado de Marte, com um longo desfiladeiro no centro.', 'Mosaico de imagens das sondas Viking. O corte no meio é o Valles Marineris.'),
  sky('jupiter', 'PIA02873', 'Júpiter', '2000', 'NASA/JPL/University of Arizona', 1000, 563, 'Júpiter com faixas claras e castanhas e a Grande Mancha Vermelha à direita.', 'Montado com imagens da sonda Cassini, que passou por ele a caminho de Saturno.'),
  sky('saturno', 'PIA11141', 'Saturno e seus anéis', '2008', 'NASA/JPL/Space Science Institute', 1600, 774, 'Saturno com os anéis abertos, e a sombra do planeta sobre eles.', 'Visto pela sonda Cassini, que ficou em volta do planeta.'),
  sky('urano', 'PIA18182', 'Urano', '1986', 'NASA/JPL-Caltech', 1000, 1000, 'Um disco azul-claro quase sem detalhes.', 'Imagem da Voyager 2, a única sonda que visitou o planeta.'),
  sky('netuno', 'PIA01492', 'Netuno', '1989', 'NASA/JPL', 1000, 998, 'Netuno em azul intenso, com uma grande mancha escura e nuvens brancas finas.', 'Imagem da Voyager 2. O azul foi realçado: o planeta é mais claro do que parece aqui.'),
  book(57532, 'maquina-de-babbage', 'Parte da Máquina Diferencial nº 1', 'Benjamin Herschel Babbage', '1853', 'Xilogravura publicada em Passages from the Life of a Philosopher, de Charles Babbage, 1864', 600, 800, 'Gravura de uma máquina com três colunas de rodas numeradas e engrenagens.', 'O desenho mostra a parte montada em 1833. A máquina inteira nunca foi terminada.'),
  { id: 'ibm-704', title: 'Computador IBM 704 no centro de pesquisa de Langley', author: 'NASA', date: '1957', institution: 'NASA', source: SOURCES.ibm704.url, licence: 'nasa', credit: 'NASA', alt: 'Uma sala com armários metálicos, consoles e unidades de fita, e duas pessoas trabalhando.', text: 'Um computador ocupava uma sala. Este servia aos cálculos de aeronáutica.', checked: CHECKED, image: image('ibm-704', 1400, 893) },
  { id: 'katherine-johnson', title: 'Katherine G. Johnson em sua mesa', author: 'NASA', date: '1962', institution: 'NASA', source: SOURCES.johnson.url, licence: 'nasa', credit: 'NASA', alt: 'Katherine Johnson sentada à mesa de trabalho, com uma máquina de calcular ao lado e um globo ao fundo.', text: 'Matemática da NASA, no ano em que calculava trajetórias de voos espaciais. Antes de nomear máquinas, “computador” nomeava pessoas que faziam contas.', checked: CHECKED, image: image('katherine-johnson', 1400, 1133) },
  book(42344, 'santos-dumont', 'Alberto Santos-Dumont', unsigned, '1904', AIR, 344, 493, 'Retrato de Alberto Santos-Dumont, de terno, colarinho alto e bigode.', 'Retrato que abre o livro em que ele conta seus primeiros balões e dirigíveis.'),
  book(42344, 'dirigivel-1', 'O dirigível nº 1', unsigned, '1898', AIR, 346, 496, 'Um balão em forma de charuto sobe entre árvores, cercado de pessoas.', 'A primeira partida, em Paris, em setembro de 1898.'),
  book(42344, 'dirigivel-5', 'O dirigível nº 5', unsigned, '1901', AIR, 546, 344, 'Um dirigível longo, com uma viga leve embaixo, visto de lado no ar.', 'Com ele vieram as primeiras voltas à torre Eiffel, ainda fora do tempo do prêmio.'),
  book(42344, 'torre-eiffel', 'Volta à torre Eiffel', unsigned, '1901', AIR, 343, 498, 'Um dirigível passa ao lado do alto da torre Eiffel.', 'O nº 6 contorna a torre. O percurso do Prêmio Deutsch tinha 11 quilômetros, a fazer em meia hora.'),
  book(42344, 'medalha', 'Medalha do governo brasileiro', unsigned, '1901', AIR, 563, 260, 'As duas faces de uma medalha, com figuras em relevo.', 'Mandada gravar pelo presidente Campos Salles, em homenagem ao voo de 19 de outubro de 1901.'),
  book(42344, 'dirigivel-9', 'O dirigível nº 9', unsigned, '1903', AIR, 548, 348, 'Um pequeno dirigível oval parado diante de um prédio de Paris.', 'O menor de todos, para passear: Santos-Dumont ia com ele de casa em casa.'),
  book(19302, 'allosaurus', 'Esqueleto de Allosaurus', mounted, '1915', DINO, 1000, 525, 'Esqueleto montado de um carnívoro de duas patas curvado sobre ossos no chão.', 'Coletado em 1879 em Wyoming. Mede 34 pés e 2 polegadas, cerca de 10,4 metros.'),
  book(19302, 'tyrannosaurus', 'Tyrannosaurus ao lado de uma pessoa', mounted, '1915', DINO, 1000, 693, 'Esqueleto de Tyrannosaurus de pé, com um esqueleto humano muito menor ao lado.', 'A pose ereta era a ideia da época. Hoje se entende que o corpo ficava na horizontal, equilibrado pela cauda.'),
  book(19302, 'brontosaurus', 'Esqueleto de Brontosaurus', mounted, '1905', DINO, 1000, 666, 'Esqueleto enorme de quatro patas, com pescoço e cauda longos, em uma sala de museu.', 'Mede 66 pés e 8 polegadas, cerca de 20,3 metros. Um terço dele foi completado em gesso.'),
  book(19302, 'brontosaurus-desenho', 'Brontosaurus, como se imaginava', 'Charles R. Knight', '1915', DINO, 1000, 692, 'Pintura de um grande dinossauro de pescoço longo dentro da água, com outro na margem.', 'Na época se pensava que viviam quase dentro da água, para sustentar o peso. A ideia foi abandonada.'),
  book(19302, 'trachodon', 'Esqueletos de Trachodon', mounted, '1915', DINO, 711, 845, 'Dois esqueletos de dinossauros de bico de pato, um de pé e outro curvado.', 'O que está de pé tem 16 pés e 10 polegadas de altura, cerca de 5,1 metros.'),
  book(19302, 'pele-de-trachodon', 'Marca da pele de um dinossauro', mounted, '1915', DINO, 699, 900, 'Superfície de rocha com uma textura de pequenas escamas arredondadas.', 'Além de ossos, algumas rochas guardam a impressão da pele. Aqui se veem escamas, sem penas.'),
  book(19302, 'triceratops', 'Crânio de Triceratops', mounted, '1909', DINO, 1000, 564, 'Crânio com dois chifres longos na testa, um curto no focinho e uma placa óssea atrás.', 'Encontrado em Wyoming. Os chifres têm 2 pés e 9 polegadas e meia, cerca de 85 centímetros.'),
];

/* ---- Exhibitions. */
export type ModelId = 'solar' | 'engine' | 'programs' | 'balloon' | 'ruler' | 'atom';
export interface Section { title: string; text: readonly string[]; from: readonly SourceId[] }
export interface Moment { when: string; text: string; from: SourceId }
export interface Exhibition {
  id: ExhibitionId; department: DepartmentId; hue: AreaId; model: ModelId;
  /** quantity: what it computes can be checked. didactic: it shows how, not how much. */
  nature: 'quantity' | 'didactic';
  /** What the model leaves out, or draws out of proportion. */
  limits: string;
  /** Where the numbers of the model, or of its limits, were read, when no part of the text says it. */
  measured?: readonly SourceId[];
  sections: readonly Section[]; moments: readonly Moment[]; objects: readonly string[];
  /** src/lib/library/works.ts, src/lib/learning-resources.ts, and the languages of PCode. */
  works: readonly string[]; courses: readonly string[]; languages?: readonly ('lua' | 'python' | 'javascript')[];
  near: readonly ExhibitionId[];
}
export const EXHIBITIONS: readonly Exhibition[] = [
  {
    id: 'sistema-solar', department: 'astronomia', hue: 'natureza', model: 'solar', nature: 'quantity',
    limits: 'As distâncias, os períodos e a forma das órbitas são os medidos; na visão “lado a lado”, só a ordem é real. O tamanho dos planetas no desenho nunca está em escala com as distâncias, e a posição inicial de cada um não é a de hoje no céu.',
    measured: ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'],
    sections: [
      { title: 'Uma estrela e quase nada', text: ['O Sol tem cerca de 1,4 milhão de quilômetros de diâmetro: caberiam mais de cem Terras lado a lado nele. Sua gravidade mantém tudo em volta, dos planetas gigantes aos menores fragmentos.', 'O resto é, principalmente, distância. A luz, que nada ultrapassa, leva cerca de oito minutos do Sol até a Terra e quatro horas até Netuno.'], from: ['sun', 'neptune'] },
      { title: 'Quatro de pedra, quatro gigantes', text: ['Mercúrio, Vênus, Terra e Marte são pequenos e rochosos. Júpiter e Saturno são feitos quase só de hidrogênio e hélio. Urano e Netuno têm hidrogênio e hélio por fora e, dentro, um fluido quente e denso de água, metano e amônia.', 'Júpiter tem 318 vezes a massa da Terra: mais que todos os outros planetas juntos, como a tabela permite conferir.'], from: ['planets', 'jupiter', 'uranus'] },
      { title: 'Quanto mais longe, mais devagar', text: ['Mercúrio dá uma volta em 88 dias. Netuno leva quase 165 anos: desde que foi observado pela primeira vez, em 1846, completou uma volta só, em 2011.', 'Kepler encontrou a regra: o quadrado do tempo de uma volta é proporcional ao cubo da distância. Com os números da tabela você pode verificar isso para cada planeta.'], from: ['planets', 'neptune'] },
      { title: 'Dias e estações estranhos', text: ['Vênus gira ao contrário e tão devagar que um giro demora mais do que o seu ano. É também o planeta mais quente, com cerca de 467 °C na superfície: mais que Mercúrio, embora esteja mais longe do Sol.', 'Urano tem o eixo inclinado em quase 98 graus. Gira deitado, e cada polo passa décadas no claro e décadas no escuro.'], from: ['venus', 'uranus', 'planets'] },
    ],
    moments: [
      { when: '1846', text: 'Johann Galle observa Netuno pela primeira vez, perto de onde os cálculos diziam que ele estaria.', from: 'neptune' },
      { when: '1972', text: 'A tripulação da Apollo 17 fotografa a Terra inteira.', from: 'earth' },
      { when: '1986', text: 'A Voyager 2 passa por Urano: até hoje, a única visita.', from: 'uranus' },
      { when: '1989', text: 'A mesma Voyager 2 passa por Netuno.', from: 'neptune' },
    ],
    objects: ['saturno', 'terra', 'mercurio', 'venus', 'marte', 'jupiter', 'urano', 'netuno'],
    works: ['openstax-astronomy-2e', 'espectroscopia-astronomica', 'openstax-physics'], courses: ['kultivi-physics-enem'], languages: ['python'], near: ['atomo', 'dinossauros'],
  },
  {
    id: 'historia-computacao', department: 'tecnologia', hue: 'tecnologia', model: 'engine', nature: 'quantity',
    limits: 'As contas são exatas e seguem o método que Babbage descreve no livro. A aparência é nossa: rodas em colunas, como na gravura, sem reproduzir as engrenagens.',
    sections: [
      { title: 'O problema eram os erros', text: ['No começo do século XIX, navegar, construir e fazer ciência dependia de tabelas de números calculadas à mão, e as tabelas tinham erros. Charles Babbage conta que, estudante em Cambridge, diante de uma tabela de logaritmos, imaginou que aquilo tudo poderia ser calculado por uma máquina.', 'A ideia que tornava isso possível era o método das diferenças: calcular uma tabela inteira só com somas. Uma máquina que soma é muito mais simples do que uma que multiplica.'], from: ['babbage', 'computing'] },
      { title: 'De uma tabela a qualquer cálculo', text: ['A Máquina Diferencial começou a ser construída em 1823, teve uma parte montada em 1833 e foi abandonada em 1842. Babbage já pensava em outra: a Máquina Analítica, que seguiria instruções em cartões, com memória e uma unidade de cálculo.', 'Ada Lovelace escreveu sobre ela e descreveu sequências de instruções que a máquina poderia executar. Por isso costuma ser chamada de primeira pessoa a programar.'], from: ['babbage', 'computing'] },
      { title: 'Cartões, válvulas, salas inteiras', text: ['Em 1890, cartões perfurados contaram o censo dos Estados Unidos com as máquinas de Herman Hollerith. Em 1945 ficou pronto o ENIAC, com milhares de válvulas no lugar das engrenagens. Era de uso geral: executava o programa que lhe dessem, e quem o programava eram, muitas vezes, mulheres.', 'Mudou o material, não a ideia. Um computador continua a seguir, uma a uma, as instruções de um programa.'], from: ['computing'] },
    ],
    moments: [
      { when: '1614', text: 'John Napier publica os logaritmos, que trocam multiplicações por somas.', from: 'computing' },
      { when: '1823', text: 'Começa a construção da Máquina Diferencial nº 1.', from: 'babbage' },
      { when: '1833', text: 'Uma parte da máquina é montada e funciona.', from: 'babbage' },
      { when: '1842', text: 'A construção é abandonada.', from: 'babbage' },
      { when: '1890', text: 'O censo dos Estados Unidos é tabulado com os cartões perfurados de Hollerith.', from: 'computing' },
      { when: '1945', text: 'Fica pronto o ENIAC, um dos primeiros computadores digitais.', from: 'computing' },
      { when: '1957', text: 'Um IBM 704 trabalha no centro de pesquisa de Langley.', from: 'ibm704' },
      { when: '1974', text: 'A ARPANET, precursora da internet, liga computadores de centros de pesquisa por linhas telefônicas.', from: 'computing' },
    ],
    objects: ['maquina-de-babbage', 'ibm-704', 'katherine-johnson'],
    works: ['babbage-vida-de-um-filosofo', 'openstax-introduction-computer-science', 'deutsch-jozsa'], courses: ['cs50x', 'mit-6100l'], languages: ['python'], near: ['linguagens', 'aviacao-brasileira'],
  },
  {
    id: 'linguagens', department: 'tecnologia', hue: 'idiomas', model: 'programs', nature: 'quantity',
    limits: 'Os quatro programas foram executados e dão o resultado mostrado. A linha do tempo não é completa: tem só as linguagens cuja data foi conferida em uma fonte aberta.',
    sections: [
      { title: 'Dizer à máquina o que fazer', text: ['Um processador só entende números. Uma linguagem de programação é o acordo entre pessoas e máquinas: alguém escreve de um jeito que outra pessoa consegue ler, e um programa traduz.', 'No início dos anos 1950, uma equipe da IBM começou a fazer isso para fórmulas matemáticas: nasceu o Fortran.'], from: ['langHigh'] },
      { title: 'Uma linguagem brasileira no mundo inteiro', text: ['Lua nasceu em 1993, na PUC-Rio, no Rio de Janeiro, pelas mãos de Roberto Ierusalimschy, Luiz Henrique de Figueiredo e Waldemar Celes. Antes dela houve duas linguagens pequenas, DEL e Sol, feitas para programas de engenharia da Petrobras. O grupo percebeu que podia juntar as duas em uma só. Depois de Sol, veio Lua.', 'Foi pensada para viver dentro de outros programas: pequena, rápida e fácil de encaixar. É por isso que aparece em tantos jogos e aplicativos.'], from: ['lua'] },
      { title: 'Cada uma resolve um problema', text: ['C, criada por Dennis Ritchie em 1972, nos Bell Labs, fica perto da máquina: serve para escrever sistemas. Python, de Guido van Rossum, sucede uma linguagem de ensino chamada ABC e aposta na leitura. JavaScript nasceu em 1995 para dar vida às páginas do navegador Netscape.', 'Não há a melhor linguagem. Há a que combina com o que se quer fazer, e quem aprende uma aprende as outras mais depressa.'], from: ['langC', 'python', 'js', 'langHigh'] },
    ],
    moments: [
      { when: '1950', text: 'No início da década, a IBM começa a desenvolver o Fortran, para cálculos científicos.', from: 'langHigh' },
      { when: '1968', text: 'O COBOL, voltado a negócios, ganha um padrão nacional nos Estados Unidos.', from: 'langHigh' },
      { when: '1972', text: 'Dennis Ritchie cria a linguagem C.', from: 'langC' },
      { when: '1990', text: 'No início da década, Guido van Rossum cria Python, na Holanda.', from: 'python' },
      { when: '1993', text: 'Lua nasce na PUC-Rio.', from: 'lua' },
      { when: '1994', text: 'Lua 1.1 é a primeira versão distribuída ao público, em julho.', from: 'lua' },
      { when: '1995', text: 'JavaScript aparece no navegador Netscape, em setembro.', from: 'js' },
      { when: '2000', text: 'A Microsoft apresenta C#.', from: 'langHigh' },
    ],
    objects: ['ibm-704'],
    works: ['historia-de-lua', 'manual-lua-52-pt', 'tutorial-python', 'guia-javascript-mdn'], courses: ['fb-python', 'cs50p', 'fb-web'], languages: ['lua', 'python', 'javascript'], near: ['historia-computacao', 'aviacao-brasileira'],
  },
  {
    id: 'aviacao-brasileira', department: 'brasil', hue: 'humanas', model: 'balloon', nature: 'quantity',
    limits: 'A sustentação vem dos números do próprio Santos-Dumont: 630 m³ de hidrogênio erguiam 690 kg, e o gás de iluminação erguia cerca da metade. Temperatura, altitude e vento ficam de fora.',
    sections: [
      { title: 'Um menino e as máquinas do café', text: ['Alberto Santos-Dumont nasceu em 1873, em uma fazenda de café. No livro que escreveu em inglês, conta que conduzia as locomotivas da fazenda e brincava com as máquinas que preparavam os grãos.', 'Em Paris, encomendou um balão tão pequeno que os construtores tentaram convencê-lo a desistir. Fez com seda japonesa o “Brasil”, de 113 metros cúbicos, e voou.'], from: ['airships'] },
      { title: 'Ir aonde se quer', text: ['Subir já era possível havia mais de cem anos. Difícil era escolher o caminho. A partir de 1898, Santos-Dumont pendurou motores a gasolina em balões alongados, um dirigível após o outro, aprendendo com cada acidente.', 'Em 19 de outubro de 1901, com o nº 6, saiu de Saint-Cloud, deu a volta na torre Eiffel e voltou em cerca de meia hora, o tempo do Prêmio Deutsch. Dos 125 mil francos, deu 75 mil aos pobres de Paris e repartiu o resto com quem havia trabalhado com ele.'], from: ['airships', 'pioneer'] },
      { title: 'Mais pesado que o ar', text: ['Em 1906 veio o 14-bis, um avião. Um estudo de 2011 refez sua forma no computador para entender como voava e quanto era estável.', 'Quem voou primeiro? Depende do que se conta. No Brasil se destaca que o 14-bis decolou por seus meios diante do público e teve o voo homologado; em outros países, os voos anteriores dos irmãos Wright, nos Estados Unidos. As duas histórias aconteceram.'], from: ['bis', 'pioneer'] },
    ],
    moments: [
      { when: '1873', text: 'Santos-Dumont nasce em uma fazenda de café.', from: 'airships' },
      { when: '1898', text: 'Primeira subida do dirigível nº 1, em setembro.', from: 'airships' },
      { when: '1901', text: 'Volta à torre Eiffel com o nº 6 e Prêmio Deutsch, em 19 de outubro.', from: 'airships' },
      { when: '1904', text: 'Publicação de My Airships, de onde vêm as fotografias desta sala.', from: 'airships' },
      { when: '1906', text: 'Voo do 14-bis.', from: 'pioneer' },
    ],
    objects: ['torre-eiffel', 'santos-dumont', 'dirigivel-1', 'dirigivel-5', 'medalha', 'dirigivel-9'],
    works: ['my-airships', 'openstax-physics'], courses: ['kultivi-physics-enem', 'kultivi-history-enem'], near: ['historia-computacao', 'linguagens'],
  },
  {
    id: 'dinossauros', department: 'natural', hue: 'matematica', model: 'ruler', nature: 'quantity',
    limits: 'As barras mostram só o comprimento, em escala entre si. Quatro medidas são as publicadas em 1915; a do Tyrannosaurus é hoje considerada um pouco exagerada. A do Argentinosaurus é uma estimativa.',
    sections: [
      { title: 'Cento e sessenta milhões de anos', text: ['Os dinossauros mais antigos que se conhecem bem, como Herrerasaurus e Eoraptor, viveram na Argentina há cerca de 230 milhões de anos. Dominaram a terra firme até 65 milhões de anos atrás.', 'É tempo demais para imaginar uma cena só. Muitos dos que aparecem juntos em desenhos nunca se encontraram.'], from: ['reptiles', 'crisis'] },
      { title: 'Duas famílias, e as aves', text: ['Os cientistas separam os dinossauros em dois grandes grupos, pela forma do quadril: saurísquios, como o Tyrannosaurus e os enormes de pescoço longo, e ornitísquios, como o Triceratops.', 'Um ramo não desapareceu. As aves descendem de dinossauros terópodes, o grupo do Tyrannosaurus. Já os pterossauros, répteis que voavam na mesma época, não eram dinossauros.'], from: ['reptiles'] },
      { title: 'O fim, há 65 milhões de anos', text: ['Um grande asteroide caiu onde hoje é a península de Yucatán, no México. A hipótese é de 1980 e veio de uma pista: uma camada de rocha com muito irídio, raro na superfície da Terra e comum em meteoritos. Cerca de 75% das espécies desapareceram.', 'Na mesma época, vulcões cobriam de lava parte do que hoje é a Índia, e isso também pode ter pesado.'], from: ['crisis'] },
      { title: 'Fotografias antigas, ciência que muda', text: ['As imagens desta sala são de um livro de 1915. Os ossos são os mesmos; o que se pensa deles mudou. Um esqueleto montado é também uma hipótese, e por isso as legendas dizem o que foi corrigido.'], from: ['matthew'] },
    ],
    moments: [
      { when: '230 Ma', text: 'Herrerasaurus e Eoraptor vivem no que hoje é a Argentina, no fim do Triássico.', from: 'reptiles' },
      { when: '205 Ma', text: 'Uma extinção separa o Triássico do Jurássico.', from: 'crisis' },
      { when: '65 Ma', text: 'Fim do Cretáceo: restam as aves.', from: 'crisis' },
      { when: '1879', text: 'O Allosaurus desta sala é escavado em Wyoming.', from: 'matthew' },
      { when: '1980', text: 'O excesso de irídio leva à hipótese do asteroide.', from: 'crisis' },
    ],
    objects: ['tyrannosaurus', 'triceratops', 'allosaurus', 'brontosaurus', 'brontosaurus-desenho', 'trachodon', 'pele-de-trachodon'],
    works: ['dinossauros-do-brasil', 'dinosaurs-matthew', 'origem-das-especies', 'openstax-biology-2e'], courses: ['kultivi-biology-enem'], near: ['sistema-solar', 'atomo'],
  },
  {
    id: 'atomo', department: 'ciencia', hue: 'linguagens', model: 'atom', nature: 'didactic',
    limits: 'Mostra por que as partículas voltam, não quantas voltam. O núcleo está muito maior do que deveria: em um átomo do tamanho de um estádio, ele seria uma frutinha no centro. No experimento verdadeiro, pouquíssimas voltavam.',
    measured: ['atom23'],
    sections: [
      { title: 'A primeira peça', text: ['Por muito tempo o átomo foi, por definição, o que não se divide. No fim do século XIX, J. J. Thomson estudou os raios de um tubo sem ar e concluiu que eram feitos de partículas negativas, muito mais leves que qualquer átomo e iguais em qualquer material: os elétrons.', 'Se há peças negativas e o átomo é neutro, onde está a parte positiva? Thomson propôs, em 1904, uma massa positiva com elétrons espalhados dentro, como passas em um pudim.'], from: ['atom22'] },
      { title: 'A folha de ouro', text: ['Ernest Rutherford, Hans Geiger e Ernest Marsden atiraram partículas positivas em uma folha finíssima de ouro. Quase todas atravessaram. Algumas desviaram. Pouquíssimas voltaram.', 'Rutherford disse que era como disparar um projétil contra um lenço de papel e ele ricochetear. Só havia uma explicação: a carga positiva e quase toda a massa estão reunidas em um núcleo minúsculo. O resto do átomo é espaço quase vazio.'], from: ['atom22'] },
      { title: 'De órbitas a probabilidades', text: ['Em 1913, Niels Bohr propôs que o elétron só pode ter certas energias, e com isso explicou a luz do hidrogênio. Não funcionava para átomos maiores.', 'A teoria que veio depois não diz onde o elétron está, e sim onde é mais provável encontrá-lo. É a nuvem dos livros de hoje, e é por isso que nenhum desenho de átomo é um retrato.'], from: ['atom62', 'atom63'] },
      { title: 'César Lattes e as partículas que faltavam', text: ['O núcleo também tem o que explicar. Entre 1946 e 1948, o físico brasileiro César Lattes teve participação central na observação do méson pi, trabalhando nos laboratórios de Bristol, na Inglaterra, e de Berkeley, nos Estados Unidos.', 'Os rastros apareciam em emulsões fotográficas, e era preciso aprender a enxergá-los. De volta, Lattes ajudou a formar físicos em várias regiões do Brasil e trabalhou no Centro Brasileiro de Pesquisas Físicas, no Rio de Janeiro.'], from: ['lattes', 'lattesHow'] },
    ],
    moments: [
      { when: '1891', text: 'George Stoney dá nome ao elétron, antes de ele ser observado.', from: 'atom22' },
      { when: '1903', text: 'Hantaro Nagaoka imagina um átomo como Saturno, com elétrons em anel.', from: 'atom22' },
      { when: '1904', text: 'Thomson propõe o modelo do pudim de passas.', from: 'atom22' },
      { when: '1909', text: 'Robert Millikan mede a carga do elétron com gotas de óleo.', from: 'atom22' },
      { when: '1913', text: 'Niels Bohr propõe níveis de energia para o elétron do hidrogênio.', from: 'atom62' },
      { when: '1932', text: 'James Chadwick encontra o nêutron.', from: 'atom22' },
      { when: '1947', text: 'O méson pi é observado; César Lattes está entre os descobridores.', from: 'lattes' },
    ],
    objects: [],
    works: ['analogias-modelos-atomicos', 'openstax-chemistry-2e', 'cesar-lattes-meson-pi', 'saber-fazer-de-cesar-lattes'], courses: ['kultivi-chemistry-enem'], near: ['sistema-solar', 'historia-computacao'],
  },
];
/** What a department has: its exhibitions, and, for Brazil, what other rooms hold of it. */
export const PASSING: readonly { department: DepartmentId; exhibition: ExhibitionId }[] = [{ department: 'brasil', exhibition: 'linguagens' }, { department: 'brasil', exhibition: 'atomo' }];
export const objectOf = (id: string): MuseumObject => OBJECTS.find((o) => o.id === id)!;
/** Everything an exhibition was read from, once each, in the order it appears. */
export const sourcesOf = (e: Exhibition): SourceId[] => [...new Set([...e.sections.flatMap((s) => s.from), ...e.moments.map((m) => m.from), ...(e.measured ?? [])])];
/** The exhibitions that lead to a work or to a course: src/pages/biblioteca/index.astro shows the way back. */
export const exhibitionsWith = (id: string): Exhibition[] => EXHIBITIONS.filter((e) => e.works.includes(id) || e.courses.includes(id));
