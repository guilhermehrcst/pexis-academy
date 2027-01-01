// The volumes of the museum: an exhibition that is read, page by page. A volume is a list of pages, and a page is one of five kinds, each with
// its own composition (src/components/museum/volume/). Another volume is another entry here and in VOLUMES (state.ts), not another page of the site.
//   Every part says where it was read (SOURCES, exhibitions.ts). A date of the timeline is one a room already has, or the year of an object.
//   Who is only planned is said to be planned. A portrait is ours, engraved from a picture of the collection (scripts/portrait-lines.py).
import type { AreaId } from '../taxonomy.ts';
import type { SourceId } from './exhibitions.ts';
import type { ExhibitionId, VolumeId } from './state.ts';

/** From which object of the collection a portrait was engraved. */
export interface Portrait { src: string; of: string; alt: string }
interface Common { /** The name of the page in the index, and its title. */ title: string; /** One line under it in the index. */ about: string }
export interface CoverPage extends Common { kind: 'cover'; lead: string; portrait: Portrait }
export interface IndexPage extends Common { kind: 'index'; lead: string; ahead: readonly Ahead[] }
export interface ProfilePage extends Common {
  kind: 'profile'; hue: AreaId; lead: string; portrait: Portrait;
  facts: readonly { name: string; value: string }[];
  sections: readonly { title: string; text: readonly string[]; from: readonly SourceId[] }[];
  quote: { text: string; original: string; where: string; from: SourceId };
  room: ExhibitionId;
}
export interface PlatePage extends Common {
  kind: 'plate'; hue: AreaId; lead: string; model: 'wind'; limits: string;
  sections: readonly { title: string; text: readonly string[]; from: readonly SourceId[] }[];
}
export interface TimelinePage extends Common { kind: 'timeline'; lead: string; from: number; to: number; note: string; people: readonly Person[] }
export interface Person { year: number; name: string; text: string; hue: AreaId; room: ExhibitionId; from: SourceId }
/** Who the volume will speak of, and the room where there is already something to read. */
export interface Ahead { names: readonly string[]; /** How they are called together, when it is not by their names. */ as?: string; room: ExhibitionId }
export type Page = CoverPage | IndexPage | ProfilePage | PlatePage | TimelinePage;
export interface Volume { id: VolumeId; number: number; title: string; /** The colour of the cover, as a book has one. */ hue: AreaId; pages: readonly Page[] }

export const LIBRARY: readonly Volume[] = [
  {
    id: 'mentes', number: 1, title: 'Mentes que transformaram o mundo', hue: 'humanas',
    pages: [
      {
        kind: 'cover', title: 'Mentes que transformaram o mundo', about: 'Capa',
        lead: 'Quem mediu, calculou, construiu e deixou escrito como fez.',
        portrait: { src: '/museum/volume-1-capa.svg', of: 'santos-dumont', alt: 'Retrato de Alberto Santos-Dumont, de chapéu e colarinho alto, feito de linhas horizontais que atravessam a página.' },
      },
      {
        kind: 'index', title: 'Índice', about: 'O que há neste volume',
        lead: 'Um volume que cresce. Cada perfil entra quando suas fontes foram lidas e conferidas.',
        ahead: [
          { names: ['Charles Babbage', 'Ada Lovelace'], room: 'historia-computacao' },
          { names: ['Katherine Johnson'], room: 'historia-computacao' },
          { names: ['Ernest Rutherford'], room: 'atomo' },
          { names: ['César Lattes'], room: 'atomo' },
          { names: ['Roberto Ierusalimschy', 'Luiz Henrique de Figueiredo', 'Waldemar Celes'], as: 'Os criadores de Lua', room: 'linguagens' },
        ],
      },
      {
        kind: 'profile', title: 'Alberto Santos-Dumont', about: 'Perfil', hue: 'humanas', room: 'aviacao-brasileira',
        lead: 'Queria escolher o caminho no ar. Anotou cada tentativa, inclusive as que deram errado.',
        portrait: { src: '/museum/volume-1-santos-dumont.svg', of: 'santos-dumont', alt: 'Alberto Santos-Dumont de terno, gravata e chapéu de aba curva, em gravura de linhas horizontais.' },
        facts: [
          { name: 'Nascimento', value: '20 de julho de 1873, em Cabangu, Minas Gerais' },
          { name: 'Primeiro balão', value: '“Brasil”, de 113 m³' },
          { name: 'Prêmio Deutsch', value: '19 de outubro de 1901' },
          { name: 'Livro', value: 'My Airships, 1904' },
        ],
        sections: [
          { title: 'As máquinas do café', from: ['fab', 'airships'], text: [
            'Nasceu em Minas Gerais e cresceu em uma fazenda de café em São Paulo. Conta que aos sete anos já o deixavam conduzir as locomóveis, tratores a vapor de rodas largas, e que aos doze tinha lugar na cabine das locomotivas.',
            'Lia Júlio Verne e soltava balõezinhos de papel. O primeiro balão de verdade ele viu em 1888, em São Paulo, com cerca de quinze anos.',
          ] },
          { title: 'Seis ofícios de uma vez', from: ['airships'], text: [
            'Em Paris, foi ao mesmo tempo, nas palavras dele, inventor, patrocinador, fabricante, amador, mecânico e capitão dos próprios dirigíveis. Com o nº 6, deu a volta na torre Eiffel e voltou ao ponto de partida dentro de meia hora.',
            'Não quis ficar com os 125 mil francos do prêmio: 75 mil foram para os pobres de Paris, e o resto para quem trabalhava com ele.',
          ] },
          { title: 'O que ele deixou por escrito', from: ['airships', 'pioneer'], text: [
            'No livro de 1904 estão volumes, pesos, horários, custos e acidentes. É por isso que a próxima página consegue refazer a conta do voo mais famoso dele, mais de um século depois.',
            'O 14-bis, de 1906, veio depois do livro. Essa parte da história está na sala Aviação brasileira.',
          ] },
        ],
        quote: { text: 'Nós, os homens dos dirigíveis, somos capitães de barco a vapor, e não de barco a vela.', original: 'We air-shipmen are steamboat captains and not sailing yachtsmen.', where: 'My Airships, capítulo VIII. Tradução nossa.', from: 'airships' },
      },
      {
        kind: 'plate', title: 'Contra o vento', about: 'Página científica', hue: 'natureza', model: 'wind',
        lead: 'O vento que ajuda na ida atrapalha na volta. Parece que uma coisa paga a outra. Não paga.',
        limits: 'O vento do modelo sopra sempre na direção do percurso, com a mesma força, e a curva em volta da torre não conta. Com o ar parado, o modelo pede 22 km/h; Santos-Dumont, contando a curva, calculava 25. No voo verdadeiro o vento também vinha de lado e o motor quase parou na volta.',
        sections: [
          { title: 'Um barco no rio', from: ['airships'], text: [
            'Santos-Dumont explicava assim: um barco que anda a 20 na água parada faz 30 rio abaixo e só 10 rio acima. O motor é o mesmo. Muda o chão que passa.',
            'Como a parte difícil é mais lenta, ela também demora mais. Passa-se mais tempo sendo atrapalhado do que ajudado, e a soma é sempre maior do que com o ar parado.',
          ] },
          { title: '19 de outubro de 1901', from: ['airships'], text: [
            'A partida foi às 14h42. A torre foi contornada às 14h51. A chegada, às 15h11 e 30 segundos. Nove minutos para ir, vinte e meio para voltar.',
            'O serviço de meteorologia tinha avisado: vento de 6 metros por segundo na altura da torre. São quase 22 km/h. Ponha esse vento no modelo e veja a que velocidade seria preciso voar.',
          ] },
        ],
      },
      {
        kind: 'timeline', title: 'Quatro séculos em uma linha', about: 'Linha do tempo', from: 1600, to: 2000,
        lead: 'À esquerda, o tempo em escala: cada década tem o mesmo tamanho. À direita, quem estava lá.',
        note: 'O vazio entre 1614 e 1833 é desta lista, não da história. Entram aqui apenas datas já conferidas nas salas do museu.',
        people: [
          { year: 1614, name: 'John Napier', text: 'Publica os logaritmos, que trocam multiplicações por somas.', hue: 'matematica', room: 'historia-computacao', from: 'computing' },
          { year: 1833, name: 'Charles Babbage', text: 'Vê funcionar uma parte da sua máquina de calcular.', hue: 'tecnologia', room: 'historia-computacao', from: 'babbage' },
          { year: 1846, name: 'Johann Galle', text: 'Observa Netuno perto de onde os cálculos diziam.', hue: 'natureza', room: 'sistema-solar', from: 'neptune' },
          { year: 1890, name: 'Herman Hollerith', text: 'Seus cartões perfurados tabulam o censo dos Estados Unidos.', hue: 'tecnologia', room: 'historia-computacao', from: 'computing' },
          { year: 1901, name: 'Alberto Santos-Dumont', text: 'Dá a volta na torre Eiffel e retorna em meia hora.', hue: 'humanas', room: 'aviacao-brasileira', from: 'airships' },
          { year: 1903, name: 'Hantaro Nagaoka', text: 'Imagina um átomo como Saturno, com elétrons em anel.', hue: 'natureza', room: 'atomo', from: 'atom22' },
          { year: 1909, name: 'Robert Millikan', text: 'Mede a carga do elétron com gotas de óleo.', hue: 'natureza', room: 'atomo', from: 'atom22' },
          { year: 1913, name: 'Niels Bohr', text: 'Propõe níveis de energia para o elétron do hidrogênio.', hue: 'natureza', room: 'atomo', from: 'atom62' },
          { year: 1932, name: 'James Chadwick', text: 'Encontra o nêutron.', hue: 'natureza', room: 'atomo', from: 'atom22' },
          { year: 1947, name: 'César Lattes', text: 'Está entre os descobridores do méson pi.', hue: 'natureza', room: 'atomo', from: 'lattes' },
          { year: 1962, name: 'Katherine Johnson', text: 'Calcula trajetórias de voos espaciais na NASA.', hue: 'matematica', room: 'historia-computacao', from: 'johnson' },
          { year: 1972, name: 'Dennis Ritchie', text: 'Cria a linguagem C.', hue: 'tecnologia', room: 'linguagens', from: 'langC' },
          { year: 1993, name: 'Ierusalimschy, Figueiredo e Celes', text: 'Criam Lua na PUC-Rio.', hue: 'tecnologia', room: 'linguagens', from: 'lua' },
        ],
      },
    ],
  },
];
/** Everything a page was read from, once each, in the order it appears. */
export const readFor = (p: Page): SourceId[] => [...new Set<SourceId>(
  p.kind === 'profile' ? [...p.sections.flatMap((s) => s.from), p.quote.from] : p.kind === 'plate' ? p.sections.flatMap((s) => s.from) : p.kind === 'timeline' ? p.people.map((x) => x.from) : [])];

/** Everyone the museum speaks of by name, once, and where: a profile when it is written, or else the room where they are. For the search. */
export const PEOPLE: readonly { name: string; about: string; at: { volume: VolumeId; page: number } | { room: ExhibitionId } }[] = LIBRARY.flatMap((v) => {
  const written = v.pages.flatMap((p, i) => (p.kind === 'profile' ? [{ name: p.title, about: p.lead, at: { volume: v.id, page: i + 1 } }] : []));
  const ahead = v.pages.flatMap((p) => (p.kind === 'index' ? p.ahead.flatMap((a) => a.names.map((name) => ({ name, about: '', at: { room: a.room } }))) : []));
  // A line of the time may be of more than one person: then each comes by name from the index.
  const dated = v.pages.flatMap((p) => (p.kind === 'timeline' ? p.people.filter((x) => !/ e /.test(x.name)).map((x) => ({ name: x.name, about: x.text, at: { room: x.room } })) : []));
  return [...new Map([...ahead, ...dated, ...written].map((x) => [x.name, x])).values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
});
