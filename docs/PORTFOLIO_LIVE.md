# Tech Radar no portfólio — dados reais e coleta agendada

O prefixo `/portfolio/tech-radar/` usa o frontend Next e a API Nest em execução,
com PostgreSQL já existente no servidor. Visitantes leem métricas persistidas;
nenhuma visita aciona GitHub, coleta ou escrita no histórico.

## Atualização

- `COLLECT_CRON=0 3 */6 * * *`: uma coleta a cada seis horas em UTC.
- `DISCOVERY_CRON=0 4 * * 0`: discovery semanal, limitado a duas páginas.
- Até três requisições por repo por coleta; 497 repos custam até 1.491 requisições,
  sem contar retries. Metadados repetidos usam `If-None-Match`; respostas 304
  autenticadas não consomem a cota primária.
- Transporte serial, timeout de 15s por requisição e no máximo três tentativas.
- Headers de cada resposta governam a reserva: 100 para core 5000/h e proporcional
  para famílias menores, como Search 30/min. 403/429 encerram o job e respeitam
  `retry-after`/reset. Não há loop de espera nem continuação durante o bloqueio.
- Um lease persistido de duas horas protege cron, CLI e discovery de sobreposição.
  A coleta para em 50min, preserva resultados parciais e recalcula o conjunto inteiro.
- Cache HTTP e RSC de 60s; a API local responde independentemente do GitHub.

Referências oficiais: [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
e [best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api).

## Publicação

Builds na estação/CI, nunca no servidor de 1GB:

```sh
docker buildx build --platform linux/amd64 --load -f apps/api/Dockerfile -t local/tech-radar-api:release .
docker buildx build --platform linux/amd64 --load -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_PORTFOLIO_BASE_PATH=/portfolio/tech-radar -t local/tech-radar-web:release .
```

Copiar `compose.portfolio.yaml`, definir `.env.production` com permissão 600 e
usar a rede existente `apps-internal`. A URL PostgreSQL deve incluir
`connection_limit=3&pool_timeout=5`. O container API aplica migrations no boot.
`TECH_RADAR_API_IMAGE` e `TECH_RADAR_WEB_IMAGE` selecionam as imagens do compose.
O Nginx usa `deploy/nginx.portfolio.conf`, API 3013 e web 3012 somente em loopback.

API limitada a 128MB; web 160MB. Ambos não root, filesystem read-only, tmpfs,
logs rotacionados e healthchecks. O PostgreSQL e o histórico não são descartados
ao substituir as imagens. O deploy deve verificar saúde, nova data em
`/api/stats`, busca/filtros, detalhe/histórico e navegação móvel antes de concluir.

## Limites do produto

Os contadores atuais vêm do GitHub. Variações dependem de dias realmente coletados;
lacunas não viram histórico inventado. Scores mantêm fórmulas, tolerâncias e pesos
de `REGRAS-DE-NEGOCIO.md`. BUILDING/PARTIAL, backfill pontilhado e o rótulo
"tracked set" continuam explicando a evidência, sem aviso de dados antigos.

O export histórico de `PORTFOLIO_DEMO.md` continua disponível para uso separado.
Ele não é a publicação live do portfólio.
