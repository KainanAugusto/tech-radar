# Tech Radar — instruções para agentes

App que acompanha o crescimento de projetos open-source do GitHub, calcula um
Growth Score próprio e apresenta isso como produto navegável.

**Leia antes de mexer em qualquer regra de cálculo:** [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md).
As fórmulas são especificação, não sugestão. Mudança de peso, de constante ou
de gate exige atualizar a doc, os testes e a página `/methodology` no mesmo commit.

## Stack

| Camada | Escolha |
|---|---|
| Frontend | Next.js 16 (App Router, RSC), TypeScript, Tailwind, shadcn/ui, Recharts |
| Backend | NestJS 10, Prisma 6, PostgreSQL 16 |
| Dados | GitHub REST API (+ GraphQL só no backfill) |
| Jobs | `@nestjs/schedule` no próprio processo da API |
| Deploy | Docker Compose, servidor único |

Monorepo pnpm: `apps/api`, `apps/web`, `packages/shared` (tipos de DTO).

## Comandos

```bash
pnpm install
docker compose up -d postgres
pnpm db:migrate          # cria/aplica migrations
pnpm seed                # aplica data/repos.yaml no banco (idempotente)
pnpm collect             # coleta manual, fora do cron
pnpm collect -- --dry-run  # não escreve; imprime requests e custo
pnpm dev                 # api :3001 + web :3000
pnpm test                # unitários (o motor de score é o que mais importa)
pnpm typecheck
```

Precisa de `GITHUB_TOKEN` no `.env` (copie de `.env.example`). Sem token são
60 req/hora — insuficiente até pra `pnpm seed` sozinho.

## Invariantes — não quebre

1. **`githubId` é a identidade do repo.** Nunca identifique repo por
   `owner/name` na coleta: os dois são renomeáveis.
2. **Data de snapshot é UTC.** `TZ=UTC` em todo processo. Sem isso o cron de
   madrugada grava a data errada e cria gap fantasma.
3. **Coleta é idempotente.** Upsert em `(repositoryId, date)`. Rodar duas vezes
   no mesmo dia não duplica.
4. **Janela de crescimento nunca é `hoje - N dias` literal.** Sempre "snapshot
   mais recente com pelo menos N dias de idade", com tolerância. Gap no cron é
   esperado. Ver `resolveWindow` em REGRAS-DE-NEGOCIO.
5. **`openIssuesAndPrs` inclui pull requests.** O nome é assim de propósito.
   Não renomeie para `openIssues` — seria mentira ([ADR-0002](docs/adr/0002-open-issues-inclui-prs.md)).
6. **API única instância.** O cron vive no processo. Duas réplicas = duas
   coletas concorrentes ([ADR-0005](docs/adr/0005-instancia-unica-por-causa-do-cron.md)).
7. **Score é batch, sobre o conjunto inteiro.** Usa ranking percentil, então
   não existe "calcular o score de um repo isolado".
8. **Estado parcial é normal, não erro.** No lançamento a maioria dos repos
   tem pouco histórico. Todo componente de UI trata `null` e
   `historyQuality: 'BUILDING'` como caminho legítimo.

## Escopo negativo — não adicione

Sem IA/LLM · sem Redis · sem Elasticsearch · sem Kafka · sem filas · sem
microsserviços · sem Kubernetes · sem armazenar README/código/commits/issues
individuais · sem admin UI · sem auth.

Estas ausências são decisões, não pendências. Se algo parecer faltando, a
justificativa está em [docs/ROADMAP.md](docs/ROADMAP.md#fora-de-escopo) ou num ADR.

## Documentação

| Arquivo | Para quê |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Containers, fluxo de dados, runtime |
| [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md) | **Spec do score.** Fórmulas, pesos, gates |
| [docs/MODELO-DE-DADOS.md](docs/MODELO-DE-DADOS.md) | Schema, invariantes, idempotência |
| [docs/API.md](docs/API.md) | Contrato dos endpoints |
| [docs/COLETA-DE-DADOS.md](docs/COLETA-DE-DADOS.md) | GitHub API: custo, rate limit, gotchas |
| [docs/DESIGN.md](docs/DESIGN.md) | Direção visual e constraints de UI |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Fases e escopo negativo |
| [docs/DEPLOY.md](docs/DEPLOY.md) | CI/CD — pipeline, secrets, setup da VPS |
| [docs/adr/](docs/adr/) | Decisões deliberadas — leia antes de "consertar" |

## Convenções

- Idioma: **docs e comentários em PT-BR, UI e código em inglês.** Nomes de
  identificador, rota e string de interface sempre em inglês.
- O motor de score é função pura, sem I/O, testável isoladamente
  (`apps/api/src/scoring/`). Toda fórmula nova entra com teste.
- Prisma é a única porta para o banco. Sem SQL cru fora de agregação de
  ranking (aí é permitido e comentado).
- DTO de resposta vem de `@tech-radar/shared`. Não redeclare tipo de resposta
  no web.
- Filtro de página é `searchParams`, não `useState`. URL compartilhável.
