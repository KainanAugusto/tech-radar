# ADR-0002 — O campo se chama `openIssuesAndPrs`

**Status:** aceito

## Contexto

`open_issues_count` da GitHub API **inclui pull requests**. Isso não está
óbvio no nome e é uma das confusões mais comuns com essa API.

Verificado em `honojs/hono`:

```
open_issues_count ......... 365
is:issue is:open .......... 262
is:pr    is:open .......... 103
                            ───
                            365
```

Separar os dois exigiria a Search API:

```
GET /search/issues?q=repo:{o}/{n}+is:issue+is:open   → total_count
GET /search/issues?q=repo:{o}/{n}+is:pr+is:open      → total_count
```

Dois requests extras por repo. Para 500 repos são 1.000 requests num limite de
**30 req/min** — ~33 minutos de job só para desmembrar um número que não entra
em nenhum score.

## Decisão

Guardar `open_issues_count` como veio, num campo nomeado honestamente:
`openIssuesAndPrs`. A UI rotula **"Open issues + PRs"**.

## Consequências

- Zero request extra.
- O nome do campo carrega a semântica: quem lê o schema não erra.
- A UI não pode escrever "Issues: 365". Está registrado como obrigatório em
  [DESIGN.md § 4](../DESIGN.md#4-regras-dos-gráficos).
- A métrica não entra em nenhum score — é informativa na página de detalhe.
  Contagem de issues não é sinal limpo de crescimento (projeto saudável e
  popular acumula issues justamente por ser usado).

## Não faça

**Não renomeie para `openIssues`.** Seria mentira no schema, e a mentira
vazaria para a UI na primeira pessoa que confiasse no nome.
