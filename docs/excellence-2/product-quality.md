# Para a sessão independente “Paulex Edu — Product Quality”

Você recebe uma versão corrigida por outra sessão. **Nada aqui está aprovado.** O relatório de quem corrigiu ([engineering-report.md](engineering-report.md)) diz o que foi observado por quem corrigiu: trate cada linha como uma afirmação a refutar. Se um resultado seu for diferente, vale o seu.

Limites da missão: R$ 0,00; só ambiente local; sem deploy, push, merge ou pull request; sem tocar em GitHub Actions, na Paulex Commerce ou em dados comerciais; sem chamar a YouTube Data API. Não corrija: registre.

## Rodar as duas versões

A versão corrigida existe só no repositório local, no branch `claude/inspiring-sagan-oo61fe`. Se você não a tem, peça a quem é dono; ela não está publicada, e o endereço do Pages mostra a anterior.

```sh
node --version                     # 22.12 ou mais nova
git log --oneline 7683ca7..HEAD    # o que mudou
git worktree add ../antes 3f7eb36  # a versão que foi auditada

npm ci && npm run build            # nesta pasta
(cd ../antes && npm ci && npm run build)
```

O site compilado espera o caminho `/pexis-academy/`. Qualquer servidor de arquivos que ponha `dist/` nesse caminho serve; este não precisa de nada instalado:

```sh
mkdir -p /tmp/site && ln -sfn "$PWD/dist" /tmp/site/pexis-academy
python3 -m http.server 8080 --directory /tmp/site   # http://localhost:8080/pexis-academy/
```

Use uma janela anônima por versão: o que o estudante guarda fica no navegador, e o service worker serve a versão que já conhece.

## Reproduzir os dezesseis achados

Faça cada passo nas duas versões. A coluna “Não deve mais” é o que se afirma; procure o caso em que ainda acontece.

| ID | Passos | Não deve mais | Onde insistir |
| --- | --- | --- | --- |
| PE-01 | Abrir `/cursos/assistir/#x`, `/notes/biblioteca/?view=fichas`, `/biblioteca/?q=fisica`, `/museu/?exposicao=atomo` | Ficar em branco por 3 s | Bloqueie os `.js` na rede: a página tem de aparecer inteira, sem filtro. Rede lenta: tem de dizer que está abrindo |
| PE-02 | `/code/#linguagem=sql`, executar `SELECT * FROM nao_existe;` | Mostrar a aba Saída vazia | Cada linguagem executável; erro de sintaxe, laço infinito, botão Parar, sem rede antes do primeiro uso |
| PE-03 | Abrir direto uma aula, um desafio, o simulado e o resultado dele, um exercício do PCode | Ensinar sem dizer que nenhum docente revisou | Procure uma tela de ensino sem o aviso |
| PE-04 | Python: `input()` com a aba Entrada vazia | Mostrar só `EOFError` | Dois `input()` e uma linha só na Entrada |
| PE-05 | TypeScript: `const n: number = "a"; console.log(n)` | Terminar como se estivesse certo | Erro no segundo arquivo de um projeto; erro de tipo e de execução juntos |
| PE-06 | Ler `/sobre/#privacidade`, `/notes/dados/`, `/ajuda/` e o README com a aba Rede aberta em `/` e `/cursos/` | Um texto negar um pedido que a rede mostra | Antes e depois de apertar “assistir” |
| PE-07 | Comparar cabeçalho e tema em `/`, `/code/`, `/museu/`, `/sobre/` | Ter o tema em outro lugar; carregar duas Newsreader | **Em parte aberto:** a Home e o Notes+ seguem em Geist, à espera de decisão |
| PE-08 | `/ajuda/`, seguindo o que ela manda fazer | Prometer o que não há | Faça cada instrução ao pé da letra |
| PE-09 | 320 e 393 px, só teclado, `/`, `/notes/aulas/equacoes/`, `/notes/aulas/porcentagem/` | Ter fórmula cortada que o teclado não alcança | Fórmula que cabe não deve ser parada do Tab; girar a tela |
| PE-10 | Percorrer os menus de Cursos, Biblioteca e Notes+ | Dar um nome a duas coisas | Endereços antigos: `/materiais/`, `/notes/code/`, `/notes/cursos/` |
| PE-11 | `/code/#linguagem=python` cinco vezes, recarregar, duas abas; depois `#linguagem=cobol` | Criar cinco projetos; ignorar o que não existe sem dizer | Mude uma letra no projeto e volte pelo endereço: o seu tem de ficar como estava |
| PE-12 | Ler a `<meta http-equiv>` de cada página; tentar executar um script escrito no console da página | Não ter `default-src` e `script-src` | Todas as linguagens do PCode, um vídeo de verdade, um PDF da Biblioteca |
| PE-13 | `npm audit` | Ter o alerta crítico | Confirme que nenhum pacote listado está no que se publica |
| PE-14 | `/museu/?exposicao=historia-computacao` | Cortar o título de um livro | As outras capas, em 320 e 3840 px |
| PE-15 | `/code/#linguagem=python` em 320×640, 393×852 e 852×393 | Mostrar “N…”; esconder a linguagem; ficar sem editor | Teclado virtual aberto, em aparelho de verdade |
| PE-16 | `/cursos/` em 1366×900, sem cache, somando a aba Rede | Transferir 2,7 MB | Role até o fim; telas densas; uma capa que não responde |

E os dois que a auditoria deixou sem classe: `/buscar/?q=calculo` e `/cursos/?q=calculo` (achar *Calculus*); criar um flashcard com a frente ou o verso vazio (a mensagem tem de estar na página).

Mais quatro, achados por quem corrigiu e presentes na versão publicada:

| Passos | Não deve mais |
| --- | --- |
| PCode: executar algo que escreva 60 linhas, abrir outra aba do painel, executar de novo com erro | Deixar a mensagem abaixo do que se vê |
| Firefox: escrever no Notes+ e no PCode e fechar a aba no mesmo instante | Perder o que foi escrito |
| Safari, Home em 1280 px: rolar até o PCode e apertar “Abrir PCode” assim que aparece | Descer sob o dedo |
| iPad de verdade: primeira visita ao Notes+, modo avião, abrir “Seus dados” | Vir sem estilo. **Não corrigido:** em cerca de 3% das vezes no WebKit automatizado |

## Regressões

```sh
npm test && npm run check
BROWSER=chromium node tests/e2e/notes.mjs            # também firefox e webkit
node tests/gate/performance.mjs --rodadas=3 --saida=/tmp/depois.json
DIST=../antes/dist node tests/gate/performance.mjs --rodadas=3 --saida=/tmp/antes.json
```

Os testes foram escritos por quem corrigiu. Leia o que eles **não** perguntam. WebKit automatizado não é Safari, e tela simulada não é aparelho.

Dados: guarde anotações, um projeto e um flashcard na versão antiga, sirva a nova **no mesmo endereço** e confira que tudo continua lá; exporte numa e restaure na outra.

## O que só você ou outra pessoa pode dizer

- Se as aulas, os desafios e os gabaritos estão certos: nenhum docente os leu.
- Se funciona em iPhone, iPad e Android de verdade, com leitor de tela, teclado virtual e caneta.
- Se um vídeo do YouTube toca até o fim sob a política nova: o ambiente de quem corrigiu não alcança os servidores de vídeo.

## O que entregar

Para cada ID: reproduz ou não, em que versão, navegador e tela, com captura. Depois, o que encontrou de novo. Não some notas antes de ter as evidências, e não aprove por falta de tempo: escreva “não verificado”.
