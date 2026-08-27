# Roadmap

A ordem das fases não é arbitrária. **A Fase 1 é caminho crítico por tempo de
calendário, não por esforço:** cada dia sem collector rodando é um dia de
histórico que não volta.

---

## Fase 0 — Fundação ✅

- [x] Monorepo pnpm (`apps/api`, `apps/web`, `packages/shared`)
- [x] `docker-compose.yml` + Dockerfiles
- [x] Schema Prisma (validado)
- [x] Contrato de tipos em `@tech-radar/shared`
- [x] Documentação completa + 8 ADRs
- [x] `data/repos.yaml` — 135 repos categorizados, slugs de risco verificados na API

## Fase 1 — Collector em produção ← caminho crítico

- [x] Cliente GitHub: auth, retry/backoff, parse do header `Link`, tradução de
      404/451/403 (rate limit primário e secundário), by-ID pra refresh diário
- [x] `pnpm seed` — aplica `data/repos.yaml`, idempotente, resolve por
      githubId, loga entradas renomeadas/404
- [x] Job diário: 3 requests/repo → upsert de snapshot, sincroniza owner/name
      a partir da resposta
- [x] `CollectorRun` gravado em toda execução (status SUCCESS/PARTIAL/FAILED)
- [x] `--dry-run` que consulta a API e conta requests sem escrever
- [x] **Job de discovery semanal** — adiantado da Fase 4 de propósito
      ([ADR-0006](adr/0006-discovery-semanal-habilita-hidden-gems.md)).
      `sort=stars` + `created:>` (não `sort=updated` — testado e descartado,
      trazia ruído), filtro de nome/fork/sem-descrição, rotação por semana ISO
- [x] **`pnpm seed`, `pnpm collect` e `pnpm discover` validados ponta a ponta
      contra a API real do GitHub e o Postgres real** — 135 repos curados via
      seed + 181 via discovery real = 316 repos ativos, dia 1 de snapshot
      gravado para todos, `RepositoryMetrics` recomputado (`BUILDING` para
      todos, como esperado com < 7 dias de histórico). Achados nessa validação (não
      pegos pelos 147 testes, que rodam via ts-jest, não `tsx`):
      1. DI silenciosamente `undefined` sob `tsx` em vários serviços/
         controllers — corrigido com `@Inject()` explícito em todo parâmetro
         de construtor (`nest start`/`nest build`, via tsc, nunca teve o
         problema — confirmado rodando o servidor real).
      2. Os 3 CLIs (`collect`/`discover`/`seed`) usavam `Logger` do Nest após
         `createApplicationContext(..., { logger: false })` — que desliga o
         Logger **no processo inteiro** — então nenhum resumo/erro aparecia.
         Trocado por `console.*`.
      3. Falha inesperada no meio da coleta deixava `CollectorRun` travado em
         `RUNNING` para sempre. `collectDaily` agora marca `FAILED` em
         qualquer exceção não tratada.
- [x] `docker compose up -d --build` validado ponta a ponta pela primeira vez
      (2026-08-22) — os 3 Dockerfiles nunca tinham sido exercitados de
      verdade e tinham 4 bugs de build/runtime que só apareciam num build de
      produção real, não em `pnpm dev`: (1) `RootLayout` faz fetch ao vivo em
      todo request via `InstrumentBar`, e o `next build` tentava
      pré-renderizar `/_not-found` estaticamente sem API no ar —
      `ECONNREFUSED` — corrigido com `export const dynamic =
      'force-dynamic'` no layout; (2) `apps/web/public` não existia e o
      Dockerfile falhava no `COPY`; (3) o Dockerfile da api copiava
      `node_modules` do stage `deps` (antes de `prisma generate` rodar) em
      vez do stage `build` — client do Prisma ausente, crash em runtime; (4)
      o output `standalone` do Next 16.3.1 (Turbopack) podava
      `@swc/helpers/esm/*` do bundle por não enxergar o require condicional
      de interop ESM/CJS — trocado para copiar `node_modules` completo no
      runtime, mesmo padrão do Dockerfile da api. Também criado
      `.dockerignore` — sem ele `COPY . .` levava `.env` (com
      `GITHUB_TOKEN`) para dentro da imagem.
- [x] **CI/CD:** `.github/workflows/ci.yml` (lint/type-check/build/test em todo
      push e PR) + `.github/workflows/deploy.yml` (push na `main` → build
      multi-arch → push pro GHCR → SSH na VPS → `docker compose up -d --wait`,
      só marca sucesso se o healthcheck responder). `docker-compose.prod.yml`
      referencia as imagens do GHCR em vez de buildar local. Passo a passo do
      setup único (secrets, chave SSH, `.env` do servidor) em
      [docs/DEPLOY.md](DEPLOY.md).
- [x] **Pipeline validado ponta a ponta contra o GitHub real** (2026-08-27):
      repo criado, push feito, `ci` roda limpo (3 iterações até acertar — 2
      achados reais: `packages/shared` resolve por `dist/`, não path-mapping,
      então `pnpm -r typecheck`/`pnpm -r test` — que chamam o script de cada
      workspace direto, não o script raiz — precisam de um passo explícito
      "Build shared package" antes; e um `postinstall` ingênuo pra resolver
      isso quebrava o stage `deps` dos Dockerfiles, que só copia
      `package.json` de propósito, sem `tsconfig.json`/`src` ainda). Build
      multi-arch confirmado publicando de verdade em
      `ghcr.io/kainanaugusto/tech-radar/{api,web}` (privado). `deploy` falhou
      exatamente onde esperado — `DEPLOY_SSH_*` ainda não cadastrados — nenhum
      outro passo do pipeline depende disso.
- [ ] **Cadastrar os secrets do Actions e o `.env` da VPS** (passo a passo em
      [docs/DEPLOY.md](DEPLOY.md) — só falta isso pro deploy automático
      começar a valer de verdade). Depois disso o `restart: unless-stopped`
      passa a rodar num servidor real em vez desta máquina — é o que faz o
      produto sobreviver a esta máquina desligar. **Prioridade subiu** depois
      do achado da Fase 1.5 abaixo: sem backfill, isto deixou de ser "menos
      dias de forks/contributors" e passou a ser o único mecanismo que tira
      qualquer repo de `BUILDING`.

**Critério de saída:** 3 dias consecutivos de snapshot, sem duplicata e sem gap.
Código pronto, testado (147 testes, build limpo) **e validado com execução
real** — falta só manter o processo rodando pelos 3 dias.

Nada de frontend antes disso. O collector rodando enquanto a UI é construída é
o que garante dados reais no lançamento.

## Fase 1.5 — Spike de backfill ✅ (resultado negativo)

- [x] Confirmar com token real que `stargazers(orderBy: STARRED_AT DESC)`
      pagina do mais recente para trás — **não pagina: a conexão volta vazia**
      independente de `orderBy`, em todo repo testado
- [x] Testado o fallback REST — **também bloqueado**, `404` autenticado
- [x] Causa raiz confirmada: GitHub restringiu `/stargazers` (REST e GraphQL)
      a admins/collaborators em 2026-06-30, sem alternativa documentada.
      Detalhes e decisão em
      [ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)

Isolado de propósito, como previsto: **nenhuma outra parte do sistema
dependia do resultado.** `pnpm backfill` sai de escopo — ver tabela "Fora de
escopo" abaixo. O que muda é a prioridade da Fase 1: deploy contínuo agora é
o único caminho para sair de `BUILDING`.

## Fase 2 — Scoring + API ✅

- [x] Motor de score puro em `apps/api/src/scoring/` — zero I/O, zero
      `new Date()` interno (recebe `now` como parâmetro)
- [x] Testes: os 5 casos de taxa amortecida, os 3 casos de renormalização de
      pesos (56/53/50), resolução de janela com gap/tolerância, gates de
      momentum, elegibilidade de gem, exemplo numérico completo (78) —
      79 testes só no motor de score
- [x] Recomputação de `RepositoryMetrics` em transação, após cada coleta
      (`CollectorService` chama `ScoringService.recomputeAll()`, pula em
      dry-run)
- [x] Endpoints de [API.md](API.md): stats, trending, hidden-gems, languages
      (mediana via SQL cru), repositories (list/detail/history), health
- [x] Throttler (120/60s) + `Cache-Control` de 30min em todo endpoint de leitura

Verificado de ponta a ponta contra Postgres real com dados fixture (não só
mocks): rate limiter cortando em 120, mediana de linguagem batendo o cálculo
manual, hidden gem excluindo arquivado/grande/parado, trending excluindo
BUILDING. 147 testes automatizados, build de produção limpo.

## Fase 3 — Frontend ✅

- [x] Layout, tokens, tipografia ([DESIGN.md](DESIGN.md))
- [x] `/` dashboard
- [x] `/trending`
- [x] `/languages`
- [x] `/explore` (filtros em `searchParams`)
- [x] `/repo/[owner]/[name]`
- [x] **Estados vazios e parciais primeiro, não por último** — verificado contra dado real (315 dos 316 repos em `BUILDING` no lançamento)
- [x] Responsivo: 375 / 768 / 1440

## Fase 4 — Diferencial e acabamento

- [x] Hidden Gems ligado na UI (o job já roda desde a Fase 1)
- [ ] Calibrar a faixa `200..8000` com a primeira safra real de discovery —
      **ainda não dá para calibrar**: os 181 repos `DISCOVERED` de hoje vêm
      todos de uma única rotação (`stars:1000..3000`), então a amostra está
      artificialmente estreita (min 1.995, máx 3.000 stars). Esperar o job
      semanal rodar algumas vezes e cobrir a faixa toda antes de mexer na
      constante — "não por intuição" vale também para amostra parcial.
- [x] `/methodology` — como o score funciona e o que os dados não dizem
- [x] Momentum exibido quando `historyQuality === 'FULL'`
- [x] README com screenshots — [README.md](../README.md), screenshots reais
      contra dado do banco (não mock) em `docs/screenshots/`

---

## Fora de escopo

Estas ausências são **decisões**, não pendências. Antes de adicionar qualquer
item, leia a justificativa.

| Não tem | Por quê |
|---|---|
| IA / LLM | Uma fórmula explicável vale mais no portfólio que um modelo indefensável em entrevista |
| Redis | `RepositoryMetrics` já é o cache, e é durável. Dado muda 1×/dia |
| Elasticsearch | Busca é `ILIKE` em ~500 linhas |
| Kafka / filas | Um job por dia. Não há o que enfileirar |
| Microsserviços | Um domínio, um deploy |
| Kubernetes | Um servidor, três containers |
| Admin UI + auth | Curadoria vive em `data/repos.yaml`, revisável em PR. Auth + CRUD + forms seria ~1 semana invisível no portfólio |
| Issues separados de PRs | 2 requests de Search/repo ≈ 33 min de job ([ADR-0002](adr/0002-open-issues-inclui-prs.md)) |
| Breakdown de linguagem por bytes | +1 request/repo por um gráfico marginal |
| Commits individuais | `commits30d` é um número, obtido em 1 request |
| Histórico de forks/contributors anterior ao dia 1 | Não existe em API nenhuma ([ADR-0003](adr/0003-backfill-so-de-stars.md)) |
| Backfill de histórico de `stars` (`pnpm backfill`) | GitHub restringiu `/stargazers` (REST e GraphQL) a admins/collaborators em 2026-06-30 — verificado, sem alternativa ([ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)) |

## Ideias para depois do MVP

Sem compromisso, e nenhuma delas antes do produto estar de pé:

- Comparação lado a lado de 2–3 repos
- Snapshot semanal derivado, para gráficos de 5 anos ficarem leves
- RSS/JSON feed de "novos hidden gems desta semana"
- `/languages/[language]` como página própria
- Alerta quando um repo monitorado é arquivado
