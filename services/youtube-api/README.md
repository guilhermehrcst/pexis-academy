# Paulex Edu — YouTube API (prévia local)

Implementação independente, sem dependências externas, para o projeto isolado `paulex-edu-api` na Vercel. O site atual continua hospedado no GitHub Pages. Não há integração automática com a Paulex Commerce, nem mudanças no site.

## Testes

Node.js 24 utilizado localmente; execute `npm test`. Os testes injetam respostas simuladas e uma chave fictícia: **não consomem cota do YouTube**.

## Configuração de homologação

- Variável sensível `YOUTUBE_API_KEY` em Preview/Development.
- Restringir a chave à YouTube Data API v3 no Google Cloud. Preferir projeto dedicado (não compartilhar a cota da Commerce).
- Confirmar proteção de acesso à prévia antes de qualquer publicação.
- A função bloqueia o ambiente Production e não implementa OAuth nem operações de escrita.
- A configuração da Vercel foi verificada separadamente; não houve deploy nem teste real da chave.

## Contrato

`GET /api/youtube?mode=health` — informa se a variável existe, não valida a credencial.
`GET /api/youtube?mode=search&q=funções&type=video&language=pt`
`GET /api/youtube?mode=search&q=matematica&type=playlist`
`GET /api/youtube?mode=search&q=educacao&type=channel`
`GET /api/youtube?mode=video&id=VIDEO_ID`
`GET /api/youtube?mode=playlist&id=PLAYLIST_ID`
`GET /api/youtube?mode=channel&id=CHANNEL_ID`

Os modos de busca e playlist aceitam um `pageToken` retornado na página anterior. A busca usa no máximo 10 resultados por chamada e pesquisa restrita a conteúdo incorporável quando o tipo é vídeo; a playlist retorna até 25 entradas públicas por chamada. A autorização de reprodução deve ser verificada pelo player oficial.

Retorno de sucesso: `{"items":[...],"nextPageToken":null}`. Erros padronizados: 400, 403, 404, 405, 429, 502, 503. O cliente deve tratar mensagens como texto, nunca como HTML.

## Proteção e cotas

Cache volátil por instância, 5 minutos, até 100 entradas; deduplicação de consultas simultâneas. Limites locais: 10 chamadas/minuto, 100/dia (30 buscas/dia), **por instância**, não globais. A cota do Google continua sendo o teto efetivo do projeto. O servidor envia a chave no cabeçalho, nunca ao frontend; não encaminha erros brutos do provedor. A lista allowlist de origem limita o CORS ao GitHub Pages informado, mas CORS não é autenticação e não impede requisições diretas. Não se deve abrir a API ao público até implementar proteção global durável contra abuso, validar uso e orçamento, e aprovar explicitamente a publicação. O controle local não garante custo zero de infraestrutura.

## Integração futura

1. Hospedar uma prévia isolada, mediante confirmação do orçamento e proteção de acesso.
2. Validar um pedido de busca real no ambiente de teste; confirmar chave, restrições e cota.
3. Integrar o cliente Notes+ aos dados devolvidos; usar IFrame Player API para a reprodução e IDs/tempo de vídeo nas anotações locais, sem baixar mídia.
4. Antes de disponibilizar ao público, aprovar arquitetura de limites distribuídos, proteção contra abuso e política de armazenamento/metadados conforme os termos do YouTube.

Referências oficiais:
- https://vercel.com/docs/functions/runtimes/node-js
- https://developers.google.com/youtube/data/getting-started
- https://developers.google.com/youtube/iframe_api_reference
- https://docs.cloud.google.com/docs/authentication/api-keys-best-practices
