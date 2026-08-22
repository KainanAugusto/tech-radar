# Modelo de dados

Schema: [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).
Quatro tabelas. O projeto inteiro cabe nisso.

## Volume

500 repos × 1 snapshot/dia = **182.500 linhas/ano**, cada uma com ~6 inteiros.
Postgres não sente. Não há particionamento, não há arquivamento, não há TTL —
e não precisa haver por vários anos.

## Regra de ouro

> **Coluna se adiciona depois. Histórico não.**

Se um contador vem de graça na mesma resposta da API, grave agora, mesmo que
nenhuma feature use hoje. Adicionar uma coluna no futuro é uma migration; a
série histórica que você não coletou não existe em lugar nenhum para
recuperar. É por isso que `watchers` está no schema sem estar no score.

O inverso também vale: **não** guardamos README, código, issues, PRs, commits
individuais, usuários, comentários ou arquivos. Nada disso é necessário para
medir crescimento, e tudo isso é recuperável da API se algum dia for.

---

## `Repository`

Um repo monitorado.

| Campo | Nota |
|---|---|
| `githubId` | **A identidade.** Imutável no GitHub, sobrevive a rename de owner e de repo |
| `owner`, `name` | Mutáveis. Atualizados a cada coleta a partir do payload |
| `language` | Primária, por bytes. Uma só, e muda. Não é "a linguagem do projeto" |
| `categories` | `Category[]`. Um repo tem N categorias (hono = `BACKEND` + `WEB`) |
| `source` | `SEED` (curadoria) ou `DISCOVERED` (job semanal) |
| `archived` | Arquivado no GitHub. Continua coletando; sai de Trending e Hidden Gems |
| `active` | `false` em 404. **Não apaga a linha** — preserva o histórico |
| `firstSeenAt` | Entrada no radar. Não confundir com `daysTracked` |
| `fetchErrorCount` | Falhas consecutivas. Alto = investigar |

### Por que `categories` é array e não FK

O exemplo da própria especificação (`hono → Backend, Web`) já exige N. Um
`String` único não caberia. Uma tabela `Category` + join daria o mesmo
resultado com mais duas queries e um schema maior — para um enum de 10 valores
fixos, definido por curadoria humana, que nunca vira dado de usuário. Array de
enum nativo do Postgres é tipado, filtrável (`has`) e não tem join.
Ver [ADR-0001](adr/0001-categories-como-array-de-enum.md).

### Por que `active` em vez de delete

Repo deletado ou tornado privado não invalida os meses de histórico já
coletados. `active = false` remove das listagens e da coleta, e mantém a série
consultável.

---

## `Snapshot`

A única tabela que cresce. Um ponto por repo por dia.

| Campo | Nulável | Nota |
|---|---|---|
| `date` | não | **Data UTC**, sem hora (`@db.Date`) |
| `stars` | **não** | Único obrigatório: é o único com backfill possível |
| `forks` | sim | `null` em snapshot de backfill |
| `contributors` | sim | Aproximado pelo GitHub |
| `openIssuesAndPrs` | sim | **Inclui PRs.** O nome é honesto de propósito |
| `commits30d` | sim | Alimenta o componente de atividade |
| `watchers` | sim | Coletado, ainda não usado (regra de ouro) |
| `source` | não | `LIVE` ou `BACKFILL` |

### Idempotência

```prisma
@@unique([repositoryId, date])
```

Coleta é upsert nessa chave. Rodar `pnpm collect` cinco vezes no mesmo dia
produz um snapshot. Isso é o que torna a retentativa segura e protege contra
duas instâncias concorrentes.

### Por que quase tudo é nulável

Consequência direta do backfill: o histórico de stars é reconstruível a partir
de timestamps de stargazers, mas forks/contributors/issues não têm histórico em
API nenhuma. Um snapshot de backfill de 60 dias atrás tem `stars` e mais nada.

Isso propaga para o cálculo: a resolução de janela é **por métrica**, buscando
o snapshot mais recente em que aquele campo específico é não-null. Ver
[REGRAS-DE-NEGOCIO.md § 3](REGRAS-DE-NEGOCIO.md#3-resolução-de-janela).

E propaga para a UI: `null` significa "sem dados suficientes", nunca zero.

---

## `RepositoryMetrics`

Uma linha por repo, substituída inteira após cada coleta.

**Não é otimização prematura.** O Growth Score usa ranking percentil, que exige
uma passada sobre o conjunto inteiro — não existe calcular o score de um repo
isolado. Como o cálculo é batch por natureza, persistir o resultado é o que
torna toda a API de leitura uma query simples, indexável e cacheável.

Guarda três camadas:

1. **Valores correntes** — copiados do snapshot mais recente, para a listagem
   não precisar de subquery.
2. **Deltas e taxas** — `starsDelta30`, `starsPct30`, `starsRate30`… O delta
   absoluto é o valor secundário da UI; as taxas alimentam o breakdown.
3. **Scores e proveniência** — `growthScore`, `momentumScore`,
   `hiddenGemScore`, `daysTracked`, `historyQuality`, `scoreComponents`.

### `scoreComponents`

JSON com quais componentes entraram, o percentil de cada um e o peso após
renormalização. É o que permite a UI mostrar *"score parcial: baseado só em
stars"* em vez de fingir precisão, e é o que a página de detalhe renderiza como
breakdown. Sem isso o score é caixa preta.

### `daysTracked` conta pelo span de snapshots

Não por `firstSeenAt`. O backfill insere pontos anteriores à entrada do repo no
radar, e esse histórico é real e conta.

---

## `CollectorRun`

Uma linha por execução de job. Sem ela é impossível responder "por que há um
gap em 12/03?", e o dashboard não tem de onde tirar o "last updated".

Guarda: `kind`, `status`, início/fim, repos processados/ok/falhos, snapshots
escritos, requests usados, `rateLimitRemaining`, erro.

`rateLimitRemaining` é o número que avisa antes de o orçamento apertar — vale
mais que qualquer log.

---

## Padrões de query

| Página | Query |
|---|---|
| Trending | `RepositoryMetrics` ordenado por `growthScore DESC`, join no repo. Índice em `growthScore` |
| Hidden Gems | Idem por `hiddenGemScore DESC` |
| Explore | Filtro em `Repository` + ordem em `RepositoryMetrics`, paginado |
| Detalhe | 1 repo + `metrics` |
| Histórico | `Snapshot` por `(repositoryId, date)` na janela. Índice composto |
| Languages | Agregação por `language`. **Mediana** — aí SQL cru é permitido (`percentile_cont`) |

Mediana não existe no Prisma. É o único lugar com SQL cru previsto, e deve
vir comentado.

## Migrations

```bash
pnpm db:migrate        # dev: cria e aplica
pnpm --filter @tech-radar/api db:deploy   # prod: só aplica
```

Em produção o `prisma migrate deploy` roda no boot do container (ver
`apps/api/Dockerfile`). Idempotente.
