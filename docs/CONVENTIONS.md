# Conventions

Working rules for contributors. Specs in `docs/` and the ADRs take precedence
over this file when they disagree.

## Invariants

Code comments refer to these by name. Each one is specified in the linked doc.

1. **`githubId` is the repo identity.** Never identify a repo by `owner/name`
   during collection, because both can be renamed. See [MODELO-DE-DADOS.md](MODELO-DE-DADOS.md).
2. **Snapshot dates are UTC, and `TZ=UTC` runs in every process.** See
   [ARQUITETURA.md](ARQUITETURA.md#decisões-de-runtime).
3. **Collection is idempotent.** Upsert on `(repositoryId, date)`. See
   [MODELO-DE-DADOS.md](MODELO-DE-DADOS.md#idempotência).
4. **The growth window is never a literal `today - N`.** It is the most recent
   snapshot at least N days old, with tolerance. See [REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md#3-resolução-de-janela).
5. **`openIssuesAndPrs` includes pull requests.** Do not rename it. See [ADR-0002](adr/0002-open-issues-inclui-prs.md).
6. **One API instance.** The cron runs inside the API process. See [ADR-0005](adr/0005-instancia-unica-por-causa-do-cron.md).
7. **The score is batch over the whole set.** Percentile ranking has no
   single-repo score. See [REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md#8-recomputação).
8. **Partial history is normal, not an error.** Every UI component handles
   `null` and `historyQuality: 'BUILDING'`. See [REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md#3-resolução-de-janela)
   and [DESIGN.md](DESIGN.md).

## Rules

- **Changing a constant, weight, formula or gate** requires updating
  [REGRAS-DE-NEGOCIO.md](REGRAS-DE-NEGOCIO.md), the tests, and the `/methodology`
  page in the same commit.
- **Every new score formula ships with a unit test** in `apps/api/src/scoring/`.
  The scoring engine stays a pure function: no I/O, no internal `new Date()`.
- **`PrismaService` is the only way into the database.** Raw SQL is allowed only
  for ranking aggregations (for example, the per-language median), and it must
  be commented.
- **Response DTOs come from `@tech-radar/shared`.** The web app does not
  redeclare response types.
- **Page filters live in URL `searchParams`**, not in `useState`, so the URL can
  be shared. See [DESIGN.md](DESIGN.md).
- **Negative scope.** No AI or LLM, Redis, Elasticsearch, Kafka, queues,
  microservices, Kubernetes, admin UI or auth. The reasons are in
  [ROADMAP.md](ROADMAP.md#fora-de-escopo).
- **Language.** Identifiers, routes and UI strings are in English. Docs and code
  comments are in Portuguese (PT-BR).
