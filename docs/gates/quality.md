# Quality Gate

Um critério crítico que falha reprova; um que não se conhece deixa a área inconclusiva; os outros são ressalvas. As regras estão em `tests/gate/criteria.mjs`.

| Gate | Resultado |
|---|---|
| Engineering | Aprovada com ressalvas |
| Design | Aprovada com ressalvas |
| Performance | Reprovada |
| Accessibility | Aprovada com ressalvas |
| Security | Aprovada com ressalvas |
| Education | Inconclusiva |

## Engineering: Aprovada com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Testes de unidade | sim | sim | 737 passam, 0 falham |
| Compilação e suas invariantes | sim | sim | todas valem |
| Tipos | sim | sim | 0 erros |
| Cenários no chromium | sim | sim | 199 cenários passam, 0 falham |
| Cenários no firefox | sim | sim | 199 cenários passam, 0 falham |
| Cenários no webkit | sim | sim | 199 cenários passam, 0 falham |
| Usado em iPad, iPhone e Android físicos | não | não se sabe | não havia aparelho |

## Design: Aprovada com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Cores, cantos e ícones seguem os tokens | sim | sim | 737 passam, 0 falham |
| Nada mais largo que a tela | sim | sim | perfis medidos e cenários de tamanho |
| Uma só família de interface em todos os produtos | não | **não** | a Home e o Notes+ usam Geist; os outros, Google Sans Flex (docs/excellence-2) |
| Visto em aparelhos físicos | não | não se sabe | só telas simuladas |

## Performance: Reprovada

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| LCP até 2500 ms em 5 perfis | sim | **não** | ide em celular: 3956 ms |
| CLS até 0.1 | sim | sim | 50 medições no limite |
| INP até 200 ms | sim | sim | 50 medições no limite |
| 60 FPS | não | não se sabe | quadros desenhados por software: inconclusivo |
| 120 Hz | não | não se sabe | nenhuma tela de 120 Hz: inconclusivo |
| 4K em monitor físico | não | não se sabe | 3840×2160 pixels desenhados sem tela: o tamanho foi medido, a placa e o monitor não |

## Accessibility: Aprovada com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Regras automáticas (axe), nos dois temas | sim | sim | 0 violações em 134 estados |
| Contraste de cada par de cores | sim | sim | 737 passam, 0 falham |
| Por teclado, nos três motores | sim | sim | cenários "keyboard" |
| Com menos movimento, nos três motores | sim | sim | cenários "reduced motion" |
| Com um leitor de tela de verdade | não | não se sabe | não foi usado |
| Por pessoas com deficiência | não | não se sabe | não houve |

## Security: Aprovada com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Um programa não sai da sua moldura, nos três motores | sim | sim | cenários "cage" |
| Política de conteúdo de cada página | sim | sim | conferida em cada compilação |
| Nada do que chega ao estudante tem falha conhecida alta ou crítica | sim | sim | nenhum pacote |
| As ferramentas de compilação não têm falha conhecida | não | **não** | astro, css-select, css-what, domutils, svgo |
| Cabeçalhos HTTP de segurança | não | **não** | o GitHub Pages não deixa escolhê-los: frame-ancestors e relatórios não cabem na página |
| Falta de memória em aparelhos pequenos | não | não se sabe | não medido |

## Education: Inconclusiva

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Cada afirmação datada tem fonte, e cada fonte tem endereço | sim | sim | 737 passam, 0 falham |
| Cada aula, desafio, simulado e resultado diz se foi revisado | sim | sim | tests/editorial-status.test.ts |
| Pedagogia e exatidão validadas por docentes | sim | não se sabe | não houve revisão de docente |
| Todas as fontes abertas e relidas | não | **não** | a página da FAB e o texto completo da revista Exacta não abriram neste ambiente |
