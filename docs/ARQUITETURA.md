# Arquitetura

Três containers num servidor. Sem orquestrador, sem cache distribuído, sem
fila. A coleta é periódica, a cada seis horas no portfólio — quase toda complexidade que se poderia
adicionar aqui não teria o que fazer.

```
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│  web :3000   │  HTTP  │  api :3001   │  SQL   │ postgres:5432│
│  Next.js 16  ├───────►│  NestJS 11   ├───────►│      16      │
│  RSC + ISR   │        │  + cron      │        │              │
└──────────────┘        └──────┬───────┘        └──────────────┘
                               │ HTTPS
                               ▼
                        ┌──────────────┐
                        │  GitHub API  │
                        └──────────────┘
```

## Fluxo de dados

```
00:03, 06:03, 12:03 e 18:03 UTC — cron no portfólio
    │
    ├─ carrega repos ativos do banco
    ├─ para cada repo: 3 requests (detalhe, contributors, commits)
    ├─ upsert Snapshot em (repositoryId, date)      ← idempotente
    ├─ recomputa RepositoryMetrics do conjunto INTEIRO, em 1 transação
    └─ grava CollectorRun

04:00 UTC domingo — discovery
    │
    └─ Search API → candidatos 200..8000 stars → insere como DISCOVERED
```

Não tem um terceiro fluxo de backfill: GitHub restringiu o endpoint de
stargazers em 2026-06-30, então reconstruir histórico de stars de um repo de
terceiros deixou de ser possível via API pública
([ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)).
`daysTracked` cresce só pela coleta diária real a partir da entrada do repo no
radar.

A recomputação de métricas é acoplada ao fim da coleta de propósito: score
percentil só faz sentido sobre o conjunto completo e atualizado. Não existe
"recalcular um repo".

## Módulos da API

```
apps/api/src/
├── main.ts
├── app.module.ts
├── prisma/              PrismaService (única porta para o banco)
├── github/              cliente HTTP: auth, retry, backoff, parse do Link,
│                        tradução de 301/404/403
├── collector/           job diário, upsert de snapshot, CollectorRun
├── scoring/             ★ função pura: repos + snapshots → métricas
│                        sem Prisma, sem I/O, sem Date.now()
├── discovery/           job semanal via Search API
├── repositories/        endpoints de leitura
├── analytics/           trending, hidden-gems, languages, stats
└── cli/                 seed.ts, collect.ts, discover.ts
```

Não existe `backfill/` nem `cli/backfill.ts` — ver
[ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md).

`scoring/` não importa nada de infraestrutura. É o que permite testar as
fórmulas com arrays literais e é onde os testes precisam ser densos —
[REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md) é a especificação dele.

Os comandos em `cli/` reusam exatamente os mesmos serviços do cron. Não existe
segundo caminho de código para "rodar manualmente".

## Cache — por que não tem Redis

O cron do portfólio coleta a cada seis horas. A API lê métricas persistidas:

| Camada | Estratégia |
|---|---|
| API | `Cache-Control: public, max-age=60, stale-while-revalidate=300` |
| Web | RSC com `fetch(..., { next: { revalidate: 60 } })` e timeout 8s |
| Banco | `RepositoryMetrics` já é o resultado pré-computado |

`RepositoryMetrics` **é** a camada de cache, e é durável. Redis seria uma
terceira cópia do mesmo número, com invalidação para manter.

## Proteção da API pública

Sem auth, então:
- `ThrottlerGuard` global (`@nestjs/throttler`), limite por IP.
- Paginação com `perPage` máximo fixo no servidor.
- Sem endpoint que aceite ordenação por campo arbitrário — `sort` é um enum
  fechado (`SORT_OPTIONS` em `@tech-radar/shared`).

## Decisões de runtime

**`TZ=UTC` em todo processo.** O snapshot é chaveado por data UTC. Um processo
em `America/Sao_Paulo` rodando o cron às 00:00 grava a data do dia anterior e
cria um gap fantasma na série. Está fixado no `Dockerfile` e no compose.

**Instância única da API.** O cron usa `@nestjs/schedule`, que vive dentro do
processo — duas réplicas fariam duas coletas concorrentes. O `@@unique` do
snapshot evita a duplicata no banco, mas o desperdício de rate limit e a
recomputação concorrente de métricas não. Ver
[ADR-0005](adr/0005-instancia-unica-por-causa-do-cron.md).

**Duas URLs para a mesma API.** RSC renderiza no servidor, dentro da rede
Docker, e resolve `http://api:3001`. O browser do usuário não conhece o
hostname `api` e precisa da URL pública. Daí `API_URL_INTERNAL` e
`NEXT_PUBLIC_API_URL` serem variáveis distintas. `NEXT_PUBLIC_*` é embutido no
bundle em **build time**, por isso vai como build arg no Dockerfile do web.

**Migrations aplicadas no boot.** `prisma migrate deploy` roda antes do
`node dist/main.js`. Idempotente, e evita passo manual no deploy.

## Por que NestJS e não rotas do Next.js

O backend é o ponto do projeto: job agendado, cliente de API externa com
retry, motor de score testável, camada de dados. Colapsar isso em route
handlers do Next tornaria a parte mais interessante invisível — e cron dentro
de serverless/Next não é um caminho que se queira defender numa entrevista.

Um processo separado também deixa o collector rodando independente do
frontend, o que é o que permite a estratégia de acumular histórico enquanto a
UI ainda está sendo construída.
