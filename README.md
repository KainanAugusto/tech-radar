# Tech Radar

> **In English** — Tech Radar tracks the growth of ~500 open-source GitHub projects and ranks them with its own Growth Score: a damped growth rate converted into a percentile within the tracked set, so a small project growing fast can compete with a giant. It adds momentum (7-day pace vs. the 30-day average), a weekly hidden-gems discovery job and a `/methodology` page that shows the full formula with real numbers.
>
> **Stack:** Next.js 16 · NestJS 11 · Prisma 6 · PostgreSQL 16 · 147 automated tests. Live demo: https://kainan.site/portfolio/tech-radar/


Sinal, não ruído. Tech Radar acompanha o crescimento de ~500 projetos
open-source do GitHub e calcula um **Growth Score** próprio — percentil
dentro do conjunto monitorado, não contagem bruta de stars — para responder
uma pergunta que "mais estrelado" não responde: **o que está crescendo
agora, relativo ao resto**.

![Dashboard do Tech Radar mostrando 316 repositórios em estado BUILDING](docs/screenshots/home.png)

## O que o produto faz

- **Growth Score (0–100):** taxa de crescimento amortecida — `(depois-antes)/(antes+K)` —
  convertida em percentil, para que um projeto pequeno crescendo rápido possa
  competir com um gigante sem que percentual puro distorça o ranking.
- **Momentum:** compara o ritmo dos últimos 7 dias, extrapolado para escala
  mensal, contra a média de 30 dias — responde "está acelerando?", não só
  "cresceu?".
- **Hidden Gems:** projetos entre 200 e 8.000 stars, ativos, crescendo — a
  faixa que uma lista curada à mão nunca encontra sozinha (só 1 em 45
  tentativas manuais caiu nessa faixa — [ADR-0006](docs/adr/0006-discovery-semanal-habilita-hidden-gems.md)).
  Alimentado por um job de discovery semanal contra a Search API do GitHub.
- **Language Radar:** mediana de crescimento por linguagem primária, dentro
  do conjunto curado — rotulado como o que é, "no nosso conjunto (n=X)", não
  como estado do ecossistema.
- **`/methodology`:** a página explica a fórmula inteira, com números reais,
  para quem quiser auditar em vez de confiar.

Toda fórmula, peso e gate estão especificados (não só implementados) em
[docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md).

A [publicação no portfólio](https://kainan.site/portfolio/tech-radar/) usa a API real,
coleta GitHub a cada seis horas e discovery semanal. Transporte serial, timeout,
ETags, reserva de cota e lease persistido mantêm as visitas independentes do provedor.
Operação: [docs/PORTFOLIO_LIVE.md](docs/PORTFOLIO_LIVE.md).

## Stack

| Camada | Escolha |
|---|---|
| Frontend | Next.js 16 (App Router, RSC), TypeScript, Tailwind, shadcn/ui, Recharts |
| Backend | NestJS 11, Prisma 6, PostgreSQL 16 |
| Dados | GitHub REST API (busca, coleta diária e discovery semanal) |
| Jobs | `@nestjs/schedule`, no próprio processo da API — sem fila, sem Redis |
| Deploy | Docker Compose, servidor único, 3 containers |

Monorepo pnpm: `apps/api`, `apps/web`, `packages/shared` (tipos de DTO
compartilhados entre as duas pontas).

## Screenshots

| Explore (busca e filtros) | Language Radar |
|---|---|
| ![Explore](docs/screenshots/explore.png) | ![Languages](docs/screenshots/languages.png) |

| Detalhe de repositório | Methodology |
|---|---|
| ![Repo detail](docs/screenshots/repo-detail.png) | ![Methodology](docs/screenshots/methodology.png) |

Os empty/partial states acima são dado real, não mock: o produto está no
dia 1 de coleta contínua, e **estado parcial é o caminho normal**, não um
bug — todo componente trata `historyQuality: 'BUILDING'` como estado
legítimo desde o design (ver [docs/DESIGN.md](docs/DESIGN.md)).

## Rodando localmente

```bash
pnpm install
docker compose up -d postgres
cp .env.example .env   # preencha GITHUB_TOKEN — sem ele o boot falha
pnpm db:migrate
pnpm seed               # aplica data/repos.yaml, idempotente
pnpm collect             # coleta manual (fora do cron), grava snapshot de hoje
pnpm dev                 # api :3001 + web :3000
```

`pnpm test` roda os testes unitários — a maior parte cobre
`apps/api/src/scoring/`, o motor de score, que é função pura (zero I/O, zero
`new Date()` interno) por ser a parte mais sensível a erro silencioso.

### Deploy

```bash
docker compose up -d --build
```

Sobe os 3 containers (`postgres`, `api` com o cron ligado via
`COLLECT_CRON`/`DISCOVERY_CRON`, `web`) localmente. `api` roda com réplica
única de propósito — o agendamento vive dentro do processo
([ADR-0005](docs/adr/0005-instancia-unica-por-causa-do-cron.md)).

**Em produção (VPS), o deploy é automático:** push na `main` builda as
imagens no GitHub Actions, publica no GHCR e reinicia os containers via SSH —
ver [docs/DEPLOY.md](docs/DEPLOY.md) para o setup inicial (secrets, chave SSH,
`.env` do servidor).

## Status atual

O motor de score, a API e o frontend estão completos e testados (147 testes
automatizados). O que falta é **calendário, não código**: o produto precisa
de dias reais de coleta contínua para sair de `BUILDING` — não existe atalho
de backfill de histórico, porque o GitHub restringiu o endpoint de
stargazers em 2026-06-30
([ADR-0010](docs/adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)).
Ver [docs/ROADMAP.md](docs/ROADMAP.md) para o estado fase a fase.

## Documentação

| Arquivo | Para quê |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Containers, fluxo de dados, runtime |
| [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md) | Spec do score — fórmulas, pesos, gates |
| [docs/MODELO-DE-DADOS.md](docs/MODELO-DE-DADOS.md) | Schema, invariantes, idempotência |
| [docs/API.md](docs/API.md) | Contrato dos endpoints |
| [docs/COLETA-DE-DADOS.md](docs/COLETA-DE-DADOS.md) | GitHub API: custo, rate limit, gotchas |
| [docs/DESIGN.md](docs/DESIGN.md) | Direção visual e constraints de UI |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Fases e escopo negativo |
| [docs/DEPLOY.md](docs/DEPLOY.md) | CI/CD — pipeline, secrets, setup da VPS |
| [docs/adr/](docs/adr/) | Decisões deliberadas, com o porquê |

## Demonstração para portfólio

O frontend pode ser exportado com evidência histórica real em modo somente leitura, sem jobs por visitante. Veja [comandos, segurança e limitações](docs/PORTFOLIO_DEMO.md). O modo é separado dos fluxos do produto normal e não representa certificação do MVP inteiro.
