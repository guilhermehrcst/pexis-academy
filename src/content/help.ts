// Ajuda, by what someone is trying to do. What is said here is what the product does today, limits included: a number comes from the
// code that keeps it, and a place is a link to it.
import { LANGUAGES } from '../lib/code/languages.ts';
import { MOST } from '../lib/code/history.ts';
import { intl } from '../i18n/core.ts';
import { queryOf } from '../lib/learn/state.ts';
import { routes } from '../lib/routes.ts';

export interface Answer { q: string; a: readonly string[]; to?: readonly (readonly [label: string, href: string])[] }
export interface Topic { id: string; title: string; items: readonly Answer[] }

const runs = intl.list(LANGUAGES.filter((l) => l.runs).map((l) => l.name));
const writes = intl.list(LANGUAGES.filter((l) => !l.runs).map((l) => l.name));

export const HELP: readonly Topic[] = [
  { id: 'cursos', title: 'Cursos e videoaulas', items: [
    { q: 'Como encontro um curso?', a: ['Em Cursos, use a busca e combine nível, disciplina, instituição e idioma. O endereço da página guarda os filtros: copie-o para voltar à mesma lista.'], to: [['Abrir Cursos', routes.courses]] },
    { q: 'Qual a diferença entre Salvos, Favoritos e Estudar mais tarde?', a: ['Salvos reúne o que você quer manter. Favoritos marca os que você prefere. Estudar mais tarde é a fila do que ainda vai ver. O mesmo curso pode estar nas três, e tudo aparece junto em Meus materiais, no Notes+.'], to: [['Abrir Meus materiais', routes.notesLibrary]] },
    { q: 'Como anoto durante uma videoaula?', a: ['Abra a videoaula e escreva no caderno ao lado. Um marcador guarda o tempo em que você está, e tocar nele volta a esse ponto. O vídeo toca no player do YouTube, que pode exibir anúncios.'], to: [['Ver videoaulas', `${routes.courses}${queryOf({ place: 'videoaulas' })}`]] },
    { q: 'O vídeo não abre. O que faço?', a: ['Confira a conexão e se a rede ou uma extensão bloqueia o YouTube. Alguns vídeos só podem ser vistos no próprio YouTube: a página mostra o endereço original.'] },
  ] },
  { id: 'notes', title: 'Notes+', items: [
    { q: 'O que há no Notes+?', a: ['É o seu espaço de estudo: aulas de Matemática feitas aqui, desafios, flashcards, simulado, revisão, anotações, planejamento da semana e sessões de foco.'], to: [['Abrir o Notes+', routes.notes]] },
    { q: 'O que é Aulas e o que é Cursos?', a: ['Aulas são as que a Paulex Edu escreveu, dentro do Notes+. Cursos é o catálogo de cursos e videoaulas de outras instituições, que acontecem no site delas.'], to: [['Abrir Aulas', routes.notesCourses]] },
    { q: 'As aulas foram revisadas por um professor?', a: ['Ainda não. Cada aula, desafio e simulado diz em que estado está: foram escritos com apoio de IA, e testes automáticos conferem as respostas. Use-os junto com outras fontes.'] },
    { q: 'Como funciona a revisão?', a: ['Uma questão ou um flashcard volta em um dia se você errou, e em intervalos maiores a cada dia em que acerta. As regras são fixas e estão na página.'], to: [['Abrir a Revisão', routes.review]] },
  ] },
  { id: 'anotacoes', title: 'Anotações e planejamento', items: [
    { q: 'O que posso pôr em uma página?', a: ['Texto, títulos, listas, tabelas, fórmulas, código, imagens, desenhos à mão e PDFs para marcar. Digite / em uma linha vazia para escolher.'], to: [['Abrir Anotações', routes.pages]] },
    { q: 'Como monto a semana?', a: ['Em Planejamento, diga seu objetivo e o tempo que tem. O plano distribui aulas, desafios e revisão, e você muda, remove ou acrescenta o que quiser.'], to: [['Abrir Planejamento', routes.plan]] },
  ] },
  { id: 'copias', title: 'Cópias e troca de aparelho', items: [
    { q: 'Como levo tudo para outro aparelho?', a: ['Em Seus dados, baixe uma cópia de tudo e, no outro aparelho, use “Escolher uma cópia”. Nenhuma página que já estava lá é substituída: a que for diferente entra ao lado. Os projetos do PCode saem em um ZIP separado.'], to: [['Abrir Seus dados', routes.data]] },
    { q: 'Como exporto só uma página?', a: ['No menu da página, em Exportar: Markdown, texto, página da web, impressão ou PDF, e a cópia que o Notes+ lê de volta.'] },
  ] },
  { id: 'armazenamento', title: 'Onde tudo fica guardado', items: [
    { q: 'Onde ficam minhas anotações e meu progresso?', a: ['No armazenamento deste navegador, neste aparelho. Não há conta nem sincronização. Outro navegador, outro aparelho ou uma janela anônima não mostram o que está aqui.'] },
    { q: 'Posso perder o que escrevi?', a: ['Sim, se os dados do navegador forem apagados, e alguns navegadores os apagam após muito tempo sem visitas. Baixe uma cópia de vez em quando. No iPad e no iPhone, o Notes+ da tela de início guarda as páginas separadas das do Safari.'], to: [['Baixar uma cópia', routes.data]] },
  ] },
  { id: 'biblioteca', title: 'Obras da Biblioteca', items: [
    { q: 'Posso ler as obras aqui?', a: ['Três delas abrem aqui, para ler e anotar. As demais abrem na fonte. Cada obra diz de quem é, quando foi conferida e em que termos pode ser lida.'], to: [['Abrir a Biblioteca', routes.library]] },
    { q: 'Onde ficam as que salvei?', a: ['Na Biblioteca, em Salvos e Favoritos, e também em Meus materiais, no Notes+. É o mesmo registro, visto de dois lugares.'] },
  ] },
  { id: 'museu', title: 'Exposições do Museu', items: [
    { q: 'O que há no Museu?', a: ['Seis exposições sobre ciência, tecnologia e história, com modelos para mexer, objetos com autoria e licença, e um volume para ler página por página. Em cada sala, as fontes dizem onde conferir.'], to: [['Abrir o Museu', routes.museum]] },
  ] },
  { id: 'pcode', title: 'Programar no PCode', items: [
    { q: 'Quais linguagens posso executar?', a: [`${runs}. Em ${writes} dá para escrever e estudar, sem executar.`, 'Não é possível instalar pacotes: há a biblioteca padrão de cada linguagem.'], to: [['Abrir o PCode', routes.code]] },
    { q: 'Meu programa pede um dado e para com EOFError. Por quê?', a: ['O programa não espera você digitar: ele lê o que está na aba Entrada. Escreva ali, antes de executar, uma linha para cada input().'] },
    { q: 'Como saio de um programa que não termina?', a: ['Use Parar. Se você não fizer isso, a execução é interrompida no tempo máximo, que se muda em Configurações.'] },
    { q: 'O TypeScript avisa de um erro e o programa roda mesmo assim?', a: ['Sim. Os tipos são conferidos antes, e o navegador executa o JavaScript que resulta. A aba Problemas mostra o arquivo, a linha e a coluna: corrija antes de confiar na saída.'] },
    { q: 'Como guardo ou envio um projeto?', a: [`Baixe o projeto em ZIP e use “Importar projeto” para trazê-lo de volta. O histórico guarda até ${MOST.versions} versões de cada projeto neste navegador e não entra no ZIP.`] },
  ] },
  { id: 'offline', title: 'Sem internet', items: [
    { q: 'O que funciona sem conexão?', a: ['O Notes+ e o PCode abrem sem conexão depois da primeira visita. No PCode, cada linguagem precisa ter sido executada uma vez com internet. Videoaulas, Cursos, Biblioteca e Museu precisam de conexão.'] },
  ] },
  { id: 'privacidade', title: 'Quem recebe o quê', items: [
    { q: 'O que a Paulex Edu sabe sobre mim?', a: ['Nada que você faça ou escreva é enviado a nós: não há conta, anúncio nem rastreador. O GitHub, que hospeda as páginas, e o YouTube, de onde vêm capas e vídeos, recebem dados do seu navegador.'], to: [['Ler o que vem de fora', `${routes.about}#privacidade`]] },
    { q: 'Como apago tudo?', a: ['Em Seus dados, no fim da página. Não há como desfazer: baixe uma cópia antes, se quiser guardar.'], to: [['Abrir Seus dados', routes.data]] },
  ] },
];
