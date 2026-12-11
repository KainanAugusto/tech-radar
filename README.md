> 🇧🇷 [Leia em português](README.pt-BR.md)

# Tech Radar

**Signal, not noise.** Tech Radar tracks the growth of ~500 open-source GitHub projects and ranks them with its own **Growth Score**, a percentile within the tracked set rather than a raw star count, to answer a question "most starred" can't: **what is growing right now, relative to everything else**.

- **Live demo:** https://kainan.site/portfolio/tech-radar/
- **Case study:** https://kainan.site/projects/tech-radar

![Tech Radar screenshot](docs/screenshot.webp)

## What it does

- **Growth Score (0–100):** a damped growth rate, `(after-before)/(before+K)`, converted into a percentile, so a small project growing fast can compete with a giant without raw percentages skewing the ranking.
- **Momentum:** compares the last 7 days' pace, extrapolated to a monthly scale, against the 30-day average. It answers "is it accelerating?", not just "did it grow?".
- **Hidden Gems:** active, growing projects with 200 to 8,000 stars, the range a hand-curated list never finds on its own (only 1 in 45 manual attempts landed there, see [ADR-0006](docs/adr/0006-discovery-semanal-habilita-hidden-gems.md)). Fed by a weekly discovery job against the GitHub Search API.
- **Language Radar:** median growth by primary language within the curated set, labeled for what it is ("in our set (n=X)"), not as the state of the ecosystem.
- **`/methodology`:** a page that explains the full formula with real numbers, for anyone who wants to audit it instead of trusting it.

Every formula, weight and gate is specified, not just implemented, in [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md).

| Explore (search and filters) | Language Radar |
|---|---|
| ![Explore](docs/screenshots/explore.png) | ![Languages](docs/screenshots/languages.png) |

| Repository detail | Methodology |
|---|---|
| ![Repo detail](docs/screenshots/repo-detail.png) | ![Methodology](docs/screenshots/methodology.png) |

![Tech Radar dashboard showing 316 repositories in BUILDING state](docs/screenshots/home.png)

The empty and partial states above are real data, not mocks: the screenshots were taken on day 1 of continuous collection. **Partial state is the normal path, not a bug.** Every component treats `historyQuality: 'BUILDING'` as a legitimate state by design (see [docs/DESIGN.md](docs/DESIGN.md)).

## Engineering highlights

- **The scoring engine is a pure function** (no I/O, no internal `new Date()`), because it is the part most prone to silent errors. Most unit tests cover `apps/api/src/scoring/`.
- **Damped rate plus percentile instead of raw percentages**, so small and large projects can be ranked on the same scale ([ADR-0007](docs/adr/0007-score-amortecido-e-percentil.md)).
- **Jobs run inside the API process** with `@nestjs/schedule`: no queue, no Redis. The `api` container runs as a single replica on purpose, because the scheduler lives in the process ([ADR-0005](docs/adr/0005-instancia-unica-por-causa-do-cron.md)).
- **The live portfolio deployment uses the real API**, with GitHub collection every six hours and weekly discovery. Serial transport, timeouts, ETags, quota reservation and a persisted lease keep visitor traffic independent of the GitHub API. Operations: [docs/PORTFOLIO_LIVE.md](docs/PORTFOLIO_LIVE.md).
- **No history backfill shortcut.** GitHub restricted the stargazers endpoint on 2026-06-30, so the product needs real days of continuous collection to leave `BUILDING` ([ADR-0010](docs/adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)).
- **Deliberate decisions are recorded as ADRs**, with the reasoning, in [docs/adr/](docs/adr/).

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router, RSC), TypeScript, Tailwind, shadcn/ui, Recharts |
| Backend | NestJS 11, Prisma 6, PostgreSQL 16 |
| Data | GitHub REST API (search, daily collection and weekly discovery) |
| Jobs | `@nestjs/schedule`, inside the API process: no queue, no Redis |
| Deploy | Docker Compose, single server, 3 containers |

## Architecture

pnpm monorepo: `apps/api`, `apps/web`, `packages/shared` (DTO types shared by both ends).

Three containers: `postgres`, `api` (with the cron enabled via `COLLECT_CRON`/`DISCOVERY_CRON`) and `web`. Containers, data flow and runtime are described in [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Running locally

```bash
pnpm install
docker compose up -d postgres
cp .env.example .env   # set GITHUB_TOKEN; without it, boot fails
pnpm db:migrate
pnpm seed               # applies data/repos.yaml, idempotent
pnpm collect             # manual collection (outside the cron), writes today's snapshot
pnpm dev                 # api :3001 + web :3000
```

### Deploy

```bash
docker compose up -d --build
```

Starts the 3 containers (`postgres`, `api`, `web`) locally.

**In production (VPS), deploys are manual:** the Deploy workflow (run on demand from GitHub Actions) builds the images in GitHub Actions, publishes them to GHCR and restarts the containers over SSH. See [docs/DEPLOY.md](docs/DEPLOY.md) for the initial setup (secrets, SSH key, server `.env`).

### Portfolio demo

The frontend can be exported in read-only mode with real historical data and no per-visitor jobs. See [commands, security and limitations](docs/PORTFOLIO_DEMO.md). This mode is separate from the normal product flows and does not certify the whole MVP.

## Tests

```bash
pnpm test
```

Runs the unit tests (158 automated tests). Most of them cover `apps/api/src/scoring/`, the scoring engine.

## Status

The scoring engine, the API and the frontend are complete and tested. What is left is **calendar time, not code**: the product needs real days of continuous collection to leave `BUILDING`. See [docs/ROADMAP.md](docs/ROADMAP.md) for phase-by-phase status.

## Docs

Docs live in [`docs/`](docs/) and are written in Portuguese.

| File | Purpose |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Containers, data flow, runtime |
| [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md) | Score spec: formulas, weights, gates |
| [docs/MODELO-DE-DADOS.md](docs/MODELO-DE-DADOS.md) | Schema, invariants, idempotency |
| [docs/API.md](docs/API.md) | Endpoint contract |
| [docs/COLETA-DE-DADOS.md](docs/COLETA-DE-DADOS.md) | GitHub API: cost, rate limits, gotchas |
| [docs/DESIGN.md](docs/DESIGN.md) | Visual direction and UI constraints |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases and explicit non-goals |
| [docs/DEPLOY.md](docs/DEPLOY.md) | CI/CD: pipeline, secrets, VPS setup |
| [docs/PORTFOLIO_DEMO.md](docs/PORTFOLIO_DEMO.md) | Read-only portfolio export |
| [docs/PORTFOLIO_LIVE.md](docs/PORTFOLIO_LIVE.md) | Live portfolio deployment operations |
| [docs/adr/](docs/adr/) | Deliberate decisions, with the reasoning |
