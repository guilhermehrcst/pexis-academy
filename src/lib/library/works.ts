// The collection of /biblioteca/: works that other people wrote and other institutions keep. Each entry was opened at its source on the
// day it says, and says there who wrote it and on what terms it may be read. Nothing here is copied from the source but the title, the
// name of who wrote it and the year; the note is ours.
//   `file`: the few works whose licence allows a copy on this site. Everything else is read where it is kept.
// Pure: no DOM and no asset import, so it runs under Node's test runner.
import { publishedResources, type PublishedLearningResource } from '../learning-resources.ts';
import type { AreaId, SubjectId } from '../taxonomy.ts';
import type { LicenceId } from './licences.ts';
import { CATEGORIES, FORMATS } from './state.ts';

export { CATEGORIES, FORMATS };
export type CategoryId = (typeof CATEGORIES)[number];
export type FormatId = (typeof FORMATS)[number];
/** The area whose colour and line a discipline has. */
export const HUE_OF: Readonly<Record<CategoryId, AreaId>> = { matematica: 'matematica', fisica: 'natureza', quimica: 'natureza', biologia: 'natureza', computacao: 'tecnologia', engenharia: 'tecnologia', historia: 'humanas', filosofia: 'humanas', sociais: 'humanas', economia: 'humanas', literatura: 'linguagens', idiomas: 'idiomas' };
export type WorkLanguage = 'pt' | 'en' | 'es';

export const SOURCES = {
  gutenberg: { name: 'Project Gutenberg', home: 'https://www.gutenberg.org/' },
  openstax: { name: 'OpenStax', home: 'https://openstax.org/' },
  arxiv: { name: 'arXiv', home: 'https://arxiv.org/' },
  doaj: { name: 'DOAJ', home: 'https://doaj.org/' },
  python: { name: 'Python', home: 'https://docs.python.org/pt-br/3/' },
  lua: { name: 'Lua', home: 'https://www.lua.org/' },
  mdn: { name: 'MDN Web Docs', home: 'https://developer.mozilla.org/pt-BR/' },
  sqlite: { name: 'SQLite', home: 'https://www.sqlite.org/' },
  planalto: { name: 'Portal da Legislação', home: 'https://www.planalto.gov.br/' },
  inep: { name: 'INEP', home: 'https://www.gov.br/inep/' },
  uerj: { name: 'Revista do Vestibular UERJ', home: 'https://www.revista.vestibular.uerj.br/' },
  fuvest: { name: 'Fuvest', home: 'https://www.fuvest.br/' },
  ita: { name: 'ITA', home: 'https://vestibular.ita.br/' },
} as const;
export type SourceId = keyof typeof SOURCES;

export interface Work {
  id: string; title: string; by: string; source: SourceId; url: string; format: FormatId; categories: readonly CategoryId[]; language: WorkLanguage;
  /** Of the work, not of the copy. Null: the source does not say it. */
  year: number | null;
  /** A page of the site the work is about: Cursos has the same exam or level. */
  exams?: readonly string[]; paths?: readonly string[];
  licence: LicenceId;
  /** Where it came out, for an article. */
  venue?: string;
  note: string;
  file?: { path: string; bytes: number; pages: number };
  /** The day it was opened at its source. */
  checked: string;
  /** What this browser keeps of it (src/lib/video/items.ts). */
  key: string;
}
type Row = Omit<Work, 'checked' | 'key'>;
const ON = '2026-12-31';
const book = (n: number, id: string, title: string, by: string, year: number, categories: readonly CategoryId[], note: string, language: WorkLanguage = 'en', format: FormatId = 'livro'): Row => ({ id, title, by, source: 'gutenberg', url: `https://www.gutenberg.org/ebooks/${n}`, format, categories, language, year, licence: 'pd-us', note });
const stax = (slug: string, title: string, year: number, categories: readonly CategoryId[], note: string, more: Partial<Row> = {}): Row => ({ id: `openstax-${slug}`, title, by: 'OpenStax, Rice University', source: 'openstax', url: `https://openstax.org/details/books/${slug}`, format: 'livro', categories, language: 'en', year, licence: 'by-nc-sa', paths: ['ensino-superior'], note, ...more });
const paper = (doaj: string, id: string, title: string, by: string, venue: string, year: number, categories: readonly CategoryId[], licence: LicenceId, note: string, language: WorkLanguage = 'pt'): Row => ({ id, title, by, source: 'doaj', url: `https://doaj.org/article/${doaj}`, format: 'artigo', categories, language, year, licence, venue, note });
const arxiv = (n: string, id: string, title: string, by: string, year: number, categories: readonly CategoryId[], licence: LicenceId, language: WorkLanguage, note: string, more: Partial<Row> = {}): Row => ({ id, title, by, source: 'arxiv', url: `https://arxiv.org/abs/${n}`, format: 'artigo', categories, language, year, licence, note, ...more });

const ROWS: readonly Row[] = [
  // Literature.
  book(55752, 'dom-casmurro', 'Dom Casmurro', 'Machado de Assis', 1899, ['literatura'], 'Bento Santiago conta a própria vida e tenta provar uma traição que o leitor precisa julgar sozinho.', 'pt'),
  book(54829, 'bras-cubas', 'Memorias Posthumas de Braz Cubas', 'Machado de Assis', 1881, ['literatura'], 'Um defunto escreve suas memórias e ri do mundo que deixou. Na ortografia da época.', 'pt'),
  book(55682, 'quincas-borba', 'Quincas Borba', 'Machado de Assis', 1891, ['literatura', 'filosofia'], 'Um professor de Barbacena herda uma fortuna e uma filosofia, o Humanitismo.', 'pt'),
  book(57001, 'papeis-avulsos', 'Papeis Avulsos', 'Machado de Assis', 1882, ['literatura'], 'Contos, entre eles “O Alienista”.', 'pt'),
  book(67535, 'policarpo-quaresma', 'Triste Fim de Polycarpo Quaresma', 'Lima Barreto', 1915, ['literatura', 'historia'], 'Um patriota leva o Brasil a sério nos primeiros anos da República.', 'pt'),
  book(67740, 'iracema', 'Iracema', 'José de Alencar', 1865, ['literatura'], 'Romance indianista sobre a origem do Ceará.', 'pt'),
  book(3333, 'os-lusiadas', 'Os Lusíadas', 'Luís de Camões', 1572, ['literatura', 'historia'], 'A viagem de Vasco da Gama em dez cantos.', 'pt'),
  book(40409, 'os-maias', 'Os Maias', 'Eça de Queirós', 1888, ['literatura'], 'Três gerações de uma família de Lisboa, no realismo português.', 'pt'),
  // Languages.
  book(31552, 'dicionario-candido-de-figueiredo', 'Novo dicionário da língua portuguesa', 'Cândido de Figueiredo', 1913, ['idiomas', 'literatura'], 'Para entender palavras de livros antigos: o sentido é o do começo do século XX.', 'pt'),
  // Mathematics.
  book(21076, 'elementos-de-euclides', 'The First Six Books of the Elements of Euclid', 'Euclides; edição de John Casey', 1885, ['matematica', 'historia'], 'A geometria plana demonstrada passo a passo, com exercícios.'),
  book(33283, 'calculus-made-easy', 'Calculus Made Easy', 'Silvanus P. Thompson', 1914, ['matematica'], 'Um livro de cálculo famoso por explicar com palavras simples.'),
  book(97, 'flatland', 'Flatland: A Romance of Many Dimensions', 'Edwin A. Abbott', 1884, ['matematica', 'literatura'], 'Um quadrado que vive no plano descobre a terceira dimensão.'),
  stax('calculus-volume-1', 'Calculus Volume 1', 2016, ['matematica', 'engenharia'], 'Limites, derivadas e integrais, com exercícios e respostas.'),
  stax('calculus-volume-2', 'Calculus Volume 2', 2016, ['matematica', 'engenharia'], 'Técnicas de integração, séries e equações diferenciais.'),
  stax('calculus-volume-3', 'Calculus Volume 3', 2016, ['matematica', 'engenharia'], 'Vetores, funções de várias variáveis e cálculo vetorial.'),
  stax('precalculus-2e', 'Precalculus 2e', 2021, ['matematica'], 'Funções, trigonometria e matrizes: o que o cálculo pressupõe.'),
  stax('introductory-statistics-2e', 'Introductory Statistics 2e', 2023, ['matematica', 'sociais'], 'Um primeiro curso de estatística, dos gráficos aos testes de hipóteses.'),
  stax('contemporary-mathematics', 'Contemporary Mathematics', 2023, ['matematica'], 'Lógica, conjuntos, finanças e votação: a matemática de quem não segue exatas.'),
  paper('03c11e0c106646899f4ce60cd8c7ba6d', 'probabilidade-no-ensino-medio', 'Uma proposta para o estudo de probabilidade no ensino médio', 'José Marcos Lopes; João Vitor Teodoro; Josiane de Carvalho Rezende', 'Zetetiké', 2012, ['matematica'], 'by-nc-nd', 'Ensinar probabilidade a partir da resolução de um problema.'),
  // Physics.
  book(30155, 'relatividade-einstein', 'Relativity: The Special and General Theory', 'Albert Einstein; tradução de Robert W. Lawson', 1916, ['fisica'], 'A teoria explicada pelo autor a quem não é físico.'),
  stax('physics', 'Physics', 2020, ['fisica'], 'Física do ensino médio, com laboratórios e problemas.', { licence: 'by', paths: ['ensino-medio'] }),
  stax('university-physics-volume-1', 'University Physics Volume 1', 2016, ['fisica', 'engenharia'], 'Mecânica, som, oscilações e ondas, com cálculo.'),
  stax('university-physics-volume-2', 'University Physics Volume 2', 2016, ['fisica', 'engenharia'], 'Termodinâmica, eletricidade e magnetismo.'),
  stax('university-physics-volume-3', 'University Physics Volume 3', 2016, ['fisica', 'engenharia'], 'Óptica e física moderna.'),
  stax('física-universitaria-volumen-1', 'Física universitaria volumen 1', 2021, ['fisica', 'engenharia'], 'A edição em espanhol do primeiro volume.', { id: 'openstax-fisica-universitaria-1', language: 'es', licence: 'by' }),
  stax('astronomy-2e', 'Astronomy 2e', 2022, ['fisica'], 'Do sistema solar à cosmologia, com pouca matemática.'),
  arxiv('2510.18926', 'entropias', 'Revisitando Entropias: Propriedades Formais e Conexões Entre as Entropias de Boltzmann-Gibbs, Tsallis e Rényi', 'Kelvin dos Santos Alves; Rogério Teixeira Cavalcanti', 2025, ['fisica', 'matematica'], 'by-4', 'pt', 'Uma discussão acessível do que é a entropia e do que a torna única.', { venue: 'Revista Brasileira de Ensino de Física', file: { path: '/library/entropias.pdf', bytes: 510459, pages: 19 } }),
  arxiv('1602.03837', 'ondas-gravitacionais', 'Observation of Gravitational Waves from a Binary Black Hole Merger', 'LIGO Scientific Collaboration; Virgo Collaboration', 2016, ['fisica'], 'by-4', 'en', 'O artigo que anunciou a primeira detecção direta de ondas gravitacionais.', { venue: 'Physical Review Letters', file: { path: '/library/ondas-gravitacionais.pdf', bytes: 935476, pages: 16 } }),
  arxiv('1207.7214', 'boson-de-higgs-atlas', 'Observation of a new particle in the search for the Standard Model Higgs boson with the ATLAS detector at the LHC', 'The ATLAS Collaboration', 2012, ['fisica'], 'open', 'en', 'Um dos dois artigos que anunciaram o bóson de Higgs.', { venue: 'Physics Letters B' }),
  arxiv('1304.0636', 'o-boson-de-higgs', 'O bóson de Higgs', 'Jean Jûnio Mendes Pimenta; Lucas Francisco Bosso Belussi; Érica Regina Takano Natti; Paulo Laerte Natti', 2013, ['fisica'], 'open', 'pt', 'Em português: por que o bóson foi previsto e como foi encontrado.', { venue: 'Revista Brasileira de Ensino de Física' }),
  arxiv('2503.00336', 'espectroscopia-astronomica', 'Astrofísica Observacional e Ensino de Física Moderna: Uma Abordagem Conceitual da Espectroscopia Astronômica', 'Brunno Pleffken Hosti; Ângela Cristina Cararo', 2025, ['fisica'], 'by-4', 'pt', 'Como a luz das estrelas ajuda a ensinar física moderna.'),
  paper('34643866d01749609e75305423ba9de7', 'cesar-lattes-meson-pi', 'César Lattes: um dos descobridores do então Méson Pi', 'José Maria Filardo Bassalo', 'Caderno Brasileiro de Ensino de Física', 1990, ['fisica', 'historia'], 'by-nc-nd', 'A participação do físico brasileiro na descoberta do méson pi.'),
  paper('4704f70c0241452dac1aab9cffb85d0c', 'saber-fazer-de-cesar-lattes', 'O conhecimento não verbal na história das ciências: o saber-fazer de César Lattes', 'Heráclio Tavares', 'Estudos Avançados', 2023, ['fisica', 'historia'], 'by', 'O que Lattes sabia fazer com emulsões fotográficas e quase não ficou escrito.'),
  // Chemistry.
  book(14474, 'historia-quimica-de-uma-vela', 'The Chemical History of a Candle', 'Michael Faraday', 1861, ['quimica', 'fisica'], 'Seis palestras para jovens: tudo o que uma vela acesa ensina.'),
  stax('chemistry-2e', 'Chemistry 2e', 2019, ['quimica', 'engenharia'], 'Química geral, das medidas às reações nucleares.'),
  stax('organic-chemistry', 'Organic Chemistry: A Tenth Edition', 2023, ['quimica', 'biologia'], 'O livro de química orgânica de John McMurry, em edição aberta.'),
  paper('0181aef477dd4d6db8d928d6e9d3f890', 'tabela-periodica-pnld', 'Uma visão da História da Química nos livros didáticos fornecidos pelo PNLD utilizando a tabela periódica como marcador', 'Vilma Bragas de Oliveira; Fernando José Luna de Oliveira', 'Ciência & Educação', 2023, ['quimica', 'historia'], 'by', 'Como os livros da escola contam a história da tabela periódica.'),
  paper('0bf239b51eac46dcb2e6797f2c493797', 'analogias-modelos-atomicos', 'Análise de analogias para o ensino de modelos atômicos presentes nos livros didáticos do PNLD 2020', 'Yana Bárbara da Silva Teixeira; Saulo Cézar Seiffert Santos', 'Amazônia', 2023, ['quimica', 'fisica'], 'by', 'O que o “pudim de passas” e outras comparações ajudam, ou atrapalham, a entender.'),
  // Biology.
  book(1228, 'origem-das-especies', 'On the Origin of Species', 'Charles Darwin', 1859, ['biologia', 'historia'], 'O argumento da seleção natural, nas palavras de quem o formulou.'),
  book(19302, 'dinosaurs-matthew', 'Dinosaurs, with Special Reference to the American Museum Collections', 'William Diller Matthew', 1915, ['biologia', 'historia'], 'O que se sabia dos dinossauros em 1915. Parte já foi revista pela ciência.'),
  stax('biology-2e', 'Biology 2e', 2018, ['biologia'], 'Da célula aos ecossistemas: biologia geral da universidade.'),
  stax('concepts-biology', 'Concepts of Biology', 2013, ['biologia'], 'Biologia para quem não vai seguir a área.'),
  stax('anatomy-and-physiology-2e', 'Anatomy and Physiology 2e', 2022, ['biologia'], 'O corpo humano, sistema por sistema.'),
  paper('5bdece85238040c487cdf27a81f21397', 'dinossauros-do-brasil', 'Mesozoic dinosaurs from Brazil and their biogeographic implications', 'Jonathas S. Bittencourt; Max C. Langer', 'Anais da Academia Brasileira de Ciências', 2011, ['biologia', 'historia'], 'by', 'Revisão dos dinossauros encontrados no Brasil.', 'en'),
  // Computing.
  { id: 'tutorial-python', title: 'O tutorial do Python', by: 'Python Software Foundation e colaboradores', source: 'python', url: 'https://docs.python.org/pt-br/3/tutorial/index.html', format: 'documentacao', categories: ['computacao'], language: 'pt', year: null, licence: 'psf', note: 'A introdução oficial à linguagem, para ler com o PCode aberto ao lado.' },
  { id: 'biblioteca-padrao-python', title: 'A biblioteca padrão do Python', by: 'Python Software Foundation e colaboradores', source: 'python', url: 'https://docs.python.org/pt-br/3/library/index.html', format: 'documentacao', categories: ['computacao'], language: 'pt', year: null, licence: 'psf', note: 'O que já vem com a linguagem, módulo por módulo.' },
  { id: 'manual-lua-54', title: 'Lua 5.4 Reference Manual', by: 'Roberto Ierusalimschy; Luiz Henrique de Figueiredo; Waldemar Celes', source: 'lua', url: 'https://www.lua.org/manual/5.4/', format: 'documentacao', categories: ['computacao'], language: 'en', year: 2020, licence: 'lua', note: 'A definição oficial da linguagem criada na PUC-Rio.' },
  { id: 'manual-lua-52-pt', title: 'Manual de Referência de Lua 5.2', by: 'Roberto Ierusalimschy; Luiz Henrique de Figueiredo; Waldemar Celes', source: 'lua', url: 'https://www.lua.org/manual/5.2/pt/', format: 'documentacao', categories: ['computacao'], language: 'pt', year: 2014, licence: 'lua', note: 'O manual mais recente em português. A versão atual da linguagem é outra.' },
  { id: 'programming-in-lua', title: 'Programming in Lua (first edition)', by: 'Roberto Ierusalimschy', source: 'lua', url: 'https://www.lua.org/pil/contents.html', format: 'livro', categories: ['computacao'], language: 'en', year: 2003, licence: 'open', note: 'O livro do autor principal da linguagem. Escrito para Lua 5.0.' },
  { id: 'historia-de-lua', title: 'The evolution of an extension language: a history of Lua', by: 'Roberto Ierusalimschy; Luiz Henrique de Figueiredo; Waldemar Celes', source: 'lua', url: 'https://www.lua.org/history.html', format: 'artigo', categories: ['computacao', 'historia'], language: 'en', year: 2001, licence: 'open', note: 'Como uma linguagem brasileira nasceu de um projeto com a Petrobras.' },
  { id: 'guia-javascript-mdn', title: 'Guia JavaScript', by: 'Colaboradores do MDN', source: 'mdn', url: 'https://developer.mozilla.org/pt-BR/docs/Web/JavaScript/Guide', format: 'documentacao', categories: ['computacao'], language: 'pt', year: null, licence: 'by-sa', note: 'A linguagem da web explicada por capítulos.' },
  { id: 'aprendendo-web-mdn', title: 'Aprendendo desenvolvimento web', by: 'Colaboradores do MDN', source: 'mdn', url: 'https://developer.mozilla.org/pt-BR/docs/Learn_web_development', format: 'documentacao', categories: ['computacao'], language: 'pt', year: null, licence: 'by-sa', note: 'HTML, CSS e JavaScript do começo. Parte das páginas ainda está em inglês.' },
  { id: 'sql-do-sqlite', title: 'SQL As Understood By SQLite', by: 'SQLite', source: 'sqlite', url: 'https://www.sqlite.org/lang.html', format: 'documentacao', categories: ['computacao'], language: 'en', year: null, licence: 'pd-sqlite', note: 'O SQL que o PCode executa, comando por comando.' },
  stax('introduction-computer-science', 'Introduction to Computer Science', 2024, ['computacao'], 'Algoritmos, sistemas, bancos de dados e engenharia de software em um só livro.'),
  stax('introduction-python-programming', 'Introduction to Python Programming', 2024, ['computacao'], 'Um primeiro curso de programação, com exercícios curtos.'),
  stax('principles-data-science', 'Principles of Data Science', 2025, ['computacao', 'matematica'], 'Da coleta de dados aos modelos, com exemplos em Python.'),
  book(57532, 'babbage-vida-de-um-filosofo', 'Passages from the Life of a Philosopher', 'Charles Babbage', 1864, ['computacao', 'historia', 'engenharia'], 'O inventor das máquinas de calcular conta como as projetou.'),
  arxiv('2109.07910', 'deutsch-jozsa', 'Algoritmos quânticos com IBMQ Experience: Algoritmo de Deutsch-Jozsa', 'Antonio N. Oliveira; Estêvão V. B. de Oliveira; Alan C. Santos; Celso J. Villas-Bôas', 2021, ['computacao', 'fisica'], 'by-4', 'pt', 'Uma introdução à computação quântica com um experimento feito pela internet.', { venue: 'Revista Brasileira de Ensino de Física', file: { path: '/library/deutsch-jozsa.pdf', bytes: 477185, pages: 15 } }),
  arxiv('1706.03762', 'attention-is-all-you-need', 'Attention Is All You Need', 'Ashish Vaswani; Noam Shazeer; Niki Parmar; Jakob Uszkoreit; Llion Jones; Aidan N. Gomez; Lukasz Kaiser; Illia Polosukhin', 2017, ['computacao'], 'open', 'en', 'O artigo que propôs o Transformer, base dos modelos de linguagem atuais.'),
  arxiv('1910.06820', 'aprendizagem-de-maquina-supervisionada', 'Elementos da teoria de aprendizagem de máquina supervisionada', 'Vladimir G. Pestov', 2019, ['computacao', 'matematica'], 'open', 'pt', 'Notas de um curso do Colóquio Brasileiro de Matemática, no IMPA. Para o fim da graduação.', { format: 'universitario', paths: ['ensino-superior'] }),
  paper('0b45268813194d96b500333b87ef54c8', 'pensamento-computacional-curriculo', 'O pensamento computacional na educação para um currículo integrado à cultura e ao mundo digital', 'Kayenne Dias Vieira; Alessandra Arce Hai', 'Acta Scientiarum. Education', 2022, ['computacao', 'sociais'], 'by', 'O lugar da computação na escola.'),
  // Engineering.
  book(42344, 'my-airships', 'My Airships: The Story of My Life', 'Alberto Santos-Dumont', 1904, ['engenharia', 'historia'], 'Santos-Dumont conta seus balões e dirigíveis, com fotografias da época.'),
  paper('645c2e5024bf4e70ae6715c75f8f4b46', 'linguagem-julia', 'Linguagem de programação JULIA: uma alternativa open source e de alto desempenho ao MATLAB', 'João Marcello Pereira; Mario Benjamim Baptista de Siqueira', 'Revista Principia', 2017, ['engenharia', 'computacao'], 'by-nc-sa', 'Comparação de duas linguagens usadas em cálculo científico.'),
  paper('010137e72cc94ac28b184f34d3d96fd1', 'pioneiros-da-engenharia-civil', 'Por uma história dos pioneiros da engenharia civil no Brasil', 'Beatriz Piccolotto Siqueira Bueno', 'Pós', 2012, ['engenharia', 'historia'], 'by', 'Quem foram os primeiros engenheiros civis do país.'),
  // History.
  { id: 'lei-aurea', title: 'Lei nº 3.353, de 13 de maio de 1888 (Lei Áurea)', by: 'Império do Brasil', source: 'planalto', url: 'https://www.planalto.gov.br/ccivil_03/leis/lim/lim3353.htm', format: 'historico', categories: ['historia', 'sociais'], language: 'pt', year: 1888, licence: 'law', note: 'A lei que extinguiu a escravidão no Brasil, em dois artigos.' },
  { id: 'constituicao-1824', title: 'Constituição Política do Império do Brasil', by: 'Império do Brasil', source: 'planalto', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao24.htm', format: 'historico', categories: ['historia', 'sociais'], language: 'pt', year: 1824, licence: 'law', note: 'A primeira constituição, outorgada por D. Pedro I, com o Poder Moderador.' },
  { id: 'constituicao-1891', title: 'Constituição da República dos Estados Unidos do Brasil', by: 'Congresso Constituinte', source: 'planalto', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao91.htm', format: 'historico', categories: ['historia', 'sociais'], language: 'pt', year: 1891, licence: 'law', note: 'A primeira constituição republicana.' },
  { id: 'constituicao-1988', title: 'Constituição da República Federativa do Brasil', by: 'Assembleia Nacional Constituinte', source: 'planalto', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm', format: 'historico', categories: ['sociais', 'historia'], language: 'pt', year: 1988, licence: 'law', note: 'A constituição em vigor, com as emendas até hoje.' },
  book(22044, 'indice-chronologico', 'Indice chronologico dos factos mais notaveis da Historia do Brasil', 'Agostinho Marques Perdigão Malheiro', 1850, ['historia'], 'Datas da história do Brasil como eram contadas no Império.', 'pt', 'historico'),
  stax('world-history-volume-1', 'World History, Volume 1: to 1500', 2023, ['historia'], 'Das primeiras sociedades ao ano de 1500.'),
  stax('world-history-volume-2', 'World History, Volume 2: from 1400', 2022, ['historia'], 'De 1400 ao presente.'),
  paper('0cc61feab3bf443fa5149517ad28bff5', 'independencia-ou-morte', 'Entre reproduções e exposições: a circulação de Independência ou morte!, de Pedro Américo', 'Michelli Scapol Monteiro', 'Revista do Instituto de Estudos Brasileiros', 2025, ['historia'], 'by', 'Como um quadro virou a imagem que se tem da Independência.'),
  paper('3e84f1eba8fc4e4e95f10aba54a726e8', 'revolta-da-vacina', 'Variolação, Vacinação e Revolta da Vacina: Uma Leitura Historiográfica e Decolonial Para a Educação em Biologia', 'Sandra Lúcia Escovedo Selles; Suzani Cassiani', 'Revista Brasileira de Pesquisa em Educação em Ciências', 2026, ['historia', 'biologia'], 'by', 'A varíola, a vacina e a revolta de 1904 no Rio de Janeiro.'),
  // Philosophy.
  book(1497, 'a-republica', 'The Republic', 'Platão; tradução de Benjamin Jowett', 1871, ['filosofia', 'sociais'], 'O que é a justiça? O diálogo que passa pela alegoria da caverna.'),
  book(59, 'discurso-do-metodo', 'Discourse on the Method', 'René Descartes; tradução de John Veitch', 1637, ['filosofia', 'matematica'], 'Duvidar de tudo para achar por onde começar a pensar.'),
  stax('introduction-philosophy', 'Introduction to Philosophy', 2022, ['filosofia'], 'As grandes perguntas da filosofia e várias tradições que as fizeram.'),
  // Social sciences.
  stax('introduction-sociology-3e', 'Introduction to Sociology 3e', 2021, ['sociais'], 'Cultura, desigualdade, instituições e mudança social.'),
  stax('introduction-anthropology', 'Introduction to Anthropology', 2022, ['sociais'], 'O estudo das sociedades humanas, no passado e hoje.'),
  stax('introduction-political-science', 'Introduction to Political Science', 2022, ['sociais'], 'Estados, regimes, partidos e relações internacionais.'),
  stax('psychology-2e', 'Psychology 2e', 2020, ['sociais', 'biologia'], 'Percepção, memória, aprendizagem e comportamento.'),
  // Languages and writing.
  stax('writing-guide', 'Writing Guide with Handbook', 2021, ['idiomas'], 'Escrever em inglês: gêneros, pesquisa e revisão.'),
  paper('0c831f1dd7a6489991484de02a0c0ac5', 'redacao-modelo-enem', 'O acontecimento linguístico da redação modelo ENEM: impactos na produção textual do Ensino Médio brasileiro', 'Carolina Jardim Galvão', 'Cadernos de Linguística', 2024, ['idiomas', 'sociais'], 'by', 'O que o modelo de redação do ENEM faz com a escrita na escola.'),
  // Economics.
  book(3300, 'riqueza-das-nacoes', 'An Inquiry into the Nature and Causes of the Wealth of Nations', 'Adam Smith', 1776, ['economia', 'historia', 'filosofia'], 'A divisão do trabalho, os preços e o mercado, no livro que fundou a economia moderna.'),
  stax('principles-economics-3e', 'Principles of Economics 3e', 2022, ['economia'], 'Micro e macroeconomia em um só volume.'),
  paper('0f8553e1df56495f971a2b2436f7528d', 'vargas-missao-aranha', 'O projeto de desenvolvimento de Vargas, a missão Osvaldo Aranha e os rumos da economia brasileira', 'Francisco Luiz Corsi', 'História Econômica & História de Empresas', 2012, ['economia', 'historia'], 'by', 'As escolhas econômicas do Brasil às vésperas da Segunda Guerra.'),
];

/** The materials the site already published, in the terms of the collection. They keep the key under which they were already marked. */
const CATEGORY_OF: Readonly<Partial<Record<SubjectId, readonly CategoryId[]>>> = { matematica: ['matematica'], portugues: ['literatura', 'idiomas'], redacao: ['idiomas'], historia: ['historia'], geografia: ['sociais'], fisica: ['fisica'], espanhol: ['idiomas'] };
const SOURCE_OF: Readonly<Record<string, SourceId>> = { INEP: 'inep', 'Revista do Vestibular UERJ': 'uerj', Fuvest: 'fuvest', ITA: 'ita' };
/** A booklet an institution wrote for its candidates is an apostila, by an editorial decision and not by inference. */
const BOOKLETS: readonly string[] = ['inep-writing-2026'];
const NOTE_OF: Readonly<Record<string, string>> = {
  'inep-writing-2026': 'A cartilha oficial: como a redação é corrigida, competência por competência.',
  'inep-enem-provas-gabaritos': 'Todas as provas do ENEM com gabarito, publicadas por quem aplica o exame.',
  'fuvest-acervo-2026': 'Primeira e segunda fase do Vestibular USP 2026, com gabaritos.',
  'ita-provas-anteriores': 'Provas e gabaritos do vestibular do ITA, por fase e disciplina.',
};
export function fromCatalogue(r: PublishedLearningResource): Work {
  const source = SOURCE_OF[r.provider];
  const categories = r.subject ? CATEGORY_OF[r.subject] : r.id === 'ita-provas-anteriores' ? (['matematica', 'fisica', 'quimica', 'idiomas'] as const) : CATEGORIES.filter((c) => !['computacao', 'engenharia', 'economia'].includes(c));
  if (!source || !categories) throw new Error(`library: ${r.id} has no source or category in the collection`);
  return { id: r.id, title: r.title, by: r.provider, source, url: r.url, format: BOOKLETS.includes(r.id) ? 'apostila' : r.format === 'past-exam' ? 'prova' : 'exercicio', categories, language: r.language, year: null, exams: r.exams ?? [], paths: r.paths, licence: 'open', note: NOTE_OF[r.id] ?? 'Questões de provas anteriores da UERJ, com comentários da própria revista.', checked: r.verified.on, key: `course:${r.id}` };
}
const isMaterial = (r: PublishedLearningResource): boolean => (['practice', 'simulator', 'past-exam', 'reference'] as string[]).includes(r.format);
export const WORKS: readonly Work[] = [...ROWS.map((r) => ({ ...r, checked: ON, key: `work:${r.id}` })), ...publishedResources.filter(isMaterial).map(fromCatalogue)];
export const workOf = (id: string): Work | undefined => WORKS.find((w) => w.id === id);
/** Each work is on one shelf: what is to practise together, the rest under its first discipline. */
export const shelfOf = (w: Work): CategoryId | 'provas' => (['prova', 'exercicio', 'apostila'].includes(w.format) ? 'provas' : w.categories[0]!);
/** Where a page of this site shows it. */
export const workPath = (id: string): string => `/biblioteca/?obra=${id}`;

{
  // A wrong entry stops the build instead of reaching a page.
  const seen = new Set<string>();
  for (const w of WORKS) {
    const bad = (why: string): never => { throw new Error(`library: ${w.id} ${why}`); };
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(w.id) || seen.has(w.id)) bad('has a wrong or repeated id');
    seen.add(w.id);
    if (!w.url.startsWith('https://') || !w.title || !w.by || !w.note || !w.categories.length) bad('is not complete');
    if (w.file && !(['by-4', 'by'] as LicenceId[]).includes(w.licence)) bad('has a copy here that its licence does not allow');
  }
}
