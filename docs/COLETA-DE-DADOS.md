# Coleta de dados — GitHub API

O que a coleta pede, quanto custa, e as armadilhas que **já foram verificadas
na API real**. Leia antes de mexer no collector: cada seção com "verificado"
existe porque o comportamento contraria o que se espera do nome do campo.

No portfólio live a coleta ocorre a cada seis horas, com ETag nos metadados,
timeout 15s, transporte serial, reserva de cota e lease entre jobs. A leitura
do site não chama GitHub. Regras operacionais atualizadas estão em
[PORTFOLIO_LIVE.md](PORTFOLIO_LIVE.md); a fórmula do score permanece diária e idempotente.

---

## Token

Obrigatório. Sem token: 60 req/hora e paginação profunda de stargazers
bloqueada. Com token: **5.000 req/hora** (REST autenticado).

Não precisa de escopo de escrita. Um fine-grained token read-only em
repositórios públicos basta.

---

## Coleta diária — 3 requests por repo

| # | Request | O que extrai |
|---|---|---|
| 1 | `GET /repos/{owner}/{repo}` | stars, forks, `open_issues_count`, watchers, language, archived, pushed_at, `id` |
| 2 | `GET /repos/{owner}/{repo}/contributors?per_page=1&anon=false` | contagem via header `Link` |
| 3 | `GET /repos/{owner}/{repo}/commits?since={-30d}&per_page=1` | contagem via header `Link` |

**Orçamento:** 500 repos × 3 = **1.500 requests/dia** contra 5.000/hora. Folga
de mais de 3×. O job roda sequencial com pequeno delay; não há motivo para
concorrência agressiva num job que tem 1 hora de janela e precisa de 20 minutos.

### O truque do header `Link`

Contadores que a API não expõe como campo saem em **1 request**, pedindo 1
item por página e lendo o número da última página:

```bash
curl -sI "https://api.github.com/repos/honojs/hono/contributors?per_page=1&anon=false" \
  -H "Authorization: Bearer $GITHUB_TOKEN" | grep -i '^link'
```

```
link: <...&page=2>; rel="next", <...&page=345>; rel="last"
```

`page=345` → 345 contributors. Verificado.

Sem header `Link` na resposta, o total é o número de itens retornados (0 ou 1).
Trate esse caso — repos novos não têm `Link`.

---

## Armadilhas verificadas

### `open_issues_count` inclui pull requests

Medido em `honojs/hono`:

```
open_issues_count ......... 365
is:issue is:open .......... 262
is:pr    is:open .......... 103
                            ───
                            365
```

Por isso o campo do schema chama `openIssuesAndPrs` e a UI rotula
*"open issues + PRs"*. Separar exigiria 2 requests de Search API por repo —
1.000 requests/dia num limite de 30/min ≈ 33 minutos de job só para isso.
Não vale. Ver [ADR-0002](adr/0002-open-issues-inclui-prs.md).

### `contributors` é aproximado

O GitHub identifica contributor por **e-mail de autor de commit** e só resolve
os primeiros ~500 para contas reais; o resto aparece como anônimo. Para repos
grandes o número é um piso, não um censo.

É por isso que contributors pesa só 10% no Growth Score. Nunca apresente como
"N pessoas trabalham neste projeto".

### `language` é uma só, e muda

O campo é a linguagem primária por **contagem de bytes**. Verificado:
`oven-sh/bun` reporta **Rust** hoje, embora seja conhecido como projeto Zig.

Consequências:
- Um repo poliglota aparece sob uma única linguagem.
- A linguagem de um repo pode mudar entre snapshots sem que nada "aconteça".
- O breakdown real exigiria `GET /repos/{o}/{r}/languages` (bytes por
  linguagem, +1 request/repo). Fora do MVP.

### Repos renomeados, deletados, arquivados

`owner/name` é mutável. `id` não é. **A identidade do repo no banco é
`githubId`.**

| Resposta | Significado | Ação |
|---|---|---|
| `200` | normal | Atualiza `owner`/`name` a partir do payload (pega renames de graça) |
| `301` | repo movido | Segue o `Location`, atualiza `owner`/`name`, mantém a linha |
| `404` | deletado ou tornado privado | `active = false`. **Não apaga** — preserva o histórico coletado |
| `403` + `x-ratelimit-remaining: 0` | rate limit | Espera até `x-ratelimit-reset`, retenta |
| `403` sem isso | secondary rate limit / abuse | Backoff exponencial, respeita `retry-after` |
| `451` | bloqueado por questão legal | `active = false` |

### Números reais são modestos

Medido hoje, para calibrar expectativa:

| Repo | Stars |
|---|---|
| `honojs/hono` | 31.695 |
| `drizzle-team/drizzle-orm` | 35.503 |
| `oven-sh/bun` | 95.435 |
| `astral-sh/uv` | 88.807 |
| `tauri-apps/tauri` | 110.284 |

Um projeto estabelecido cresce **1–5% ao mês**. `+42% em 30 dias` não acontece
acima de alguns milhares de stars. Isso é uma restrição de design, não um
detalhe de dados — ver [DESIGN.md](DESIGN.md).

---

## Backfill de histórico de stars — fora de escopo (verificado)

**O problema original:** Growth Score é diferença entre snapshots. No dia 1
existe um snapshot e o produto inteiro fica vazio por 30 dias. `stars` seria a
única métrica com histórico recuperável, porque cada star tem timestamp — ver
[ADR-0003](adr/0003-backfill-so-de-stars.md).

> **Verificado em 2026-08-22, contra a API real, com token classic
> (`repo` scope):** tanto o REST (`GET /repos/{owner}/{repo}/stargazers`)
> quanto a conexão GraphQL `stargazers` estão bloqueados para quem não é
> admin/collaborator do repositório. REST responde `404 Not Found` autenticado
> (`401` sem token — o endpoint existe, só nega acesso). GraphQL responde
> `edges: []` mesmo com `stargazerCount` correto, em qualquer repo e com
> qualquer `orderBy`. Confirmado no
> [changelog do GitHub de 2026-06-30](https://github.blog/changelog/2026-06-30-upcoming-access-restrictions-to-public-api-endpoints-and-ui-views/):
> a restrição é deliberada (anti-abuso de dados de stargazers) e **não tem
> alternativa documentada**. Detalhes da medição e a decisão em
> [ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md).
>
> **Consequência prática: não existe mais caminho para reconstruir histórico
> de stars de um repo de terceiros.** `pnpm backfill` não será implementado.
> O produto acumula `daysTracked` só pela coleta diária real — o que torna o
> collector rodando continuamente (Fase 1 do roadmap) ainda mais crítico do
> que antes deste achado.

As duas seções abaixo (GraphQL preferido, REST fallback) ficam registradas
como *desenho original*, não como caminho disponível — útil se o GitHub algum
dia expuser uma via alternativa (ex. autorização explícita do dono do repo).

### Via GraphQL (bloqueado desde 2026-06-30)

```graphql
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    stargazers(first: 100, after: $cursor,
               orderBy: { field: STARRED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      edges { starredAt }
    }
  }
}
```

A ideia era paginar do mais recente para trás, buscando só os ~90 dias que
interessam. Reconstrução: `stars` de hoje é conhecido; andando para trás no
tempo e subtraindo 1 por star, obtém-se o total em cada data passada. Grava um
ponto por dia com `source = BACKFILL`. Não roda mais — a conexão volta vazia.

### Via REST (também bloqueado)

```
GET /repos/{owner}/{repo}/stargazers?per_page=100&page=N
Accept: application/vnd.github.star+json     ← sem isto não vem starred_at
```

Seria o fallback se o GraphQL não paginasse na ordem certa (ordem nativa é do
mais antigo para o mais novo, com teto de paginação profunda de ~400
páginas/40.000 resultados). Ficou irrelevante: o endpoint em si retorna `404`
para quem não é admin/collaborator, então a limitação de paginação nunca
chegou a ser o problema real.

### Regras que ficam no schema, mesmo sem job

- `Snapshot.source = BACKFILL` e a nulabilidade de `forks`/`contributors`/
  `commits30d`/`openIssuesAndPrs` continuam no modelo — regra de ouro do
  schema é "coluna se adiciona depois, histórico não" (ver
  [ADR-0010](adr/0010-backfill-publico-inviavel-github-restringiu-stargazers.md)).
- Se algum dia um snapshot `BACKFILL` for inserido (ex. import manual), a
  regra continua: nunca sobrescreve `LIVE`; em conflito de data, `LIVE` ganha.

---

## Discovery semanal

Hidden Gems precisa de projetos pequenos crescendo. Uma lista curada de
projetos famosos não tem nenhum. O job semanal preenche essa lacuna.

### A query — e o sort que não funciona

**Não use `sort=updated`.** Testado: a faixa `stars:200..8000` com
`pushed:>-30d` retorna 54.499 matches, mas ordenar por `updated` traz o que foi
tocado mais recentemente — que é dominado por listas de proxy, blocklists com
commit automático, repos-índice e projetos pessoais. Amostra real do topo:
`Zaeem20/FREE_PROXIES_LIST`, `dibdot/DoH-IP-blocklists`,
`rust-lang/crates.io-index`. Sinal inutilizável.

O que funciona é **projeto recente que já tem tração**, ordenado por stars:

```
GET /search/repositories
  ?q=stars:200..8000 created:>{-12 meses} pushed:>{-30d} is:public archived:false
  &sort=stars&order=desc&per_page=100
```

Testado: 7.881 matches, e o topo traz projetos reais e novos
(`withastro/flue`, `vercel-labs/deepsec`, `aidenybai/react-grab`). "Criado nos
últimos 12 meses e já passou de 200 stars" é um proxy honesto de crescimento —
a Search API não expõe crescimento diretamente.

### Filtros de ruído

Mesmo com o sort bom sobra ruído. Descarte candidato que:

- tenha `language == null` (listas, coleções de links, blocklists);
- tenha nome casando `/awesome|^list-|-list$|-index$|\bbook\b|\bdocs?\b/i`;
- não tenha `description`;
- tenha `fork == true`.

### Regras do job

- Search API tem limite próprio: **30 req/min** e no máximo **1.000 resultados
  por query**. O job pagina devagar e para em ~200 candidatos por rodada.
- Candidato novo entra com `source = DISCOVERED` e `categories = []`.
- **Categoria é curadoria humana.** Repo descoberto fica sem categoria até
  alguém classificar em `data/repos.yaml`. Não tente inferir.
- Deduplica por `githubId`.
- Rotaciona a janela de `created:` e a faixa de stars entre rodadas — é o que
  permite alcançar além do teto de 1.000 resultados por query.

---

## Observabilidade

Toda execução grava um `CollectorRun`: início, fim, status, repos ok/falhos,
snapshots escritos, requests usados, rate limit restante, erro.

Sem isso é impossível responder "por que há um gap em 12/03?", e o dashboard
não tem de onde tirar o "last updated".
