# Performance Gate

2027-01-01T06:48:35.431Z. Chromium 159.0.8154.112, 4 × Intel(R) Xeon(R) Processor @ 2.80GHz. Mediana de 3 rodada(s). Rede e processador simulados.

| Perfil | Ambiente | LCP (ms) | CLS | INP (ms) | KB | Pedidos | Bloqueio (ms) | Quadros longos¹ | No limite |
|---|---|--:|--:|--:|--:|--:|--:|--:|---|
| celular | home | 1236 | 0.000 | 152 | 268 | 24 | 652 | 23% | sim |
| celular | cursos | 1592 | 0.011 | 56 | 415 | 37 | 594 | 0% | sim |
| celular | assistir | 3412 | 0.003 | 32 | 372 | 39 | 102 | 0% | LCP: **não** |
| celular | biblioteca | 1756 | 0.000 | 464 | 379 | 37 | 3428 | 0% | INP: **não** |
| celular | museu | 1820 | 0.000 | 40 | 425 | 24 | 490 | 0% | sim |
| celular | volume | 1636 | 0.000 | ? | 425 | 24 | 451 | 0% | INP: não medido |
| celular | notes | 1716 | 0.000 | 96 | 182 | 32 | 88 | 0% | sim |
| celular | editor | 2436 | 0.000 | 104 | 278 | 35 | 89 | 0% | sim |
| celular | code | 1132 | 0.000 | 24 | 253 | 33 | 64 | 0% | sim |
| celular | ide | 4972 | 0.002 | 80 | 649 | 56 | 476 | 0% | LCP: **não** |
| tablet | home | 436 | 0.000 | 80 | 249 | 24 | 231 | 0% | sim |
| tablet | cursos | 648 | 0.008 | 48 | 408 | 37 | 284 | 0% | sim |
| tablet | assistir | 376 | 0.002 | 16 | 372 | 39 | 0 | 0% | sim |
| tablet | biblioteca | 628 | 0.002 | 192 | 379 | 37 | 1015 | 0% | sim |
| tablet | museu | 652 | 0.000 | 32 | 425 | 24 | 247 | 0% | sim |
| tablet | volume | 712 | 0.000 | ? | 425 | 24 | 260 | 0% | INP: não medido |
| tablet | notes | 508 | 0.000 | 40 | 185 | 33 | 0 | 0% | sim |
| tablet | editor | 648 | 0.001 | 48 | 282 | 36 | 0 | 0% | sim |
| tablet | code | 392 | 0.000 | 24 | 253 | 33 | 12 | 0% | sim |
| tablet | ide | 1132 | 0.000 | 40 | 649 | 56 | 119 | 0% | sim |
| fhd | home | 296 | 0.000 | 48 | 249 | 24 | 7 | 0% | sim |
| fhd | cursos | 428 | 0.003 | 32 | 311 | 37 | 40 | 0% | sim |
| fhd | assistir | 344 | 0.001 | 16 | 376 | 40 | 0 | 0% | sim |
| fhd | biblioteca | 492 | 0.001 | 96 | 379 | 37 | 356 | 0% | sim |
| fhd | museu | 392 | 0.000 | 48 | 425 | 24 | 39 | 0% | sim |
| fhd | volume | 400 | 0.000 | ? | 425 | 24 | 30 | 0% | INP: não medido |
| fhd | notes | 452 | 0.003 | 32 | 185 | 33 | 0 | 0% | sim |
| fhd | editor | 584 | 0.003 | 24 | 282 | 36 | 0 | 0% | sim |
| fhd | code | 328 | 0.000 | 16 | 253 | 33 | 0 | 0% | sim |
| fhd | ide | 920 | 0.000 | 32 | 649 | 56 | 0 | 0% | sim |

¹ Animação é medida à parte das Web Vitals e sem placa de vídeo: serve para comparar duas versões. 60 FPS e 120 Hz: inconclusivos.
