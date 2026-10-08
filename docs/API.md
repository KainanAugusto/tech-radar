# API

Read-only, sem autenticação. Prefixo `/api`. Tipos de resposta em
[`packages/shared/src/index.ts`](../packages/shared/src/index.ts) — o web
importa de lá, não redeclara.

Todo endpoint de leitura responde:

```
Cache-Control: public, max-age=60, stale-while-revalidate=300
```

O cron do portfólio coleta a cada seis horas. O cache de leitura dura60s e nunca dispara coleta externa.

`ThrottlerGuard` global por IP. Estouro → `429`.

---

## `GET /api/stats`

Cabeçalho do dashboard. → `Stats`

```json
{
  "reposTracked": 118,
  "snapshotsTotal": 2124,
  "lastCollectAt": "2026-08-17T03:00:41.000Z",
  "lastCollectStatus": "SUCCESS",
  "trackingSinceDays": 18,
  "collectionDays": 12,
  "historySpanDays": 18,
  "latestSnapshotAt": "2026-08-28T00:00:00.000Z",
  "languagesTracked": 11
}
```

`trackingSinceDays` alimenta o selo *"tracking since"*. Nos primeiros dias é o
número mais honesto da tela.

---

## `GET /api/trending`

| Param | Default | Valores |
|---|---|---|
| `window` | `30` | `7`, `30` |
| `limit` | `20` | 1..100 |

→ `RepositorySummary[]`

Filtra `active`, não-`archived`, `historyQuality != 'BUILDING'`. Ordena por
`growthScore DESC`, desempate `starsDelta30 DESC`, `stars DESC`.

Pode voltar **menos itens que `limit`**, ou vazio, se poucos repos tiverem
histórico. É o estado normal de lançamento, não erro — a UI trata.

---

## `GET /api/hidden-gems`

| Param | Default |
|---|---|
| `limit` | `10` (1..50) |

→ `RepositorySummary[]` ordenado por `hiddenGemScore DESC`.

Elegibilidade em
[REGRAS-DE-NEGOCIO § 6](REGRAS-DE-NEGOCIO.md#6-hidden-gem-score). Vazio até
existirem repos pequenos com ≥14 dias de histórico.

---

## `GET /api/languages`

→ `LanguageStat[]`, ordenado por `trackedCount DESC`.

```json
[
  { "language": "TypeScript", "trackedCount": 34, "medianStarsPct30": 2.41,
    "medianGrowthScore": 58, "totalStars": 1204338 }
]
```

Linguagem só aparece com **≥ 3 repos** monitorados.

> `trackedCount` mede a curadoria, não o ecossistema. A UI é obrigada a
> rotular *"in our tracked set (n=X)"*. Ver
> [ADR-0004](adr/0004-language-radar-mede-curadoria.md).

---

## `GET /api/repositories`

| Param | Default | Nota |
|---|---|---|
| `search` | — | Substring em `owner`, `name`, `description`, case-insensitive |
| `language` | — | Match exato |
| `category` | — | Um `Category` |
| `minStars` | — | Inteiro |
| `sort` | `growth` | `growth`, `momentum`, `stars`, `starsDelta`, `name` |
| `page` | `1` | |
| `perPage` | `25` | Máx **100**, imposto no servidor |

→ `Paginated<RepositorySummary>`

`sort` é enum fechado (`SORT_OPTIONS`), não nome de coluna. Ordenação por
score coloca `null` no fim (`NULLS LAST`), sempre.

---

## `GET /api/repositories/:owner/:name`

→ `RepositoryDetail` · `404` se não monitorado.

Inclui o breakdown `scoreComponents` — é o que a página de detalhe renderiza
para o score não ser caixa preta.

---

## `GET /api/repositories/:owner/:name/history`

| Param | Default | Valores |
|---|---|---|
| `window` | `30` | `30`, `90`, `365` |

→ `RepositoryHistory`

```json
{
  "fullName": "honojs/hono",
  "window": 30,
  "hasBackfill": true,
  "points": [
    { "date": "2026-07-18", "stars": 31402, "forks": null,
      "contributors": null, "openIssuesAndPrs": null, "source": "BACKFILL" },
    { "date": "2026-08-17", "stars": 31695, "forks": 1225,
      "contributors": 345, "openIssuesAndPrs": 365, "source": "LIVE" }
  ]
}
```

Dois pontos importantes para o gráfico:

- Pontos `BACKFILL` têm **só `stars`**. Séries de forks/contributors começam no
  primeiro ponto `LIVE`.
- `hasBackfill: true` deve disparar a distinção visual no gráfico e a nota de
  rodapé. Apresentar dado reconstruído como se fosse medido diariamente seria
  desonesto.

Dias sem snapshot simplesmente não aparecem. O gráfico não interpola em cima
de gap — ver [DESIGN.md](DESIGN.md).

---

## `GET /api/health`

→ `200` `{ "status": "ok", "db": "ok" }` · `503` se o banco não responde.
Usado pelo healthcheck do compose.

---

## Erros

| Código | Quando |
|---|---|
| `400` | Param inválido (janela fora do enum, `perPage` > 100) |
| `404` | Repo não monitorado |
| `429` | Throttle |
| `503` | Banco indisponível |

Formato padrão do NestJS:

```json
{ "statusCode": 400, "message": "window must be one of: 7, 30", "error": "Bad Request" }
```

## Precisão de cobertura e breakdown

`trackingSinceDays` mantém a idade do cadastro por compatibilidade. Ele não mede coleta contínua. A UI usa `collectionDays` (datas UTC distintas de snapshots), `historySpanDays` (intervalo inclusivo observado; 0 sem dados) e `latestSnapshotAt` (null sem dados).

O DTO de detalhe sempre retorna `scoreComponents` como array, normalizando o envelope `{window, actualDays, components}` persistido pelo motor. O percentil de um componente indisponível é `null`. Percentis/pesos válidos são preservados; JSON inválido não fabrica evidência nem recalcula o score.
