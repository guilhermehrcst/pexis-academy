# Homologação do caderno em um iPad físico

Os testes automáticos enviam eventos de ponteiro a navegadores de computador. Eles provam o que a página faz com o evento, não como a caneta se comporta. Nada abaixo foi verificado em aparelho até alguém preencher esta folha.

| Nível | O que prova | Situação |
| --- | --- | --- |
| 1. Eventos automáticos (Chromium) | Pressão, inclinação, laço, borracha, desfazer, palma ignorada depois da caneta | Em `tests/e2e/ink.mjs` |
| 2. WebKit para Linux e Firefox | O motor da mesma família do Safari escreve, guarda, reabre, lê PDF | Conferido à mão em 2026-12-30; não é o Safari do iPadOS |
| 3. iPad com Apple Pencil | Atraso percebido, palma real, Scribble, teclado na tela, memória | **Pendente: esta folha** |

Aparelho: ________  iPadOS: ________  Pencil: ________  Data: ________  Quem: ________

Use uma versão servida por HTTPS (o modo sem conexão exige) e páginas de teste, não anotações reais.

## Escrita
1. Anotações → seta ao lado de "Nova página" → Caderno. Escreva três linhas em ritmo normal. **Esperado:** nenhum traço perdido, nem no começo de uma letra; o traço acompanha a ponta.
2. Escreva depressa pingos de "i", vírgulas e "=". **Esperado:** todos aparecem.
3. Escreva com a mão apoiada na tela. **Esperado:** a palma não risca, não rola e não amplia. Repita encostando a palma *antes* da caneta: é o caso mais difícil na web; anote quantas falhas em dez.
4. Varie a força com a Caneta; incline com o Lápis. **Esperado:** a espessura muda. O Pencil USB-C não mede força: a linha fica uniforme.
5. Escreva dentro de uma área de desenho em um Documento, com o Scribble ligado em Ajustes. **Esperado:** vira traço, não texto. No título, o Scribble escreve texto.
6. Dois dedos no caderno e no quadro. **Esperado:** ampliam e movem; a página toda não amplia.
7. Desligue "escrever com o dedo" e role com um dedo. **Esperado:** rola; a caneta ainda escreve.

## Edição
8. Laço em uma palavra: mover, girar, aumentar, duplicar, apagar; desfazer cinco vezes e refazer cinco. **Esperado:** volta exatamente.
9. Borracha inteira e parcial. Troque o papel de pautado para quadriculado. **Esperado:** os traços não se movem.
10. Teclado na tela em um Documento: escreva no fim da página, abra o menu `/`. **Esperado:** a linha e o menu ficam visíveis acima do teclado.
11. Gire o iPad no meio de uma página escrita; use Split View com metade da tela. **Esperado:** nada some, ferramentas ao alcance.

## Guardar
12. Escreva, espere "Salvo neste navegador", feche o Safari pelo seletor de apps e reabra. **Esperado:** tudo lá.
13. Escreva e feche *sem* esperar. **Esperado:** no máximo o traço em andamento se perde.
14. Depois de uma visita com conexão, ligue o modo Avião e reabra `/notes/`. **Esperado:** abre, escreve e guarda.
15. Compartilhar → Adicionar à Tela de Início. **Esperado:** abre em tela cheia, sem nada sob a câmera ou a barra inferior. O iPadOS pode dar a esse ícone um armazenamento separado: leve as páginas por "Seus dados" → copiar e trazer de volta.
16. O Safari pode apagar dados de sites sem visita por sete dias. Confirme que o aviso em "Seus dados" é entendido.

## PDF e volume
17. PDF de texto com 50 páginas ou mais: role até o fim, destaque, escreva, comente, amplie, feche e reabra. **Esperado:** as marcas no mesmo lugar; o Safari não recarrega a página por falta de memória.
18. PDF digitalizado (imagem). **Esperado:** aparece; não há texto para destacar, mas a caneta funciona.
19. Caderno com 20 folhas cheias. **Esperado:** o traço continua imediato na última folha.

## O que a web não oferece
Não há previsão de traço nem rejeição de palma no nível do PencilKit, e toque duplo, aperto e giro do Pencil não chegam ao navegador. Se os itens 1 e 3 não forem aceitáveis no aparelho, a saída é um aplicativo nativo que leia o mesmo formato de traços (`src/lib/notes/ink/types.ts`).
