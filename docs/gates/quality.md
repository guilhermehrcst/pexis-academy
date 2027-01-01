# Quality Gate

Um critério crítico que falha reprova; um que não se conhece deixa o resultado em aberto; os outros são ressalvas. As regras estão em `tests/gate/criteria.mjs`.

| Gate | Resultado |
|---|---|
| Visual | Aprovado com ressalvas |
| Funcional | Aprovado com ressalvas |
| Desempenho | Reprovado |
| Segurança | Reprovado |
| Editorial | Aprovado com ressalvas |

## Visual: Aprovado com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Cores, contraste, cantos e ícones seguem os tokens | sim | sim | 722 passam, 0 falham |
| Regras de acessibilidade automáticas (axe), nos dois temas | sim | sim | 0 violações em 54 estados |
| Nada mais largo que a tela | sim | sim | perfis medidos e cenários de tamanho |
| Visto em aparelhos físicos | não | não se sabe | só telas simuladas |

## Funcional: Aprovado com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Testes de unidade | sim | sim | 722 passam, 0 falham |
| Compilação e suas invariantes | sim | sim | todas valem |
| Tipos | sim | sim | 0 erros |
| Cenários no chromium | sim | sim | 181 cenários passam, 0 falham |
| Cenários no firefox | sim | sim | 181 cenários passam, 0 falham |
| Cenários no webkit | sim | sim | 181 cenários passam, 0 falham |
| Usado em iPad, iPhone e Android físicos | não | não se sabe | não havia aparelho |

## Desempenho: Reprovado

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| LCP até 2500 ms em 5 perfis | sim | **não** | ide em celular: 4228 ms |
| CLS até 0.1 | sim | sim | 50 medições no limite |
| INP até 200 ms | sim | sim | 50 medições no limite |
| 60 FPS | não | não se sabe | quadros desenhados por software: inconclusivo |
| 120 Hz | não | não se sabe | nenhuma tela de 120 Hz: inconclusivo |
| 4K em monitor físico | não | não se sabe | 3840×2160 pixels desenhados sem tela: o tamanho foi medido, a placa e o monitor não |

## Segurança: Reprovado

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Um programa não sai da sua moldura, nos três motores | sim | sim | cenários "cage" |
| Política de conteúdo de cada página | sim | sim | conferida em cada compilação |
| Dependências sem falha conhecida alta ou crítica | sim | **não** | 1 críticas, 4 altas, 5 moderadas, 0 baixas |
| Falta de memória em aparelhos pequenos | não | não se sabe | não medido |

## Editorial: Aprovado com ressalvas

| Critério | Crítico | Atende | O que se encontrou |
|---|---|---|---|
| Cada afirmação datada tem fonte, e cada fonte tem endereço | sim | sim | 722 passam, 0 falham |
| Textos completos, sem chave que falte | sim | sim | conferido na compilação |
| Todas as fontes abertas e relidas | não | **não** | a página da FAB e o texto completo da revista Exacta não abriram neste ambiente |
| Lido por alguém da área | não | não se sabe | não houve revisão de especialista |
