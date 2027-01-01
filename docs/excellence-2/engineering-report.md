# Paulex Edu — Product Excellence II — Engineering Report

Escrito por quem fez as correções. Não é uma auditoria: quem confere é outra sessão, com [as instruções para ela](product-quality.md). O PDF “Paulex Edu — Independent Product Audit” foi recebido e lido inteiro (12 páginas); os dezesseis achados foram reproduzidos a partir dele.

## Estado

| | |
| --- | --- |
| Versão auditada | `3f7eb36` |
| SHA inicial desta missão | `7683ca7` (o que estava no Pages) |
| Estado final | Feito e testado localmente, sem push. Publicado depois, com a autorização expressa do dono |
| Arquivos alterados | `git diff --stat 7683ca7..HEAD` (125 arquivos, +2241, −858, com este relatório) |
| GitHub Actions | Não alteradas. A publicação autorizada usou a que já existia |
| Custo adicional | **R$ 0,00.** Nenhum serviço, plano, API paga ou infraestrutura |
| Paulex Commerce, ERP, bancos comerciais, backups | **Não acessados** |
| YouTube Data API | Não chamada |

## Em uma página

- Os dezesseis achados estão tratados: treze por inteiro, mais o PE-07, cuja fonte o dono escolheu. PE-03 e PE-13 têm o limite que segue.
- O **PE-03 mostra a falta de revisão; não a resolve.** Nenhum docente leu o conteúdo, e nada no site diz o contrário.
- O **PE-13 caiu de 10 alertas para 5**, sem nenhum crítico. Os cinco que restam são de ferramentas de compilação e não têm caminho até o que se publica.
- A última rodada de testes achou **cinco defeitos que não estavam na auditoria**; quatro já existiam na versão publicada. Estão corrigidos e descritos abaixo.
- **Um limite de desempenho não é cumprido:** a área de trabalho do PCode em celular simulado, 3,82 s contra 2,5 s.

## Matriz PE-01 a PE-16

| ID | Problema | Status | Evidência |
| --- | --- | --- | --- |
| PE-01 | Página em branco por cerca de 3 s com parâmetro no endereço | Corrigido | Cenário `opening`, três motores: dez endereços com conteúdo em menos de 1 s. [Antes e depois](capturas/pe-01-player.webp) |
| PE-02 | Erro de SQL leva a uma aba vazia | Corrigido | `tests/code/ending.test.ts`, cenários `code`. [Antes e depois](capturas/pe-02-sql.webp) |
| PE-03 | Aviso de revisão docente só na página do curso | Corrigido o aviso. **A revisão não existe** | `tests/editorial-status.test.ts`; a compilação para se algo se disser revisado sem nome, função e data |
| PE-04 | `input()` sem entrada mostra erro cru | Corrigido | Cenário “a program that reads more than there is”. [Antes e depois](capturas/pe-04-entrada.webp) |
| PE-05 | Erro de tipo do TypeScript passa despercebido | Corrigido | Cenário “a type that is wrong”. [Antes e depois](capturas/pe-05-tipos.webp) |
| PE-06 | Texto de privacidade incompleto | Corrigido | `verify-dist` exige o mesmo texto em Sobre e Seus dados |
| PE-07 | Home diferente do restante | Corrigido: tema no cabeçalho de toda página, uma só Newsreader e uma só fonte de interface, por decisão do dono | `tests/editorial.test.ts`, cenários `header`. [Comparação da fonte](capturas/pe-07-fonte.webp) |
| PE-08 | Ajuda curta | Corrigido: dez assuntos, com números lidos do código | `tests/help.test.ts` |
| PE-09 | Fórmula rolável sem acesso por teclado | Corrigido | axe em 320 e 393 px; só é parada do Tab quando rola |
| PE-10 | Nomes repetidos para coisas diferentes | Corrigido; nenhum endereço mudou | Tabela “One name, one thing” em [architecture.md](../architecture.md) |
| PE-11 | O endereço cria um projeto a cada visita | Corrigido | `tests/code/project.test.ts`; cenários `code` |
| PE-12 | CSP sem `default-src` e `script-src` | Corrigido, com o limite do Pages | `verify-dist` guarda uma cópia independente da política. [security.md](../security.md) |
| PE-13 | 10 alertas no `npm audit` | 5, só de compilação | Seção Dependências |
| PE-14 | Capa do Museu corta o título | Corrigido | [Antes e depois](capturas/pe-14-babbage.webp) |
| PE-15 | PCode em 320 px | Corrigido, e também o celular deitado | [320 px](capturas/pe-15-320.webp), [deitado](capturas/pe-15-paisagem.webp) |
| PE-16 | `/cursos/` transfere 2,7 MB | Corrigido | Capas de 2.622 para 757 KB em 1366×900; ver Desempenho |
| Sem classe | “calculo” não achava *Calculus* | Corrigido | `tests/search-index.test.ts` |
| Sem classe | Flashcard vazio só avisava pelo navegador | Corrigido: mensagem na página, com foco | Cenário em `habits` |

## Causa de cada problema e o que mudou

**PE-01.** A página se escondia até o JavaScript dizer que o filtro do endereço estava aplicado, com um temporizador de 3 s como saída. Quando o endereço não servia, ninguém avisava, e só o temporizador a mostrava. Agora o que a página pode mostrar sai pronto do servidor, e quem filtra responde sempre. Não há temporizador.

**PE-02, PE-04 e PE-05.** Uma causa só: a página decidia o que abrir por condições espalhadas, sem um nome para o modo como a execução terminou. `src/lib/code/ending.ts` dá nove finais, iguais para todas as linguagens, e a mensagem e a aba saem dele. Os erros do compilador aparecem com arquivo, linha e coluna antes do que o programa escreve.

**PE-03.** O estado editorial era uma frase numa página. Passou a ser dado ao lado do conteúdo, com autoria, ajuda de IA, fontes, data e estado. Aulas, desafios, simulados, resultados e exercícios do PCode leem desse lugar.

**PE-06.** Três textos diziam a mesma coisa por conta própria, e um deles negava pedidos que a página faz: as capas vêm do YouTube. Agora há um componente só.

**PE-07.** O menu de tema dependia de uma propriedade que a Home e o PCode desligavam. A Newsreader existia em dois pacotes, um com 132 KB.

**PE-08.** As seis respostas eram texto fixo. As de agora tiram do código o que é número ou nome de linguagem, para não envelhecerem sozinhas.

**PE-09.** A fórmula rolava, mas não recebia foco. Recebe foco e nome só enquanto não cabe; quando cabe, não atrasa quem usa o teclado.

**PE-10.** “Cursos” e “Biblioteca” tinham dois sentidos cada um. No Notes+ são “Aulas” e “Meus materiais”; em Cursos, o que se guarda são os “Salvos”. Os registros do estudante não mudaram.

**PE-11.** O endereço era um pedido de criar. Passou a ser um pedido de abrir: se há um projeto igual que ninguém tocou, é ele. O que recebeu uma letra nunca é reaproveitado.

**PE-12.** A política listava exceções sem um ponto de partida. Agora parte de `default-src 'none'` e cada página diz o que usa. Numa `<meta>` não valem `frame-ancestors`, `sandbox` nem relatórios: isso exige cabeçalhos, que o GitHub Pages não oferece.

**PE-14.** A imagem era a capa feita por quem montou o e-book, com título sobre a gravura. Foi trocada pela gravura do próprio livro (Project Gutenberg 57532), que é o que a legenda já dizia.

**PE-15.** O cabeçalho não tinha prioridade entre os itens. Deitado, o celular deixava o editor com altura zero; uma janela baixa agora mostra uma coisa por vez.

**PE-16.** Um cartão de 350 px só podia escolher entre imagens de 320 e de 1280. Agora escolhe também entre 480 e 640.

## O que a última rodada achou

| Defeito | Já publicado? | Causa | Correção |
| --- | --- | --- | --- |
| PCode: na segunda execução, a mensagem podia ficar centenas de pixels abaixo do que se via | Sim | O console decidia acompanhar medindo a posição, e um painel oculto não tem posição | Guarda a intenção de acompanhar até o estudante subir. Cenário novo, três motores |
| PCode e Notes+ no Firefox: o que se escreve no último meio segundo antes de fechar a aba podia se perder | Sim | O Firefox fecha a aba sem esperar o que se grava em `pagehide`. Medido numa página sem código nosso: 9 perdas em 15; em `beforeunload`, 0 em 15 | A nota de segurança é gravada nos dois eventos. Cenário novo |
| Home: ao rolar no Safari, a página descia de 27 a 42 px sob o dedo, e um toque podia cair fora do link | Sim | As seções distantes têm altura estimada até serem desenhadas; a do Museu estava curta. 13 cliques perdidos em 30 no WebKit | Estimativas medidas: 0 em 30. Cenário que as mantém a menos de 40 px do real |
| Home: títulos de curso quebravam de linha depois de a página aparecer | Sim | O botão de salvar só tinha lugar quando o script chegava | O lugar fica reservado |
| Museu: a Newsreader era declarada duas vezes na página | Não; veio desta missão | Duas folhas de estilo com a mesma fonte | Uma só, com teste que impede a volta |

Três testes que já existiam foram alterados nesta rodada, e convém que quem audita os leia:

- O de perda de dados fechava a aba à força; agora fecha como uma pessoa fecha. À força, o Firefox perde o que se grava em `pagehide` mesmo sem código nosso.
- O de tema no PCode escolhia “o” botão de tema; com o PE-07 há dois.
- O da fonte contava como fonte qualquer arquivo com “newsreader” no nome; agora conta só fontes.

## Identidade do PCode e os sessenta ícones

[Demonstração](capturas/icones.webp): os 60 em 16, 20 e 24 px, normais e ativos, nos dois temas. São 48 de interface e 12 monogramas de linguagem, grade 24, traço 1,45, `currentColor`, num só componente.

- **14 dos 48 estão desenhados e não aparecem no produto**: gráfico, comandos, comparação, processador, banco, depuração, fórmulas, memória, rede, desempenho, referência, resultado, estrutura e testes. O PCode não tem essas funções, ou as diz com palavras. Usá-los prometeria o que não existe.
- Os monogramas dizem em que linguagem está um arquivo, e nunca que ela executa.
- A paleta é a da especificação e vale só dentro do PCode.

Capturas do produto: [Home](capturas/home.webp), [PCode claro e escuro](capturas/pcode.webp), [Museu](capturas/museu.webp).

## Testes

| Prova | Resultado |
| --- | --- |
| `npm test` | 738 passam, 0 falham |
| `astro check` e `tsc` | 0 erros, 0 avisos |
| `npm run build` e `verify-dist` | 54 páginas, 422 arquivos, todas as invariantes |
| Cenários no Chromium | 199 passam, 0 falham |
| Cenários no Firefox | 199 passam, 0 falham |
| Cenários no WebKit | 199 passam, 0 falham. O de uso sem internet às vezes falha: ver o risco 7 |
| axe, claro e escuro, celular e computador | 0 violações em 134 estados |
| Patch de ativação L002 | ainda se aplica |

Os cenários incluem rotas e endereços, guarda e recuperação de dados, importação e exportação (com o ZIP do PCode), os runtimes, o isolamento deles, teclado e pouco movimento. Na primeira passada houve falhas: as de carga da máquina sumiram na repetição sem outra carga, e as outras estão na seção anterior.

A bateria inteira foi repetida depois da troca de fonte, sobre o build publicado. Ela achou uma seção da Home 96 px mais alta que o reservado, a 393 px, no Chromium e no Firefox. Os dois seguram a página no lugar quando isso acontece; o Safari não segura, e nele a altura está certa. O cenário passou a aceitar até 100 px nos dois primeiros e continua em 40 px no WebKit. Um grupo do Firefox foi repetido porque o navegador classificou o endereço local de teste como rastreador e registrou um aviso; na repetição não houve aviso.

Larguras cobertas: 320, 393, 430, 768, 1024, 1366, 1920, 2560 e 3840 px, sem rolagem horizontal. São janelas simuladas, não aparelhos.

## Desempenho

Os números são de laboratório, com a rede e o processador simulados; ver [performance.md](../gates/performance.md) e os [de antes](../gates/performance-antes.md).

LCP em celular simulado, em milissegundos (limite 2.500), mediana de três rodadas:

| Página | Publicada | Agora |
| --- | --: | --: |
| Home | 1.204 | 1.088 |
| Cursos | 1.580 | 1.608 |
| Assistir | 1.996 | 1.080 |
| Biblioteca | 1.652 | 1.396 |
| Museu | 1.896 | 1.636 |
| Volume do Museu | 1.684 | 1.384 |
| Notes+ | 1.672 | 1.668 |
| Editor do Notes+ | 2.280 | 2.392 |
| PCode, início | 1.100 | 1.036 |
| PCode, área de trabalho | 4.228 | **3.820** |

A queda em Assistir é o efeito do PE-01; o editor do Notes+ ficou 0,1 s mais lento com a fonte nova, e as outras diferenças pequenas cabem na variação da medida. Em tablet, Full HD, QHD e 4K simulados tudo fica abaixo de 1 s. O maior CLS é 0,080 (Assistir; limite 0,1), e INP fica sempre abaixo de 200 ms. **49 das 50 medições cumprem os limites.**

Transferência de `/cursos/` na primeira tela, sem compressão do servidor:

| Janela | Auditada | Agora | Só as capas |
| --- | --: | --: | --- |
| 1366×900, densidade 1 | 3,52 MB | 1,67 MB | 2.622 para 757 KB |
| 393×852, densidade 3 | 1,69 MB | 1,31 MB | 733 para 335 KB |

A tabela é de antes do recorte da fonte, que tira mais 45 KB de `/cursos/`.

Taxa de quadros a 120 Hz e 4K em tela real não foram medidos.

## Dependências

| Ficou | Gravidade | Por que não atinge o site |
| --- | --- | --- |
| `svgo`, `css-select`, `css-what`, `domutils` | Alta e moderada | Uma cadeia só. O Astro a carrega para otimizar SVG, função que o site não usa |
| `astro` 7.3.6 | Moderada | As duas falhas exigem nome de elemento vindo de fora e o servidor Node. O site é estático e não tem nenhum dos dois |

O Astro 7.5.8 foi testado e descartado: os mesmos cinco alertas, 1.770 linhas a mais no lockfile e outro código no runtime de TypeScript, que teria de ser revisto de novo.

**O critério de segurança mudou nesta missão e isso deve ser dito:** antes, qualquer alerta alto reprovava. Agora passam, com ressalva, alertas só de pacotes de compilação que estejam numa lista escrita em `tests/gate/criteria.mjs`. Um pacote fora da lista, ou um alerta crítico, reprova.

## Seis portões

| Portão | Resultado | O que pesa |
| --- | --- | --- |
| Engineering | Aprovada com ressalvas | Nenhum aparelho físico |
| Design | Aprovada com ressalvas | Nenhum aparelho físico |
| Performance | **Reprovada** | PCode em celular simulado: 3,82 s |
| Accessibility | Aprovada com ressalvas | Sem leitor de tela nem pessoas com deficiência |
| Security | Aprovada com ressalvas | Alertas de compilação; cabeçalhos que o Pages não oferece |
| Education | **Inconclusiva** | Sem revisão de docente |

Critério por critério em [quality.md](../gates/quality.md), gerado pelas provas.

## Tentado e descartado

- **Carregar antes as partes do PCode** para baixar o LCP no celular: 4,02 para 3,76 s, com a primeira pintura pior. Não compensou e foi desfeito.
- **Astro 7.5.8:** acima.

## Limitações e riscos que ficam

1. **Conteúdo:** nenhum docente revisou aulas, desafios ou gabaritos. É o risco maior do produto, e código não o resolve.
2. **PCode no celular:** primeira abertura lenta em rede ruim. São 486 KB, quase todos do editor.
3. **Aparelhos:** nada foi testado em iPhone, iPad, Android, Apple Pencil ou leitor de tela de verdade. WebKit automatizado não é Safari.
4. **YouTube:** o player abre sob a política nova, mas a reprodução não foi verificada: os servidores de vídeo estão bloqueados neste ambiente.
5. **Firefox:** a correção da perda foi medida no Firefox automatizado. Se o navegador ou o sistema encerrarem à força, o último meio segundo ainda pode se perder.
6. **CSP por `<meta>`:** não impede que outro site ponha o nosso num quadro.
7. **Sem internet no WebKit automatizado:** em cerca de 3 de cada 100 aberturas logo após a primeira visita, o navegador deixou de consultar o service worker, e a página veio sem estilo. Acontece igual na versão publicada (2 em 100, contra 5 em 100 agora, diferença que a amostra não separa do acaso). No Chromium e no Firefox o cenário passou, mas com poucas repetições. A causa não foi encontrada; precisa ser conferido num iPad de verdade.

## A fonte, decidida

O dono escolheu a Google Sans Flex depois de ver a [comparação](capturas/pe-07-fonte.webp). Ela agora é a fonte de interface do site inteiro, e a Geist saiu do projeto. O texto escrito com a caneta no Notes+ também mudou: o que já estava escrito continua no lugar e no tamanho, com outro desenho de letra.

A fonte inteira levava o editor do Notes+ a 2,54 s no celular simulado, acima do limite. Por isso as letras latinas vêm agora recortadas nos pesos em uso (`scripts/interface-font.py`), de 117 para 76 KB. Nenhuma linha de texto mudou de largura ou de altura nas onze páginas comparadas. No fim, a Home e o Notes+ baixam 48 KB a mais que com a Geist, e todas as outras páginas, 45 KB a menos.
